/*
 * This file is part of midnight-js.
 * Copyright (C) Midnight Foundation
 * SPDX-License-Identifier: Apache-2.0
 * Licensed under the Apache License, Version 2.0 (the "License");
 * You may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 * http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// The ORDER of one ledger 8 operation, and nothing else; the era and engine arrive as values.
// DO NOT ADD A LEDGER 8 RUNTIME DEPENDENCY HERE, not even a development one (see KeepStatePipeline).

import type {
  ContractStatePojo,
  DeployResultPojo,
  EncodedStateValue,
  Ledger8SigningKey,
  LedgerEra,
  LedgerEraFacade,
  TranscriptPojo
} from '@midnightntwrk/midnight-js-protocol';
import {
  ComposeFailedError,
  reexpressOperationsForLedger9,
  reexpressOperationsForLedger10,
  UnknownLedgerEraError
} from '@midnightntwrk/midnight-js-protocol';
import { InvalidArgumentError, InvariantViolationError } from '@midnightntwrk/midnight-js-protocol/errors';
import { deserializeTransactionAtStage } from '@midnightntwrk/midnight-js-protocol/transaction';
import type { PartitionedTranscript, ShieldedCoinInfo } from '@midnightntwrk/midnight-js-protocol/v9';
import type { AlignedValue, Op, ZswapLocalState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import {
  type ContractStateAndParametersRead,
  LedgerTransaction,
  type PublicDataProvider,
  type SerializedLedgerParameters,
  type UnprovenTx
} from '@midnightntwrk/midnight-js-types';
import { assertDefined } from '@midnightntwrk/midnight-js-utils';
import { Option } from 'effect';

import {
  BlankVerifierKeySlotError,
  EraMismatchError,
  type EraMismatchReason,
  LEDGER8_CONSTRUCTOR_ENTRY_POINT,
  Ledger8AmbiguousEntryPointError,
  Ledger8CallUnsupportedError,
  LedgerParametersUnservedError,
  PublicStatesEraMismatchError,
  VerifierKeyMismatchError
} from '../errors';
import type { Ledger8Contract } from '../ledger8-contract';
import type { Ledger8ContractCall } from '../ledger8-contract';
import type { BreadcrumbSink } from './breadcrumbs';
import { eraTagOf, ownLedgerParameters, resolveContractStateEra } from './era';
import { requireDeployedContract } from './required-reads';
import {
  type EncryptionPublicKeyResolver,
  serializeCoinInfo,
  serializeQualifiedShieldedCoinInfo,
  zswapStateToNewCoins,
  zswapStateToOffer,
  zswapStateToSegmentedOffer
} from './utils/zswap-utils';
import { zswapStateToSegmentedOffer as zswapStateToSegmentedOfferForLedger10 } from './utils/zswap10-utils';
import { assertVerifierKeyMatches } from './verifier-key';

/**
 * The ledger 8 contract-state handle, derived from the engine's own
 * result rather than restated: it is compact-js's ledger-8 `StateValue`, and
 * naming it structurally here keeps this package from importing that era's
 * runtime types directly.
 */
export type Ledger8StateValue = TranscriptPojo['postContractState'];

// Narrowed off the engine's own result type so the two cannot drift (see KeepStatePipeline "What the
// narrowed transcript carries"). `circuitId` is not read; the replay fixture needs it.
export type Ledger8Transcript<TState = Ledger8StateValue> = Pick<
  TranscriptPojo,
  | 'circuitId'
  | 'result'
  | 'input'
  | 'output'
  | 'publicTranscript'
  | 'privateTranscriptOutputs'
  | 'partitionContext'
  | 'privateStateAfter'
  | 'zswapLocalState'
  | 'postContractStateEncoded'
> & {
  /** The state the execution ENDED on, as a live handle. See ADR-0010. */
  readonly postContractState: TState;
  /** The state the execution BOUND to, as a live handle. See ADR-0010. */
  readonly preContractState: TState;
};

/**
 * What {@link Ledger8ExecutionEngine.executeCircuit} is asked to run.
 *
 * `contractState` is the DECODED era-neutral state, balance included, not the
 * chain's serialized bytes. The balances a circuit reads live beside the
 * primary state rather than inside it, and the ledger 8 runtime populates them
 * only when it is handed a whole contract state; the engine rebuilds one from
 * both halves of this member, so neither can come off a different read.
 */
export interface Ledger8ExecuteRequest {
  // Typed, not `unknown`, so the engine and this package cannot disagree on what a contract is.
  readonly contract: Ledger8Contract;
  readonly circuitId: string;
  readonly args: readonly unknown[];
  readonly contractState: ContractStatePojo;
  readonly address: string;
  readonly coinPk: string;
  readonly privateState: unknown;
}

/**
 * The freshly built initial state a ledger 8 constructor produced, and the
 * private state beside it.
 *
 * The state is a ledger 8 runtime HANDLE, not plain data, and the ONE thing
 * this package does with it is ask it to serialize itself — which is the form
 * the era's deploy composition takes. It is never inspected.
 */
export interface Ledger8ConstructedState {
  readonly contractState: { serialize(): Uint8Array };
  readonly privateState: unknown;
  /**
   * The Zswap local state the constructor ended on, decoded. A constructor that
   * mints a coin records it here; dropping it composes a deploy the ledger
   * cannot balance.
   */
  readonly zswapLocalState: ZswapLocalState;
  // Required, unlike the request's: a sampled key exists nowhere else.
  readonly signingKey: Ledger8SigningKey;
}

/** What {@link Ledger8ExecutionEngine.executeConstructor} is asked to run. */
export interface Ledger8ConstructRequest {
  readonly contract: Ledger8Contract;
  readonly args: readonly unknown[];
  readonly privateState: unknown;
  readonly coinPk: string;
  /**
   * Reads the verifier key for each entry point the constructor registers.
   *
   * Derived from the deploy's own `verifierKeys` map rather than taken
   * separately, so the keys written at construction and the keys the composer
   * writes cannot disagree.
   */
  readonly verifierKeys: (provableCircuitId: string) => Promise<Uint8Array | undefined>;
  /**
   * The key the contract's maintenance authority is built from. Optional: the
   * engine samples one when it is absent, and reports whichever it used.
   */
  readonly signingKey?: Ledger8SigningKey;
}

// METHOD syntax on purpose, for bivariant parameters: as arrow properties the real engine stops
// satisfying the slice (see KeepStatePipeline).
export interface Ledger8ExecutionEngine<TState> {
  // Async: compact-js builds a circuit call on `Effect.tryPromise`.
  executeCircuit(options: Ledger8ExecuteRequest): Promise<Ledger8Transcript<TState>>;
  executeConstructor(options: Ledger8ConstructRequest): Promise<Ledger8ConstructedState>;
  /**
   * Builds and signs one maintenance update against the full serialized contract state, and
   * composes the UNPROVEN transaction carrying it.
   */
  composeMaintenanceTx(request: Ledger8MaintenanceRequest): Promise<Uint8Array>;
}

/** One maintenance update a ledger 8 maintenance transaction carries. */
export type Ledger8MaintenanceUpdate =
  | { readonly kind: 'insert-verifier-key'; readonly circuitId: string; readonly verifierKey: Uint8Array }
  | { readonly kind: 'remove-verifier-key'; readonly circuitId: string }
  | { readonly kind: 'replace-authority'; readonly newSigningKey: Ledger8SigningKey };

/**
 * What {@link Ledger8ExecutionEngine.composeMaintenanceTx} is asked to compose.
 *
 * `contractStateBytes` is the chain's serialized state, never the decoded {@link ContractStatePojo}:
 * the decoded form carries no maintenance authority, and the update is signed against that
 * authority's counter and committee.
 */
export interface Ledger8MaintenanceRequest {
  readonly contract: Ledger8Contract;
  readonly contractAddress: string;
  readonly contractStateBytes: Uint8Array;
  readonly coinPublicKey: string;
  readonly signingKey: Ledger8SigningKey;
  readonly networkId: string;
  readonly ttl: Date;
  readonly update: Ledger8MaintenanceUpdate;
}

// The contract-state read plus the head re-read `resolveContractStateEra` makes only for an
// envelope newer than the head. A `Pick`, so a test can count the members.
export type Ledger8PipelineReadSurface = Pick<
  PublicDataProvider,
  'queryLatestProtocolVersion' | 'queryContractState'
>;

/**
 * One contract-state read, as the ledger 8 composer takes it.
 */
export interface Ledger8SnapshotBytes {
  /** The contract state, version tag included. */
  readonly raw: Uint8Array;
  /**
   * The ledger parameters of the block that dates the read, when the provider serves them. Kept with
   * their era, which the composer checks against its own.
   */
  readonly ledgerParameters?: SerializedLedgerParameters;
}

// ONE `queryContractState` feeds every step; a second read could answer differently mid-operation.
export interface Ledger8Snapshot {
  /** The state and the ledger parameters of the read, as bytes. */
  readonly state: Ledger8SnapshotBytes;
  /** The primary state, as this era reads it out of {@link Ledger8Snapshot.state}. */
  readonly encoded: EncodedStateValue;
  /** The entry points the state declares, with the key registered against each. */
  readonly decoded: ContractStatePojo;
  /**
   * The era whose decoder read {@link Ledger8Snapshot.state}, decided by its envelope.
   *
   * `'v9'` means the fork has translated the contract's state, which is what lets the key check
   * tell a translated ledger 8 contract apart from one deployed with current-toolchain
   * artifacts. Both carry a current-era envelope; only the second carries keys these artifacts
   * cannot match.
   */
  readonly stateEra: LedgerEra;
}

/**
 * The ledger parameters served beside the state, or `undefined` when the provider served none.
 *
 * @throws UnknownLedgerEraError if the parameters are served in a shape that is not a
 * `SerializedLedgerParameters`.
 * @throws InvalidSerializedStateError if they are not ledger parameters written by the era they name.
 */
const servedLedgerParameters = (
  read: ContractStateAndParametersRead
): SerializedLedgerParameters | undefined => {
  const served: unknown = read.ledgerParameters;
  if (served === undefined || served === null) {
    return undefined;
  }
  const parameters = ownLedgerParameters(served);
  if (parameters === undefined) {
    throw new UnknownLedgerEraError(eraTagOf(served), 'queryContractState');
  }
  return parameters;
};

/**
 * Decodes snapshot bytes whose era is already settled: fetched and dated by
 * {@link readLedger8Snapshot}, or supplied by a caller that read the state itself.
 *
 * @param ledger8Era The ledger 8 facade, which reads a ledger 8 envelope.
 * @param headEra The head's era facade, which reads a current-era envelope.
 * @param stateEra The era whose envelope the bytes carry.
 * @param state The contract state bytes and the ledger parameters.
 * @returns The snapshot, its extracted state and its decoded entry points.
 * @throws StateDecodeFailedError if this era's decoder rejects the envelope.
 * @throws StateInconsistentError if the decoded state is internally inconsistent.
 * @throws InvariantViolationError if neither facade reads `stateEra`: the state was not dated against the head.
 */
export const decodeLedger8Snapshot = (
  ledger8Era: LedgerEraFacade,
  headEra: LedgerEraFacade,
  stateEra: LedgerEra,
  state: Ledger8SnapshotBytes
): Ledger8Snapshot => {
  // Read with the era the ENVELOPE names, never the head's or a fixed one (ADR 0028).
  const reader = [ledger8Era, headEra].find((facade) => facade.version === stateEra);
  if (reader === undefined) {
    throw new InvariantViolationError(
      `A contract state written by the '${stateEra}' ledger reached the ledger 8 call pipeline, which reads only ` +
        `'${ledger8Era.version}' and '${headEra.version}' states here. The state was not dated against the head before decoding.`
    );
  }
  const encoded = reader.extractState(state.raw);
  const decoded = reader.decodeContractState(state.raw);

  return { state, encoded, decoded, stateEra };
};

// Dates the envelope BEFORE anything decodes it. `extractState` and `decodeContractState` are two
// reads of the same bytes on purpose; do not collapse them (see KeepStatePipeline "Reading the snapshot").
// Throws: `ContractNotFoundError`; `NetworkVersionStateMismatchError`, `IndexerInconsistencyError`
// when the envelope is newer than the head; `StateDecodeFailedError`, `StateInconsistentError`;
// `UnknownLedgerEraError` for ledger parameters that are not a `SerializedLedgerParameters`.
export const readLedger8Snapshot = async (
  ledger8Era: LedgerEraFacade,
  headEra: LedgerEraFacade,
  head: LedgerEra,
  pdp: Ledger8PipelineReadSurface,
  contractAddress: string,
  logger?: BreadcrumbSink
): Promise<Ledger8Snapshot> => {
  const read: ContractStateAndParametersRead = requireDeployedContract(
    await pdp.queryContractState(contractAddress),
    contractAddress
  );

  const stateEra = await resolveContractStateEra(head, read, pdp, logger);
  return decodeLedger8Snapshot(ledger8Era, headEra, stateEra, {
    raw: read.contractState.serialize(),
    ledgerParameters: servedLedgerParameters(read)
  });
};

// An ambiguous name is REFUSED, never resolved by first match: the chain dispatches on raw bytes
// (see KeepStatePipeline "Reading the snapshot").
const snapshotEntryPoint = (
  snapshot: Ledger8Snapshot,
  circuitId: string,
  contractAddress: string
): ContractStatePojo['entryPoints'][number] | undefined => {
  const matches = snapshot.decoded.entryPoints.filter((candidate) => candidate.circuitId === circuitId);
  if (matches.length > 1) {
    throw new Ledger8AmbiguousEntryPointError(contractAddress, circuitId, matches.length);
  }
  return matches[0];
};

// Which refusal a verifier-key mismatch is, by the era that wrote the state. Ledger 8 has no row on
// purpose: on its own era's state a mismatch says nothing about eras, only that the artifacts are
// the wrong ones, so the original cause is what the caller needs. A post-fork state is the opposite
// -- the keys in it were put there by a later toolchain, and no retry with these artifacts helps.
const SNAPSHOT_KEY_REFUSAL: Readonly<Partial<Record<LedgerEra, EraMismatchReason>>> = {
  v9: 'ledger8-artifact-on-ledger9-contract',
  v10: 'ledger8-artifact-on-ledger10-contract'
};

// The local verifier key against the chain's slot, before proving (see VerificationPath). A
// mismatch on a post-fork envelope is the `SNAPSHOT_KEY_REFUSAL` row for the state's era, cause on
// `cause`.
export const assertSnapshotVerifierKey = (
  snapshot: Ledger8Snapshot,
  circuitId: string,
  localVerifierKey: Uint8Array,
  contractAddress: string
): void => {
  const entryPoint = snapshotEntryPoint(snapshot, circuitId, contractAddress);
  try {
    assertVerifierKeyMatches(localVerifierKey, entryPoint?.verifierKey, circuitId);
  } catch (cause) {
    // A blank slot is not an era statement and is left alone: it raises another error entirely.
    const reason = SNAPSHOT_KEY_REFUSAL[snapshot.stateEra];
    if (reason !== undefined && cause instanceof VerifierKeyMismatchError) {
      throw new EraMismatchError(reason, {
        detail: `Contract address: ${contractAddress}.`,
        contractAddress,
        cause
      });
    }
    throw cause;
  }
};

/**
 * What a keep-state call asks of an era's segmented-offer builder: one local state, routed against
 * the composer's split, answered as a pair of offers it only serializes. Narrower than either era's
 * own signature on purpose — it omits the chain-state argument, whose type is era-specific and which
 * this pipeline never supplies.
 */
type SegmentedOfferBuilder = (
  zswapLocalState: ZswapLocalState,
  encryptionPublicKey: EncryptionPublicKeyResolver,
  addressAndChainStateTuple: undefined,
  partitionedTranscript: PartitionedTranscript
) => {
  readonly guaranteed: { serialize(): Uint8Array } | undefined;
  readonly fallible: { serialize(): Uint8Array } | undefined;
};

// A held coin needs the chain's Merkle tree, which this pipeline does not read (see KeepStatePipeline
// "Shielded coins the contract already held"). Shares the offer builder's serializers, not its pairing.
const spendsHeldCoin = (zswapLocalState: Ledger8Transcript['zswapLocalState']): boolean => {
  const producedByThisCall = new Set(zswapLocalState.outputs.map((output) => serializeCoinInfo(output.coinInfo)));
  return zswapLocalState.inputs.some(
    (input) => !producedByThisCall.has(serializeQualifiedShieldedCoinInfo(input))
  );
};

// Refused by name before the offer is built; only user-owned outputs consult the resolver (see
// KeepStatePipeline "Shielded outputs are encrypted PER RECIPIENT").
const assertRecipientsResolvable = (
  zswapLocalState: Ledger8Transcript['zswapLocalState'],
  resolve: EncryptionPublicKeyResolver,
  circuitId: string
): void => {
  for (const { recipient } of zswapLocalState.outputs) {
    if (recipient.is_left && resolve(recipient.left) === undefined) {
      throw new Ledger8CallUnsupportedError('unmappable-recipient', circuitId, recipient.left);
    }
  }
};

/** Everything one ledger 8 call needs. */
export interface Ledger8CallPipelineRequest<TState> {
  // Bound to the head, distinct from `ledger8Era`: that difference is keep-state. Do not merge them.
  readonly era: LedgerEraFacade;
  /** The ledger 8 facade, which reads the contract's on-chain state. Always the pre-fork one. */
  readonly ledger8Era: LedgerEraFacade;
  readonly engine: Ledger8ExecutionEngine<TState>;
  readonly publicDataProvider: Ledger8PipelineReadSurface;
  readonly head: LedgerEra;
  /** The optional logger the dating step's breadcrumbs are written to. */
  readonly logger?: BreadcrumbSink;
  readonly contract: Ledger8Contract;
  readonly contractAddress: string;
  readonly circuitId: string;
  readonly args: readonly unknown[];
  readonly coinPublicKey: string;
  readonly privateState: unknown;
  readonly localVerifierKey: Uint8Array;
  readonly networkId: string;
  readonly ttl: Date;
  // A RESOLVER, never a bare key. DO NOT WIDEN: a bare key loses the recipient's coin silently
  // (see KeepStatePipeline "Shielded outputs are encrypted PER RECIPIENT").
  readonly encryptionPublicKey: EncryptionPublicKeyResolver;
}

/**
 * Reads the bytes a composer answered with as the unproven transaction of the
 * era it composed for, and seals it. The one place a composed transaction
 * becomes a handle.
 *
 * @throws PayloadNotATransactionError if the bytes are not an unproven
 *         transaction of that era.
 */
const sealComposed = async <E extends LedgerEra>(era: E, txBytes: Uint8Array): Promise<UnprovenTx> =>
  LedgerTransaction.seal(era, 'Unproven', await deserializeTransactionAtStage(era, 'Unproven', txBytes));

/**
 * What one ledger 8 call produced.
 *
 * @typeParam TState - The ledger 8 state type the engine works in. The
 * framework's own engine fills it with `Ledger8StateValue`; the replay double
 * fills it with its own marker.
 */
export interface Ledger8CallPipelineResult<TState> {
  /**
   * The UNPROVEN transaction, in the era of the network head it was composed
   * for: a post-fork head composes a v9 transaction even for a ledger 8
   * contract.
   */
  readonly unprovenTx: UnprovenTx;
  readonly circuitId: string;
  readonly nextPrivateState: unknown;
  // The circuit's own return value.
  readonly result: unknown;
  /** The ZK input the circuit was executed against. */
  readonly input: AlignedValue;
  /** The circuit's ZK output. */
  readonly output: AlignedValue;
  /** The private transcript outputs the execution produced. */
  readonly privateTranscriptOutputs: AlignedValue[];
  /** The public transcript the execution produced, unpartitioned. */
  readonly publicTranscript: Op<AlignedValue>[];
  /**
   * The guaranteed/fallible pair this call was composed against -- the same one
   * the Zswap offer was routed with. The composer draws it once and hands it to
   * the offer factory, so there is no second split for the two to disagree
   * about.
   */
  readonly partitionedTranscript: PartitionedTranscript;
  /**
   * The post-call Zswap local state, DECODED. Plain data in both runtimes --
   * the two `ZswapLocalState` interfaces are member-for-member identical -- so
   * this member survives a clone. Not to be confused with
   * `Ledger8CircuitContext.currentZswapLocalState`, which is the runtime's
   * byte-encoded form.
   */
  readonly nextZswapLocalState: ZswapLocalState;
  // The live post-call handle (ADR 0010).
  readonly nextContractState: TState;
  /**
   * The same post-call state as an {@link EncodedStateValue} -- the form that
   * outlives the runtime instance, and the one that is identical across
   * `onchain-runtime-v3`, `ledger-v8` and `ledger-v9`. Era-agnostic code reads
   * this; code that stays in this process can use the handle above.
   */
  readonly nextContractStateEncoded: EncodedStateValue;
  /**
   * Proof data for every contract call this circuit made: always exactly one
   * entry, the root call, because a pre-fork contract cannot make a
   * cross-contract call.
   */
  readonly calls: readonly Ledger8ContractCall<TState>[];
  /**
   * The coins this call minted to the CALLER's own key, filtered out of the
   * post-call Zswap state by the same era-independent helper the current era
   * uses. Empty when the call minted nothing to that key.
   */
  readonly newCoins: ShieldedCoinInfo[];
  /** Present exactly when the call moved shielded coins. */
  readonly guaranteedZswapOfferBytes: Uint8Array | undefined;
  /**
   * Present exactly when the call's own partition places a shielded movement in
   * the fallible half. The offer is built from the split the composer hands
   * back, so a movement the transcript places there is routed there rather than
   * falling into the guaranteed segment.
   */
  readonly fallibleZswapOfferBytes: Uint8Array | undefined;
}

/** {@link Ledger8CallPipelineRequest} without what reading the snapshot takes. */
export type Ledger8ComposeCallRequest<TState> = Omit<
  Ledger8CallPipelineRequest<TState>,
  'publicDataProvider' | 'logger' | 'ledger8Era'
>;

/**
 * {@link runLedger8CallPipeline} from the point the snapshot is in hand: every check, the
 * execution and the composition, so a fetched snapshot and a caller-supplied one run the same
 * code.
 *
 * @param request The era and engine to run against, and the call's own inputs.
 * @param snapshot The contract state to run against, already dated.
 * @returns The serialized unproven transaction and what the circuit produced.
 * @throws Everything {@link runLedger8CallPipeline} raises after its snapshot read.
 */
export const composeLedger8Call = async <TState>(
  request: Ledger8ComposeCallRequest<TState>,
  snapshot: Ledger8Snapshot
): Promise<Ledger8CallPipelineResult<TState>> => {
  const { era, engine, head, contract, contractAddress, circuitId } = request;

  // Here, not in `readLedger8Snapshot`: attach composes nothing and must not need parameters. Before
  // proving, so no proof is paid for against a cost model the chain does not run (see ErrorTaxonomy).
  const ledgerParameters = snapshot.state.ledgerParameters;
  if (ledgerParameters === undefined) {
    throw new LedgerParametersUnservedError(contractAddress);
  }
  if (ledgerParameters.era !== head) {
    throw new PublicStatesEraMismatchError(contractAddress, 'ledgerParameters', head, ledgerParameters.era);
  }
  // BEFORE proving, and before the circuit runs: a proof generated against a
  // key the chain does not hold is rejected on submission, so checking here
  // turns a paid-for, late failure into a free, immediate one.
  assertSnapshotVerifierKey(snapshot, circuitId, request.localVerifierKey, contractAddress);

  // The decoded state, with its balance on the same value, so the two cannot come off different reads.
  const transcript = await engine.executeCircuit({
    contract,
    circuitId,
    args: request.args,
    contractState: snapshot.decoded,
    address: contractAddress,
    coinPk: request.coinPublicKey,
    privateState: request.privateState
  });

  // Refused before composing: a held coin cannot be located without a Zswap chain state
  // (see KeepStatePipeline "Shielded coins the contract already held").
  if (spendsHeldCoin(transcript.zswapLocalState)) {
    throw new Ledger8CallUnsupportedError('shielded-spend', circuitId);
  }

  // Also before the offer is built, and for the same reason: a recipient this
  // path cannot resolve is refused by name here rather than by a bare assertion
  // inside the offer builder.
  assertRecipientsResolvable(transcript.zswapLocalState, request.encryptionPublicKey, circuitId);

  // An operation registry only. Post-fork it is re-expressed in the current era, because a pinned
  // read or an older indexer still serves a ledger 8 envelope (packages/protocol/docs/cross-era-operation-registry.md).
  //
  // Imported, not taken off `engine`: these are named by the era they WRITE and read era-neutral
  // entry points, so neither is ledger 8's to own. Reaching them through the v8 engine would also
  // make a ledger 9 artifact load ledger 8 to call one (#1872).
  //
  // `Promise<Uint8Array>` for every row, not only the ones that await: ledger 9 loads its runtime on
  // first use, so its builder is async, and a `Record` mixing sync and async rows would let a future
  // era be added without the caller awaiting it.
  const registeredOperationsByHead: Record<LedgerEra, () => Promise<Uint8Array>> = {
    v8: () => Promise.resolve(snapshot.state.raw),
    v9: () => reexpressOperationsForLedger9(snapshot.decoded.entryPoints),
    v10: () => Promise.resolve(reexpressOperationsForLedger10(snapshot.decoded.entryPoints))
  };
  const registeredOperations = await registeredOperationsByHead[head]();

  // Routed by head for the same reason the registry above is: the offer must be written by the
  // ledger that will read it. Ledger 10 renamed the preimage marker (`proof-preimage[v2]`), so an
  // offer built by the ledger 9 twin is refused by the v10 composer, naming only the option.
  //
  // Typed by what THIS call site passes rather than as `typeof zswapStateToSegmentedOffer`: the
  // eras' builders differ in the chain-state argument, which a keep-state call never supplies.
  const segmentedOfferByHead: Record<LedgerEra, SegmentedOfferBuilder> = {
    v8: zswapStateToSegmentedOffer,
    v9: zswapStateToSegmentedOffer,
    v10: zswapStateToSegmentedOfferForLedger10
  };
  const buildSegmentedOffer = segmentedOfferByHead[head];

  // Undefined until the composer calls the factory back, which is the fact the
  // refusal below rests on: an offer that is absent because the call moved no
  // shielded coin is a `routed` whose halves are both undefined, and that is a
  // different value from never having been asked at all.
  let routed: { readonly guaranteedBytes?: Uint8Array; readonly fallibleBytes?: Uint8Array } | undefined;

  const composed = era.composeCallTx({
    calls: [
      {
        contractAddress,
        circuitId,
        contractStateBytes: registeredOperations,
        // From the SAME read as the state above, which is the point: the parameters are dynamic
        // and must date from the block the call is built against. Composing against the ledger's
        // initial parameters partitions the transcript with a cost model the chain does not use,
        // and the node refuses the guaranteed segment for running out of gas.
        ledgerParametersBytes: ledgerParameters.serialize(),
        transcript: {
          kind: 'unpartitioned',
          preState: snapshot.encoded,
          publicTranscript: transcript.publicTranscript,
          partitionContext: transcript.partitionContext
        },
        privateTranscriptOutputs: transcript.privateTranscriptOutputs,
        input: transcript.input,
        output: transcript.output
      }
    ],
    networkId: request.networkId,
    ttl: request.ttl,
    // Routed against the composer's split, so a fallible movement is not forced into the guaranteed
    // segment (packages/protocol/docs/compose-refusal-order.md).
    zswapOffer: (partitions) => {
      // Checked, not destructured blind: a missing partition would silently route all to guaranteed.
      const [partition] = partitions;
      assertDefined(
        partition,
        `The ledger era composed circuit '${circuitId}' without a transcript partition to route its ` +
          'Zswap offer against.'
      );
      const offers = buildSegmentedOffer(transcript.zswapLocalState, request.encryptionPublicKey, undefined, partition);
      // Captured so the result can report WHICH segment each movement was
      // routed into; these are the report of the routing, not its input.
      routed = { guaranteedBytes: offers.guaranteed?.serialize(), fallibleBytes: offers.fallible?.serialize() };
      return routed;
    }
  });

  // An era that never called the offer factory would drop the circuit's coin movements; refused here.
  assertDefined(
    routed,
    `The ledger era composed circuit '${circuitId}' but did not build the call's Zswap offer: it never ` +
      'called the supplied `zswapOffer` factory.'
  );

  const [partitionedTranscript] = composed.partitions;
  assertDefined(
    partitionedTranscript,
    `The ledger era composed circuit '${circuitId}' without answering with its transcript partition.`
  );

  return {
    unprovenTx: await sealComposed(head, composed.txBytes),
    circuitId,
    nextPrivateState: transcript.privateStateAfter,
    result: transcript.result,
    input: transcript.input,
    output: transcript.output,
    privateTranscriptOutputs: transcript.privateTranscriptOutputs,
    publicTranscript: transcript.publicTranscript,
    partitionedTranscript,
    nextContractState: transcript.postContractState,
    nextContractStateEncoded: transcript.postContractStateEncoded,
    calls: [
      {
        contractAddress,
        circuitId,
        public: {
          // The state this call ENDED on. `compact-js` fills the current era's
          // member of this name from its FINAL query context, so the two eras
          // answer the same question under the same name.
          contractState: transcript.postContractState,
          contractStateEncoded: transcript.postContractStateEncoded,
          // The state this call BOUND to, as compact-js reports it: the very
          // handle the circuit executed against, not a second decode of the
          // same bytes. Published under its own name because the current era
          // means something else by `contractState`.
          preContractState: transcript.preContractState,
          // This one IS the snapshot's own primary state, forwarded rather than
          // re-encoded.
          preContractStateEncoded: snapshot.encoded,
          publicTranscript: transcript.publicTranscript,
          partitionedTranscript
        },
        private: {
          input: transcript.input,
          output: transcript.output,
          privateTranscriptOutputs: transcript.privateTranscriptOutputs
        },
        communicationCommitment: Option.none()
      }
    ],
    nextZswapLocalState: transcript.zswapLocalState,
    newCoins: zswapStateToNewCoins(request.coinPublicKey, transcript.zswapLocalState),
    guaranteedZswapOfferBytes: routed.guaranteedBytes,
    fallibleZswapOfferBytes: routed.fallibleBytes
  };
};

// One call in the fixed order (see KeepStatePipeline "The order one call runs in").
// Throws: everything `readLedger8Snapshot` throws; `BlankVerifierKeySlotError`,
// `VerifierKeyMismatchError`; `LedgerParametersUnservedError`; `PublicStatesEraMismatchError` for
// parameters of another era than the head; `Ledger8CallUnsupportedError` `'shielded-spend'`;
// `ComposeOptionError`, `ComposeFailedError` if the era refuses the composed call.
export const runLedger8CallPipeline = async <TState>(
  request: Ledger8CallPipelineRequest<TState>
): Promise<Ledger8CallPipelineResult<TState>> =>
  composeLedger8Call(
    request,
    await readLedger8Snapshot(
      request.ledger8Era,
      request.era,
      request.head,
      request.publicDataProvider,
      request.contractAddress,
      request.logger
    )
  );

/** Everything one ledger 8 deploy needs. */
export interface Ledger8DeployPipelineRequest {
  readonly era: LedgerEraFacade;
  readonly engine: Ledger8ExecutionEngine<unknown>;
  readonly contract: Ledger8Contract;
  readonly args: readonly unknown[];
  readonly privateState: unknown;
  readonly coinPublicKey: string;
  // Required, unlike the current era: the constructor leaves every slot blank (see KeepStatePipeline
  // "The verifier keys"). Must name exactly the declared entry points.
  readonly verifierKeys: ReadonlyMap<string, Uint8Array>;
  readonly networkId: string;
  readonly ttl: Date;
  /**
   * REQUIRED for the same reason the call path requires it: a constructor may
   * mint a coin, and encrypting that output to its recipient needs a key this
   * pipeline cannot derive on its own.
   */
  readonly encryptionPublicKey: EncryptionPublicKeyResolver;
  /**
   * The key to register as the deployed contract's maintenance authority.
   * Optional here and reported back on the result, because a caller that names
   * none gets a sampled key it could not have known in advance.
   */
  readonly signingKey?: Ledger8SigningKey;
}

/** What one ledger 8 deploy produced. */
export interface Ledger8DeployPipelineResult {
  /** The UNPROVEN transaction, in the era of the network head it was composed for. */
  readonly unprovenTx: UnprovenTx;
  /**
   * READ OFF the composition record, never derived: a deploy mints a fresh
   * nonce, so the same initial state deploys to a different address every time.
   */
  readonly contractAddress: string;
  /** The state that address was derived from — what a caller later calls against. */
  readonly initialContractStateBytes: Uint8Array;
  readonly nextPrivateState: unknown;
  /** The Zswap local state the constructor ended on. */
  readonly initialZswapState: ZswapLocalState;
  /**
   * Present exactly when the constructor minted a coin. Absent — not an empty
   * offer — when it minted none.
   */
  readonly guaranteedZswapOfferBytes: Uint8Array | undefined;
  // The caller's key or the sampled one. Until the store, this is the only copy.
  readonly signingKey: Ledger8SigningKey;
}

// No snapshot or head read of its own; the caller settled the era pairing.
export const runLedger8DeployPipeline = async (request: Ledger8DeployPipelineRequest): Promise<Ledger8DeployPipelineResult> => {
  // Before the constructor, against `provableCircuits`, so the refusal is a coded ComposeFailedError
  // and not the engine's untyped one (see KeepStatePipeline "The order after submission").
  for (const circuitId of Object.keys(request.contract.provableCircuits)) {
    if (!request.verifierKeys.has(circuitId)) {
      throw new ComposeFailedError(request.era.version, 'deploy-verifier-key', circuitId);
    }
  }

  const constructed = await request.engine.executeConstructor({
    contract: request.contract,
    verifierKeys: (circuitId) => Promise.resolve(request.verifierKeys.get(circuitId)),
    args: request.args,
    privateState: request.privateState,
    coinPk: request.coinPublicKey,
    signingKey: request.signingKey
  });

  // Refused by name here rather than by a bare assertion inside the offer
  // builder, exactly as the call path refuses it. A constructor cannot SPEND --
  // a contract that does not exist yet holds nothing -- so the recipient check
  // is the only one this path needs.
  assertRecipientsResolvable(constructed.zswapLocalState, request.encryptionPublicKey, LEDGER8_CONSTRUCTOR_ENTRY_POINT);

  // A deploy has no transcript to partition against, and `composeDeployTx`
  // takes a guaranteed offer only, so the whole of the constructor's output
  // list belongs to the guaranteed segment.
  const guaranteedZswapOfferBytes = zswapStateToOffer(
    constructed.zswapLocalState,
    request.encryptionPublicKey
  )?.serialize();

  const deployed: DeployResultPojo = request.era.composeDeployTx({
    contractStateBytes: constructed.contractState.serialize(),
    verifierKeys: request.verifierKeys,
    networkId: request.networkId,
    ttl: request.ttl,
    guaranteedZswapOfferBytes
  });

  return {
    unprovenTx: await sealComposed(request.era.version, deployed.txBytes),
    contractAddress: deployed.contractAddress,
    initialContractStateBytes: deployed.initialContractStateBytes,
    nextPrivateState: constructed.privateState,
    initialZswapState: constructed.zswapLocalState,
    guaranteedZswapOfferBytes,
    // Read off the CONSTRUCTOR's answer rather than echoed from the request:
    // the two differ exactly when the caller named none, which is the case
    // where losing the key loses the contract.
    signingKey: constructed.signingKey
  };
};

/** What one ledger 8 maintenance update is composed from. */
export interface Ledger8MaintenancePipelineRequest {
  /** The ledger 8 facade, which reads a ledger 8 envelope. See {@link readLedger8Snapshot}. */
  readonly ledger8Era: LedgerEraFacade;
  /** The facade bound to the network head. */
  readonly era: LedgerEraFacade;
  readonly head: LedgerEra;
  readonly engine: Pick<Ledger8ExecutionEngine<unknown>, 'composeMaintenanceTx'>;
  readonly publicDataProvider: Ledger8PipelineReadSurface;
  readonly logger?: BreadcrumbSink;
  readonly contract: Ledger8Contract;
  readonly contractAddress: string;
  readonly coinPublicKey: string;
  readonly signingKey: Ledger8SigningKey;
  readonly networkId: string;
  readonly ttl: Date;
  readonly update: Ledger8MaintenanceUpdate;
}

/**
 * Refuses an update the contract's current verifier-key slot cannot take, with the same refusals
 * the current era's maintenance functions raise: an insert needs the slot empty, a remove needs a
 * key in it.
 *
 * @param snapshot The one snapshot this operation read.
 * @param update The update to check. A replacement touches no slot.
 * @param contractAddress The contract being maintained, named in the refusal.
 * @throws Ledger8AmbiguousEntryPointError if the state declares the circuit twice.
 * @throws InvalidArgumentError if an insert targets a slot that holds a key, or a remove targets a
 * circuit the state does not declare.
 * @throws BlankVerifierKeySlotError if a remove targets a slot that holds no key.
 */
const assertMaintenanceSlot = (
  snapshot: Ledger8Snapshot,
  update: Ledger8MaintenanceUpdate,
  contractAddress: string
): void => {
  if (update.kind === 'replace-authority') {
    return;
  }
  const { circuitId } = update;
  const entryPoint = snapshotEntryPoint(snapshot, circuitId, contractAddress);
  if (update.kind === 'insert-verifier-key') {
    if (entryPoint?.verifierKey !== undefined) {
      throw new InvalidArgumentError(
        `Circuit '${circuitId}' is already defined for contract at address '${contractAddress}'`
      );
    }
    return;
  }
  if (entryPoint === undefined) {
    throw new InvalidArgumentError(`Circuit '${circuitId}' not found for contract at address '${contractAddress}'`);
  }
  if (entryPoint.verifierKey === undefined) {
    throw new BlankVerifierKeySlotError(circuitId);
  }
};

/**
 * Composes one ledger 8 maintenance update: read ONE snapshot, check the slot the update
 * targets, then have the engine build, sign and compose it against the snapshot's own bytes.
 *
 * The bytes the engine signs against are the snapshot's, so the slot check and the signature
 * describe the same state.
 *
 * @param request The era facades, the engine, the read surface, the contract, the key and the update.
 * @returns The UNPROVEN transaction, in the head's era.
 * @throws Every error {@link readLedger8Snapshot} and {@link assertMaintenanceSlot} raise.
 * @throws MaintenanceAuthorityMismatchError if the key is not the one the contract's authority
 * was built from. Raised before anything is proven.
 * @throws ComposeOptionError, ComposeFailedError if the engine refuses the update.
 */
export const runLedger8MaintenancePipeline = async (request: Ledger8MaintenancePipelineRequest): Promise<UnprovenTx> => {
  const snapshot = await readLedger8Snapshot(
    request.ledger8Era,
    request.era,
    request.head,
    request.publicDataProvider,
    request.contractAddress,
    request.logger
  );
  assertMaintenanceSlot(snapshot, request.update, request.contractAddress);

  const txBytes = await request.engine.composeMaintenanceTx({
    contract: request.contract,
    contractAddress: request.contractAddress,
    contractStateBytes: snapshot.state.raw,
    coinPublicKey: request.coinPublicKey,
    signingKey: request.signingKey,
    networkId: request.networkId,
    ttl: request.ttl,
    update: request.update
  });
  return sealComposed(request.head, txBytes);
};
