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

// The ledger 8 entry points: the part of the pipeline that touches the outside world;
// `./ledger8-pipeline.ts` is the pure order (see KeepStatePipeline). Every head reading is
// breadcrumbed with its `HeadReadingProvenance` (see Breadcrumbs).

import type {
  Ledger8SigningKey,
  LedgerEraFacade
} from '@midnightntwrk/midnight-js-protocol';
import {
  isNewerEra,
  type LedgerEra,
  loadLedger8Engine,
  loadLedgerEra,
  NO_CIRCUIT
} from '@midnightntwrk/midnight-js-protocol';
import { InvalidArgumentError, InvariantViolationError } from '@midnightntwrk/midnight-js-protocol/errors';
import { type CoinPublicKey, type EncPublicKey } from '@midnightntwrk/midnight-js-protocol/v9';
import type { SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import {
  assertProvidersSupportEra,
  type ContractPrivateStates,
  type FinalizedTxRead,
  type Ledger8FinalizedTxData,
  LedgerTransaction,
  type MidnightConfig,
  type MidnightProvider,
  type PrivateStateId,
  type PrivateStateProvider,
  type ProofProvider,
  type PublicDataProvider,
  type ReadMethod,
  SerializedContractState,
  SucceedEntirely,
  type TransactionProviders,
  type UnprovenTx,
  type WalletProvider,
  type ZKConfigProvider
} from '@midnightntwrk/midnight-js-types';
import {
  assertIsContractAddress,
  assertNever,
  assertValidMidnightConfig,
  intentTtl,
  parseCoinPublicKeyToHex
} from '@midnightntwrk/midnight-js-utils';

import {
  EraInvariantViolationError,
  ForkCrossedDuringOperationError,
  IncompleteCallTxPrivateStateConfig,
  Ledger8NotStoredError,
  Ledger8SigningKeyError,
  Ledger8UnconfirmedError,
  NetworkVersionStateMismatchError,
  PrivateStateNotFoundError,
  SubmitRejectionUndiagnosedError,
  type SubmittedContractOperation,
  type SubmittedOperationKind,
  TxFailedError
} from '../errors';
import type { Ledger8Contract } from '../ledger8-contract';
import type {
  AnyLedger8CallOptionsWithInitialStates,
  AnyLedger8CallTxOptions,
  AnyLedger8DeployContractOptions,
  AnyLedger8FinalizedCallTxData,
  AnyLedger8FinalizedDeployTxData,
  AnyLedger8SubmittedCallTx,
  AnyLedger8UnprovenDeployTxOptions,
  AnyLedger8UnsubmittedCallTxData,
  AnyLedger8UnsubmittedDeployTxData
} from '../ledger8-contract';
import { type BreadcrumbSink, emitPipelineSelection } from './breadcrumbs';
import {
  acquireHeadEra,
  assertEraCompatible,
  type HeadEraReading,
  type HeadVersionSource,
  ownContractState,
  ownLedgerParameters,
  requireContractStateRead,
  requireStateOption,
  requireTaggedRecord,
  type ResolvedOperationEra,
  resolveOperationEra
} from './era';
import {
  assertSnapshotVerifierKey,
  composeLedger8Call,
  decodeLedger8Snapshot,
  type Ledger8CallPipelineResult,
  type Ledger8DeployPipelineResult,
  type Ledger8ExecutionEngine,
  type Ledger8MaintenanceUpdate,
  type Ledger8Snapshot,
  type Ledger8SnapshotBytes,
  type Ledger8StateValue,
  readLedger8Snapshot,
  runLedger8DeployPipeline,
  runLedger8MaintenancePipeline
} from './ledger8-pipeline';
import {
  fromStoredLedger8SigningKey,
  requireLedger8SigningKey,
  toStoredLedger8SigningKey
} from './ledger8-signing-key';
import { assertCallPrivateStateIdNamed } from './private-state-pairing';
import { requireDeployedContract } from './required-reads';
import { diagnosedSubmit } from './stale-head';
import { atProviderMethod, proveBalanceSubmit } from './submit-payload';
import { createEncryptionPublicKeyResolver } from './utils';

// A `Pick`, so a reader and a test see exactly which members are consulted.
export interface Ledger8EntryProviders {
  readonly publicDataProvider: PublicDataProvider;
  readonly zkConfigProvider: ZKConfigProvider<string>;
  readonly proofProvider: ProofProvider;
  readonly walletProvider: WalletProvider;
  readonly midnightProvider: MidnightProvider;
  readonly config: MidnightConfig;
  // Optional: only the dispatch breadcrumbs read it.
  readonly loggerProvider?: BreadcrumbSink;
}

// Narrow on purpose: a reader and a test see that acquisition reads nothing else.
export interface Ledger8RuntimeProviders extends TransactionProviders {
  readonly publicDataProvider: HeadVersionSource;
}

// Acquired once at the operation's start. The engine's state type is fixed only here.
export interface Ledger8Runtime {
  readonly resolved: ResolvedOperationEra;
  readonly engine: Ledger8ExecutionEngine<Ledger8StateValue>;
  // Reads the chain's bytes; `resolved.era` composes for the head. Post-fork they differ, and that
  // difference IS keep-state (see KeepStatePipeline).
  readonly ledger8Era: LedgerEraFacade;
}

/**
 * The gates every acquired ledger 8 runtime passes: the era pairing, the provider set and the
 * pipeline-selection breadcrumb, in that order.
 */
const admitLedger8Runtime = (
  runtime: Ledger8Runtime,
  providers: TransactionProviders,
  kind: SubmittedOperationKind,
  breadcrumbs?: { readonly logger?: BreadcrumbSink; readonly contractAddress?: string }
): Ledger8Runtime => {
  const { resolved } = runtime;
  assertEraCompatible('v8', resolved.head, kind);
  // Before any composition: a provider that cannot take the payload is found before a proof is paid for.
  assertProvidersSupportEra(resolved.head, providers);
  // After the gates, so the breadcrumb never claims a pipeline for a refused operation.
  emitPipelineSelection(breadcrumbs?.logger, resolved, 'v8', breadcrumbs?.contractAddress);

  return runtime;
};

// The one acquisition funnel for every ledger 8 operation that reads the network. Both acquisitions
// start together; keep it that way. The provider check uses the HEAD era, not the artifact's
// (ADR 0014; EraDispatch "Refusing a provider set"; KeepStatePipeline).
// Throws: `EraMismatchError` (`'ledger8-deploy-on-ledger9-network'`,
// `'ledger8-maintenance-on-ledger9-network'`) on a post-fork head; `UnknownProtocolVersionError` for a
// head off the timeline; `Ledger8RuntimeMissingError`; `ProviderEraUnsupportedError` for a provider
// that does not serve the head era.
export const acquireLedger8Runtime = async (
  providers: Ledger8RuntimeProviders,
  kind: SubmittedOperationKind,
  breadcrumbs?: { readonly logger?: BreadcrumbSink; readonly contractAddress?: string }
): Promise<Ledger8Runtime> => {
  const [resolved, engine, ledger8Era] = await Promise.all([
    resolveOperationEra(providers.publicDataProvider, breadcrumbs?.logger),
    loadLedger8Engine(),
    loadLedgerEra('v8')
  ]);
  return admitLedger8Runtime({ resolved, engine, ledger8Era }, providers, kind, breadcrumbs);
};

/**
 * {@link acquireLedger8Runtime} for a head reading the caller already took, so a scope that read the
 * head once acquires its runtime without a second read.
 *
 * @throws Everything {@link acquireLedger8Runtime} raises after its head read.
 */
export const acquireLedger8RuntimeForReading = async (
  reading: HeadEraReading,
  providers: TransactionProviders,
  kind: SubmittedOperationKind,
  breadcrumbs?: { readonly logger?: BreadcrumbSink; readonly contractAddress?: string }
): Promise<Ledger8Runtime> => {
  const [resolved, engine, ledger8Era] = await Promise.all([
    acquireHeadEra(reading),
    loadLedger8Engine(),
    loadLedgerEra('v8')
  ]);
  return admitLedger8Runtime({ resolved, engine, ledger8Era }, providers, kind, breadcrumbs);
};

/**
 * Refuses a provider set that cannot carry a ledger 8 operation. The ledger 8 path reads the
 * head and checks the transaction providers before it builds anything, and a router's ledger 9
 * overloads take a narrower set, so a caller the compiler never checked can reach it without them.
 *
 * @param providers The provider set a router received.
 * @param functionName The router, for the message.
 * @throws InvalidArgumentError naming every missing provider.
 */
export function assertLedger8TransactionProviders<P extends object>(
  providers: P,
  functionName: string
): asserts providers is P & Pick<Ledger8EntryProviders, 'publicDataProvider' | 'proofProvider' | 'midnightProvider'> {
  const missing = (['publicDataProvider', 'proofProvider', 'midnightProvider'] as const).filter((name) => {
    const provider: unknown = Reflect.get(providers, name);
    return provider === undefined || provider === null;
  });
  if (missing.length > 0) {
    throw new InvalidArgumentError(
      `${functionName} was given a ledger 8 contract without ${missing.map((name) => `'${name}'`).join(', ')}. ` +
        'A ledger 8 contract is built with the full provider set: it reads the network head and checks ' +
        'the transaction providers before anything is built.'
    );
  }
}

/**
 * The handle's era is the HEAD's, never the contract toolchain's. Only a `submitTx` rejection gets
 * the fork diagnosis: proving and balancing touch no chain state. A provider rejection is sanitized
 * by {@link atProviderMethod} (see KeepStatePipeline; ForkCrossedRemediation).
 *
 * @throws InvariantViolationError if `unprovenTx` is not in the head's era, before any provider call.
 * @throws EraInvariantViolationError, InvalidTransactionHandleError if a provider answers in the
 * other era or with something other than the next-stage handle.
 * @throws ProviderFailedError if a provider rejects, with its failure sanitized onto `cause`.
 * @throws ForkCrossedDuringOperationError, SubmitRejectionUndiagnosedError if the submission was
 * rejected and the head moved or cannot be compared (see `handleSubmitRejection`).
 */
export const submitLedger8Tx = async (
  providers: Pick<
    Ledger8EntryProviders,
    'publicDataProvider' | 'proofProvider' | 'walletProvider' | 'midnightProvider' | 'loggerProvider' | 'config'
  >,
  unprovenTx: UnprovenTx,
  operation: SubmittedContractOperation
): Promise<string> => {
  const { circuitId, networkVersion } = operation;
  if (unprovenTx.era !== networkVersion) {
    throw new InvariantViolationError(
      `The ledger 8 pipeline built a '${unprovenTx.era}' transaction while the network was on '${networkVersion}' ` +
        `for circuit '${circuitId}' of contract '${operation.contractAddress}', before any provider was called`
    );
  }
  return proveBalanceSubmit(
    providers,
    unprovenTx,
    circuitId,
    diagnosedSubmit(providers.publicDataProvider, operation, circuitId, providers.loggerProvider)
  );
};

/** What attaching to an already-deployed ledger 8 contract arrived with. */
export interface Ledger8FindRequest {
  readonly contract: Ledger8Contract;
  readonly contractAddress: string;
  /** Every entry point whose key is checked against the chain's slot. */
  readonly circuitIds: readonly string[];
}

/** The result of attaching to an already-deployed ledger 8 contract. */
export interface Ledger8FoundState {
  readonly deployTxData: FinalizedTxRead;
  /** The deploy-time state of the contract, as `queryDeployContractState` serves it. */
  readonly initialContractState: SerializedContractState;
}

/**
 * A read path that still dates the envelope and checks every key, so a mis-dispatch is caught at
 * attach time; the record stays era-tagged (see KeepStatePipeline).
 *
 * @throws ContractNotFoundError if the read surface serves no deploy-time state.
 * @throws UnknownLedgerEraError, InvalidSerializedStateError if that state is not a contract state of
 * a known era.
 * @throws InvalidArgumentError if the address is malformed or the artifact declares no callable circuit.
 * @throws EraMismatchError, UnknownLedgerEraError from era resolution.
 * @throws {@link NetworkVersionStateMismatchError}, IndexerInconsistencyError for an envelope newer than the head.
 * @throws StateDecodeFailedError, StateInconsistentError if the envelope does not decode cleanly.
 * @throws Ledger8AmbiguousEntryPointError if the state names a circuit twice.
 * @throws BlankVerifierKeySlotError, VerifierKeyMismatchError if a chain slot is empty or differs.
 */
export const findLedger8Contract = async (
  providers: Pick<Ledger8EntryProviders, 'publicDataProvider' | 'zkConfigProvider' | 'loggerProvider'>,
  request: Ledger8FindRequest
): Promise<Ledger8FoundState> => {
  assertIsContractAddress(request.contractAddress);

  const [resolved, ledger8Era] = await Promise.all([
    resolveOperationEra(providers.publicDataProvider, providers.loggerProvider),
    loadLedgerEra('v8')
  ]);
  assertEraCompatible('v8', resolved.head, 'call');
  emitPipelineSelection(providers.loggerProvider, resolved, 'v8', request.contractAddress);

  // Every cheap refusal before the UNBOUNDED watch below, empty circuit list first (see KeepStatePipeline).
  if (request.circuitIds.length === 0) {
    throw new InvalidArgumentError(
      `Contract at '${request.contractAddress}' cannot be attached to: the artifact declares no callable ` +
        'circuits, so there is no verifier key to check it against and nothing to call on it.'
    );
  }

  // One snapshot for every key: per-circuit reads could check keys against different states.
  const snapshot = await readLedger8Snapshot(
    ledger8Era,
    // `resolved.era`, not a second `loadLedgerEra`: the facade bound to this head was acquired at
    // the operation's start, and acquiring one is a lazy WASM load.
    resolved.era,
    resolved.head,
    providers.publicDataProvider,
    request.contractAddress,
    providers.loggerProvider
  );
  for (const circuitId of request.circuitIds) {
    assertSnapshotVerifierKey(
      snapshot,
      circuitId,
      await providers.zkConfigProvider.getVerifierKey(circuitId),
      request.contractAddress
    );
  }

  // Tagged, not attributed: a found contract was deployed in whichever era was current then.
  const deployTxData = requireTaggedRecord(
    await providers.publicDataProvider.watchForDeployTxData(request.contractAddress),
    'watchForDeployTxData'
  );
  const deployState = requireDeployedContract(
    await providers.publicDataProvider.queryDeployContractState(request.contractAddress),
    request.contractAddress
  );
  return { deployTxData, initialContractState: requireContractStateRead(deployState, 'queryDeployContractState') };
};

/**
 * Refuses a ledger 8 transaction the node recorded with a non-success
 * status.
 *
 * Raises {@link TxFailedError} with the era-tagged record.
 *
 * @param record The finalized record the read surface reported.
 * @param circuitId The circuit this flow ran.
 * @param contractAddress The contract the call targeted.
 * @param privateState The next private state the call computed, carried onto the refusal unstored.
 * @throws TxFailedError if the recorded status is not `SucceedEntirely`.
 * @see {@link ErrorTaxonomy} for why the two eras cannot share a record type.
 */
export const assertLedger8TxSucceeded = (
  record: FinalizedTxRead,
  circuitId: string,
  contractAddress: string,
  privateState: unknown
): void => {
  if (record.status === SucceedEntirely) {
    return;
  }
  throw new TxFailedError('call', record, { circuitId, contractAddress, privateState });
};

/**
 * Refuses a ledger 8 DEPLOYMENT the node recorded with a non-success
 * status.
 *
 * Its own refusal rather than {@link assertLedger8TxSucceeded} because the
 * error carries the address and the signing key of the deployment.
 *
 * @param record The finalized record the read surface reported.
 * @param contractAddress The address this deployment composed.
 * @param signingKey The key the deployment's maintenance authority was built
 * from, carried onto the refusal.
 * @param privateState The private state the constructor produced, carried onto the refusal unstored.
 * @throws TxFailedError if the recorded status is not `SucceedEntirely`.
 */
const assertLedger8DeploySucceeded = (
  record: FinalizedTxRead,
  contractAddress: string,
  signingKey: SigningKey,
  privateState: unknown
): void => {
  if (record.status === SucceedEntirely) {
    return;
  }
  throw new TxFailedError('deploy', record, { contractAddress, signingKey, privateState });
};

// Dated against the HEAD; `era` and `public.era` may legitimately differ (keep-state). KEEP THIS
// AHEAD OF THE STATUS CHECK (see EraDispatch "Dating a finalized record against the head").
export const assertLedger8RecordEra = (
  record: FinalizedTxRead,
  head: LedgerEra,
  circuitId: string,
  method: ReadMethod
): void => {
  // Shape before era: a missing tag is a different fault from a wrong one, with another remedy.
  const tagged = requireTaggedRecord(record, method, circuitId);
  if (tagged.era === head) {
    return;
  }
  throw new EraInvariantViolationError(method, circuitId, head, tagged.era);
};

/**
 * Reads back a record that only ledger 8 can have made, narrowing it to that era: the
 * record of an operation the era gate admits only on a pre-fork head.
 *
 * @throws UnknownLedgerEraError if the record carries no era tag.
 * @throws EraInvariantViolationError if the record is not a ledger 8 one.
 */
const requireLedger8Record = (
  record: FinalizedTxRead,
  head: LedgerEra,
  circuitId: string,
  method: ReadMethod
): Ledger8FinalizedTxData => {
  const tagged = requireTaggedRecord(record, method, circuitId);
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 8 path refuses every other era
  if (tagged.era !== 'v8') {
    throw new EraInvariantViolationError(method, circuitId, head, tagged.era);
  }
  return tagged;
};

/** The private-state members a ledger 8 call reads and writes. */
export type Ledger8PrivateStateSurface = Pick<PrivateStateProvider, 'forContract'>;

// Widened here, not on `Ledger8PrivateStateSurface`, so it shows that a CALL never writes a signing key.
export type Ledger8DeployPrivateStateSurface = Ledger8PrivateStateSurface &
  Pick<PrivateStateProvider, 'setSigningKey'>;

// No id is fine; an id with nothing stored MUST stay an error, or a default state is proved
// silently (see KeepStatePipeline "Reading the private state").
const readLedger8PrivateState = async (
  privateStates: ContractPrivateStates,
  privateStateId: string | undefined
): Promise<unknown> => {
  if (privateStateId === undefined) {
    return undefined;
  }
  const privateState = await privateStates.get(privateStateId);
  // Same first sentence as the current era, plus a remediation: a call cannot seed its own id.
  if (privateState === undefined || privateState === null) {
    throw new PrivateStateNotFoundError(
      `No private state found at private state ID '${privateStateId}'. A ledger 8 call cannot ` +
        'seed one - only `deployContract`, `submitDeployTx`, `submitLedger8DeployTx` and `findDeployedContract` ' +
        'take an `initialPrivateState`, ' +
        'each alongside the `privateStateId` it is stored under - so seed it at deploy time or at ' +
        'attach time, or write it directly with `privateStateProvider.forContract(contractAddress).set(privateStateId, state)` ' +
        'before calling, or omit `privateStateId` for a contract that carries no private state.'
    );
  }
  return privateState;
};

/** The options a ledger 8 call entry point received, in the shape this layer reads them. */
export interface Ledger8CallEntryOptions {
  readonly compiledContract: Ledger8Contract;
  readonly contractAddress: string;
  readonly circuitId: string;
  readonly args?: readonly unknown[];
  readonly privateStateId?: string;
  readonly additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>;
}

// `privateStateProvider` is optional, as in the current era; a `privateStateId` without it is refused.
export interface Ledger8CallEntryProviders extends Ledger8EntryProviders {
  readonly privateStateProvider?: Ledger8PrivateStateSurface;
}

// `args` is a conditional member (absent for a zero-argument circuit), so it is read with `in` and
// defaulted once, here.
export const toLedger8CallEntryOptions = (options: AnyLedger8CallTxOptions): Ledger8CallEntryOptions => ({
  compiledContract: options.compiledContract,
  contractAddress: options.contractAddress,
  circuitId: options.circuitId,
  args: 'args' in options ? options.args : [],
  ...('privateStateId' in options ? { privateStateId: options.privateStateId } : {}),
  additionalCoinEncPublicKeyMappings: options.additionalCoinEncPublicKeyMappings
});

// Built in ONE place: two construction sites could report different executions of one call.
const toLedger8CallTxData = (
  call: Ledger8CallPipelineResult<Ledger8StateValue>
): AnyLedger8UnsubmittedCallTxData => ({
  era: 'v8',
  public: {
    publicTranscript: call.publicTranscript,
    partitionedTranscript: call.partitionedTranscript,
    nextContractState: call.nextContractState,
    nextContractStateEncoded: call.nextContractStateEncoded
  },
  private: {
    input: call.input,
    output: call.output,
    privateTranscriptOutputs: call.privateTranscriptOutputs,
    result: call.result,
    nextPrivateState: call.nextPrivateState,
    nextZswapLocalState: call.nextZswapLocalState,
    newCoins: call.newCoins,
    unprovenTx: call.unprovenTx
  },
  calls: call.calls
});

// Carries the NETWORK's head era (not the pipeline's), so no later step reads the head again (ADR 0007).
export interface Ledger8BuiltCall {
  readonly data: AnyLedger8UnsubmittedCallTxData;
  readonly head: LedgerEra;
  /** The contract state and private state the call ran against. */
  readonly states: Ledger8ScopeStates;
}

/** The contract and private state a call in a scope is made against. */
export interface Ledger8CallIdentity {
  readonly contractAddress: string;
  readonly privateStateId?: string;
}

/** The states a call in a scope runs against: those the scope read first, or those its last call ended on. */
export interface Ledger8ScopeStates {
  readonly snapshot: Ledger8Snapshot;
  readonly privateState: unknown;
}

/**
 * What a call in a scope reads from the scope instead of from the network and the private-state
 * store: the runtime the scope acquired once, and the states of the calls already in it.
 */
export interface Ledger8CallScope {
  readonly runtime: Ledger8Runtime;
  /**
   * @returns The states to run against, or `undefined` before the scope holds a call.
   * @throws ScopedTransactionIdentityMismatchError if the scope holds states of another contract or private state.
   */
  statesFor(identity: Ledger8CallIdentity): Ledger8ScopeStates | undefined;
}

// Builds one ledger 8 call and persists nothing. The artifact era is not read again (one ZK config
// round trip per operation). The verifier key is fetched before the pipeline, so the key check runs
// before any proof. The pipeline gets a RESOLVER, never a bare key (see KeepStatePipeline "The order
// one call runs in" and "Shielded outputs are encrypted PER RECIPIENT"). In a scope, states come
// from the scope after its first call.
// Throws: `InvalidArgumentError` (bad address, unknown circuit, `privateStateId` present but
// `undefined`/`null`); `IncompleteCallTxPrivateStateConfig`; `ScopedTransactionIdentityMismatchError`;
// `PrivateStateNotFoundError`; `EraMismatchError`,
// `UnknownLedgerEraError`; `NetworkVersionStateMismatchError`, `IndexerInconsistencyError`;
// `StateDecodeFailedError`, `StateInconsistentError`; `Ledger8AmbiguousEntryPointError`;
// `BlankVerifierKeySlotError`, `VerifierKeyMismatchError`; `Ledger8CallUnsupportedError`
// (`'shielded-spend'`, `'unmappable-recipient'`); `ProviderEraUnsupportedError`.
export const buildLedger8CallTx = async (
  providers: Ledger8CallEntryProviders,
  options: Ledger8CallEntryOptions,
  scope?: Ledger8CallScope
): Promise<Ledger8BuiltCall> => {
  // Local refusals first: an unknown circuit id would otherwise surface as a blank key slot on chain.
  assertIsContractAddress(options.contractAddress);
  if (!Object.hasOwn(options.compiledContract.provableCircuits, options.circuitId)) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }
  assertValidMidnightConfig(providers.config);

  if ('privateStateId' in options) {
    if (providers.privateStateProvider === undefined) {
      throw new IncompleteCallTxPrivateStateConfig();
    }
    assertCallPrivateStateIdNamed(options.privateStateId);
  }
  const identity: Ledger8CallIdentity = { contractAddress: options.contractAddress, privateStateId: options.privateStateId };
  const scopeStates = scope?.statesFor(identity);
  const privateState =
    scopeStates !== undefined
      ? scopeStates.privateState
      : providers.privateStateProvider === undefined
        ? undefined
        : await readLedger8PrivateState(
            providers.privateStateProvider.forContract(options.contractAddress),
            options.privateStateId
          );

  const { networkId } = providers.config;
  const ttl = intentTtl(providers.config);
  const { resolved, engine, ledger8Era } =
    scope?.runtime ??
    (await acquireLedger8Runtime(providers, 'call', {
      logger: providers.loggerProvider,
      contractAddress: options.contractAddress
    }));
  const localVerifierKey = await providers.zkConfigProvider.getVerifierKey(options.circuitId);

  // Read ONCE, for both the circuit and the resolver: two reads could disagree and mis-encrypt.
  // Normalized because the ledger 8 `encodeCoinPublicKey` takes hex only and a real wallet answers
  // Bech32m. DO NOT DROP IT: the testkit wallet answers hex, so no test here catches its absence.
  const coinPublicKey = parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), networkId);

  const snapshot =
    scopeStates?.snapshot ??
    (await readLedger8Snapshot(
      ledger8Era,
      resolved.era,
      resolved.head,
      providers.publicDataProvider,
      options.contractAddress,
      providers.loggerProvider
    ));

  const call = await composeLedger8Call({
    era: resolved.era,
    engine,
    head: resolved.head,
    contract: options.compiledContract,
    contractAddress: options.contractAddress,
    circuitId: options.circuitId,
    args: options.args ?? [],
    coinPublicKey,
    privateState,
    localVerifierKey,
    networkId,
    ttl,
    encryptionPublicKey: createEncryptionPublicKeyResolver(
      networkId,
      coinPublicKey,
      providers.walletProvider.getEncryptionPublicKey(),
      options.additionalCoinEncPublicKeyMappings
    )
  }, snapshot);

  return { data: toLedger8CallTxData(call), head: resolved.head, states: { snapshot, privateState } };
};

// `buildLedger8CallTx` on states the caller read itself: reads neither the head nor the state.
// Refuses a state written by a later ledger than `options.head` (InvalidArgumentError).
export const buildLedger8CallTxFromStates = async (
  zkConfigProvider: Pick<ZKConfigProvider<string>, 'getVerifierKey'>,
  options: AnyLedger8CallOptionsWithInitialStates,
  walletEncryptionPublicKey: EncPublicKey
): Promise<AnyLedger8UnsubmittedCallTxData> => {
  const { head } = options;
  assertIsContractAddress(options.contractAddress);
  if (!Object.hasOwn(options.compiledContract.provableCircuits, options.circuitId)) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }
  assertValidMidnightConfig(options.config, 'options.config');
  assertEraCompatible('v8', head, 'call');
  const initialContractState = requireStateOption(
    options.initialContractState,
    ownContractState,
    'initialContractState',
    'SerializedContractState'
  );
  const ledgerParameters = requireStateOption(
    options.ledgerParameters,
    ownLedgerParameters,
    'ledgerParameters',
    'SerializedLedgerParameters'
  );
  if (isNewerEra(initialContractState.era, head)) {
    throw new InvalidArgumentError(
      `options.initialContractState was written by the '${initialContractState.era}' ledger, but options.head ` +
        `is '${head}'. A contract state is never newer than the network it was read from: read the head and ` +
        `the state from the same block and pass both.`
    );
  }

  const state: Ledger8SnapshotBytes = { raw: initialContractState.serialize(), ledgerParameters };
  const { networkId } = options.config;
  const [era, engine, ledger8Era] = await Promise.all([loadLedgerEra(head), loadLedger8Engine(), loadLedgerEra('v8')]);
  const localVerifierKey = await zkConfigProvider.getVerifierKey(options.circuitId);
  const coinPublicKey = parseCoinPublicKeyToHex(options.coinPublicKey, networkId);

  const call = await composeLedger8Call(
    {
      era,
      engine,
      head,
      contract: options.compiledContract,
      contractAddress: options.contractAddress,
      circuitId: options.circuitId,
      args: 'args' in options ? options.args : [],
      coinPublicKey,
      privateState: options.initialPrivateState,
      localVerifierKey,
      networkId,
      ttl: intentTtl(options.config),
      encryptionPublicKey: createEncryptionPublicKeyResolver(
        networkId,
        coinPublicKey,
        walletEncryptionPublicKey,
        options.additionalCoinEncPublicKeyMappings
      )
    },
    decodeLedger8Snapshot(ledger8Era, era, initialContractState.era, state)
  );

  return toLedger8CallTxData(call);
};

/**
 * Builds one ledger 8 call and proves, balances and submits it -- what both high-level entry
 * points share.
 *
 * @param providers The provider set.
 * @param options The call the entry point received.
 * @returns The transaction id, the circuit, the execution data and the head era it was built for.
 * @throws Every error {@link buildLedger8CallTx} and {@link submitLedger8Tx} raise.
 */
const submitBuiltLedger8Call = async (
  providers: Ledger8CallEntryProviders,
  options: Ledger8CallEntryOptions
): Promise<{
  readonly txId: string;
  readonly circuitId: string;
  readonly callTxData: AnyLedger8UnsubmittedCallTxData;
  readonly head: LedgerEra;
}> => {
  const { data, head } = await buildLedger8CallTx(providers, options);
  const txId = await submitLedger8Tx(providers, data.private.unprovenTx, {
    networkVersion: head,
    kind: 'call',
    circuitId: options.circuitId,
    contractAddress: options.contractAddress
  });
  return { txId, circuitId: options.circuitId, callTxData: data, head };
};

// Stores nothing: a submission is no evidence the chain accepted the call (see KeepStatePipeline
// "The asynchronous call stores nothing").
export const submitLedger8CallTxAsync = async (
  providers: Ledger8CallEntryProviders,
  options: Ledger8CallEntryOptions
): Promise<AnyLedger8SubmittedCallTx> => {
  const { txId, circuitId, callTxData } = await submitBuiltLedger8Call(providers, options);
  return { era: 'v8', txId, circuitId, callTxData };
};

// The record stays era-tagged (see EraDispatch "Dating a finalized record against the head").
// TxFailedError is raised before the private state is stored (see KeepStatePipeline "The order
// after submission").
export const submitLedger8CallTx = async (
  providers: Ledger8CallEntryProviders,
  options: Ledger8CallEntryOptions
): Promise<AnyLedger8FinalizedCallTxData> => {
  const { txId, circuitId, callTxData, head } = await submitBuiltLedger8Call(providers, options);
  // The ONE path to the next private state, the same one the current era
  // publishes and this path's own asynchronous surface documents.
  const nextPrivateState = callTxData.private.nextPrivateState;
  const txData = await providers.publicDataProvider.watchForTxData(txId);
  // Attribute the record BEFORE reading anything off it -- see the helper.
  assertLedger8RecordEra(txData, head, circuitId, 'watchForTxData');
  assertLedger8TxSucceeded(txData, circuitId, options.contractAddress, nextPrivateState);

  if (options.privateStateId !== undefined && providers.privateStateProvider !== undefined) {
    await providers.privateStateProvider.forContract(options.contractAddress).set(options.privateStateId, nextPrivateState);
  }

  // The same execution data the async entry point published, with the record merged on.
  return {
    era: 'v8',
    circuitId,
    public: { ...txData, ...callTxData.public },
    private: callTxData.private,
    calls: callTxData.calls
  };
};

/** The options a ledger 8 deploy entry point received, in the shape this layer reads them. */
export interface Ledger8DeployEntryOptions {
  readonly compiledContract: Ledger8Contract;
  readonly args?: readonly unknown[];
  readonly privateStateId?: PrivateStateId;
  readonly initialPrivateState?: unknown;
  readonly signingKey?: SigningKey;
}

// `privateStateProvider` is required here: the deploy and attach paths write through it unguarded.
export interface Ledger8DeployEntryProviders extends Ledger8EntryProviders {
  readonly privateStateProvider: Ledger8DeployPrivateStateSurface;
}

/**
 * Reshapes the options a ledger 8 deploy entry point received into the uniform shape this
 * layer reads. `args`, `privateStateId` and `initialPrivateState` are CONDITIONAL members on the
 * caller's types, so each is read with an `in` check rather than accessed.
 *
 * @param options The options a ledger 8 deploy entry point received.
 * @returns The same deployment in the shape this layer reads.
 */
export const toLedger8DeployEntryOptions = (
  options: AnyLedger8DeployContractOptions | AnyLedger8UnprovenDeployTxOptions
): Ledger8DeployEntryOptions => ({
  compiledContract: options.compiledContract,
  args: 'args' in options ? options.args : [],
  ...('privateStateId' in options ? { privateStateId: options.privateStateId } : {}),
  ...('initialPrivateState' in options ? { initialPrivateState: options.initialPrivateState } : {}),
  signingKey: options.signingKey
});

// Verifier keys for EVERY declared entry point, off the artifact, only behind the callers' gates.
const composeLedger8Deploy = async (
  era: LedgerEraFacade,
  engine: Ledger8ExecutionEngine<Ledger8StateValue>,
  zkConfigProvider: Pick<ZKConfigProvider<string>, 'getVerifierKeys'>,
  coinPublicKey: string,
  walletEncryptionPublicKey: EncPublicKey,
  config: MidnightConfig,
  options: Ledger8DeployEntryOptions,
  signingKey: Ledger8SigningKey | undefined
): Promise<Ledger8DeployPipelineResult> =>
  runLedger8DeployPipeline({
    era,
    engine,
    contract: options.compiledContract,
    args: options.args ?? [],
    privateState: options.initialPrivateState,
    coinPublicKey,
    verifierKeys: new Map(
      await zkConfigProvider.getVerifierKeys(Object.keys(options.compiledContract.provableCircuits))
    ),
    signingKey,
    networkId: config.networkId,
    ttl: intentTtl(config),
    // Built the same way the call path builds it, so a coin a constructor mints
    // is encrypted to the same key a coin a circuit mints would be.
    encryptionPublicKey: createEncryptionPublicKeyResolver(config.networkId, coinPublicKey, walletEncryptionPublicKey)
  });

/** A ledger 8 deploy built and not submitted, with the head era it was built on. */
export interface Ledger8BuiltDeploy {
  readonly deploy: Ledger8DeployPipelineResult;
  // The head era at the deploy's start, so the finalizing step never re-reads it (ADR 0007).
  readonly head: LedgerEra;
}

// Pre-fork only: the post-fork case is refused before any key is fetched (see KeepStatePipeline
// "The ledger 8 deploy"). Stores nothing.
// Throws: `Ledger8SigningKeyError` `'unusable'` (before the head read); `EraMismatchError`
// `'ledger8-deploy-on-ledger9-network'`; `ComposeFailedError` `'deploy-verifier-key'`;
// `Ledger8CallUnsupportedError` `'unmappable-recipient'` if the constructor pays a third party.
export const buildLedger8DeployTx = async (
  providers: Ledger8EntryProviders,
  options: Ledger8DeployEntryOptions
): Promise<Ledger8BuiltDeploy> => {
  const signingKey =
    options.signingKey === undefined ? undefined : requireLedger8SigningKey(options.signingKey, undefined);
  assertValidMidnightConfig(providers.config);
  // No contract address on this path: a deploy has none until the composition
  // mints one, so the selection breadcrumb leaves the field out.
  const { resolved, engine } = await acquireLedger8Runtime(providers, 'deploy', {
    logger: providers.loggerProvider
  });

  // Read ONCE. A resolver built against a different key than the one the
  // constructor executed under is exactly the mismatch that mis-encrypts a coin
  // the constructor minted.
  const coinPublicKey = parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId);

  const deploy = await composeLedger8Deploy(
    resolved.era,
    engine,
    providers.zkConfigProvider,
    coinPublicKey,
    providers.walletProvider.getEncryptionPublicKey(),
    providers.config,
    options,
    signingKey
  );
  return { deploy, head: resolved.head };
};

/**
 * Builds one ledger 8 deploy from what the caller holds, reading nothing from the network. The
 * transaction is always a ledger 8 one: no head is read, so a post-fork network is refused when the
 * transaction is submitted, before it is proved.
 *
 * @param zkConfigProvider The source of the verifier keys.
 * @param coinPublicKey The deploying wallet's coin public key, in hex or Bech32m.
 * @param options The deployment, in the shape this layer reads.
 * @param walletEncryptionPublicKey The deploying wallet's encryption key.
 * @param config Network and transaction settings.
 * @returns The composed deploy.
 * @throws Ledger8SigningKeyError with reason `'unusable'` if a supplied key is not one ledger 8
 * can sign with.
 * @throws Every composition error {@link buildLedger8DeployTx} raises.
 */
export const buildLedger8DeployTxFromVerifierKeys = async (
  zkConfigProvider: Pick<ZKConfigProvider<string>, 'getVerifierKeys'>,
  coinPublicKey: CoinPublicKey,
  options: Ledger8DeployEntryOptions,
  walletEncryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<Ledger8DeployPipelineResult> => {
  const signingKey =
    options.signingKey === undefined ? undefined : requireLedger8SigningKey(options.signingKey, undefined);
  assertValidMidnightConfig(config, 'config');
  const [era, engine] = await Promise.all([loadLedgerEra('v8'), loadLedger8Engine()]);
  return composeLedger8Deploy(
    era,
    engine,
    zkConfigProvider,
    parseCoinPublicKeyToHex(coinPublicKey, config.networkId),
    walletEncryptionPublicKey,
    config,
    options,
    signingKey
  );
};

/**
 * The public shape of a built ledger 8 deploy, with the signing key in the `{ tag, value }`
 * form both eras share.
 */
export const toLedger8UnsubmittedDeployTxData = (deploy: Ledger8DeployPipelineResult): AnyLedger8UnsubmittedDeployTxData => ({
  era: 'v8',
  public: {
    contractAddress: deploy.contractAddress,
    initialContractState: SerializedContractState.fromBytes('v8', deploy.initialContractStateBytes)
  },
  private: {
    signingKey: toStoredLedger8SigningKey(deploy.signingKey),
    initialPrivateState: deploy.nextPrivateState,
    initialZswapState: deploy.initialZswapState,
    unprovenTx: LedgerTransaction.fromBytes('v8', 'Unproven', deploy.unprovenTx.serialize())
  }
});

/**
 * Whether a failure from {@link submitLedger8Tx} leaves open that the transaction landed: only a
 * submission rejected while the head was moving, or one whose rejection could not be diagnosed.
 */
const mayHaveLanded = (error: unknown): boolean =>
  error instanceof ForkCrossedDuringOperationError || error instanceof SubmitRejectionUndiagnosedError;

// Build, submit, watch, attribute, refuse a failed status, and only then store (see KeepStatePipeline
// "The order after submission"). Callers have already read the artifact era and checked pairing.
export const deployLedger8Contract = async (
  providers: Ledger8DeployEntryProviders,
  options: Ledger8DeployEntryOptions
): Promise<AnyLedger8FinalizedDeployTxData> => {
  const { privateStateId } = options;
  const { deploy, head } = await buildLedger8DeployTx(providers, options);
  const signingKey = toStoredLedger8SigningKey(deploy.signingKey);
  try {
    await submitLedger8Tx(providers, deploy.unprovenTx, {
      // Only ever a pre-fork head here -- a ledger 8 deploy against a
      // network after the fork was refused while building.
      networkVersion: head,
      kind: 'deploy',
      // The deploy has no circuit of its own to name, so the constructor's own
      // vocabulary is used rather than inventing a circuit id.
      circuitId: 'initialState',
      // READ OFF the composition record: a deploy mints a fresh nonce, so this is
      // the one address a caller has to check before deploying again.
      contractAddress: deploy.contractAddress
    });
  } catch (error) {
    throw mayHaveLanded(error) ? new Ledger8UnconfirmedError('deploy', deploy.contractAddress, signingKey, error, deploy.nextPrivateState) : error;
  }

  // Past this point every refusal carries the signing key (see ErrorTaxonomy "After submission").
  let deployTxData: Ledger8FinalizedTxData;
  try {
    // Watched by ADDRESS; attributed before anything is read off it (pre-fork only, so ledger 8).
    deployTxData = requireLedger8Record(
      await providers.publicDataProvider.watchForDeployTxData(deploy.contractAddress),
      head,
      'initialState',
      'watchForDeployTxData'
    );
  } catch (error) {
    // One class carries the key over every failure here; the failure itself rides on `cause`.
    throw new Ledger8UnconfirmedError('deploy', deploy.contractAddress, signingKey, error, deploy.nextPrivateState);
  }
  assertLedger8DeploySucceeded(deployTxData, deploy.contractAddress, signingKey, deploy.nextPrivateState);

  // The signing key FIRST, and both writes wrapped so every refusal carries the key (see
  // KeepStatePipeline "The order after submission").
  try {
    await providers.privateStateProvider.setSigningKey(deploy.contractAddress, signingKey);
  } catch (error) {
    throw new Ledger8NotStoredError('deploy', deploy.contractAddress, signingKey, 'signing-key', error, deploy.nextPrivateState);
  }
  if (privateStateId !== undefined) {
    try {
      await providers.privateStateProvider.forContract(deploy.contractAddress).set(privateStateId, deploy.nextPrivateState);
    } catch (error) {
      throw new Ledger8NotStoredError('deploy', deploy.contractAddress, signingKey, 'private-state', error, deploy.nextPrivateState);
    }
  }

  return {
    era: 'v8',
    public: {
      ...deployTxData,
      contractAddress: deploy.contractAddress,
      initialContractState: SerializedContractState.fromBytes('v8', deploy.initialContractStateBytes)
    },
    private: {
      signingKey,
      initialPrivateState: deploy.nextPrivateState,
      initialZswapState: deploy.initialZswapState
    }
  };
};

/**
 * One maintenance update as a ledger 8 entry point receives it: the replacement key in the
 * public `SigningKey` shape both eras share, rather than the bare string the ledger 8 runtime takes.
 */
export type Ledger8MaintenanceEntryUpdate =
  | Exclude<Ledger8MaintenanceUpdate, { readonly kind: 'replace-authority' }>
  | { readonly kind: 'replace-authority'; readonly newSigningKey: SigningKey };

/** What a ledger 8 maintenance entry point received. */
export interface Ledger8MaintenanceEntryRequest {
  readonly contract: Ledger8Contract;
  readonly contractAddress: string;
  readonly update: Ledger8MaintenanceEntryUpdate;
}

/**
 * The providers a ledger 8 maintenance update needs: the transaction providers, plus the
 * signing-key half of the private-state provider, which it reads and, for a replacement, writes.
 */
export interface Ledger8MaintenanceEntryProviders extends Ledger8EntryProviders {
  readonly privateStateProvider: Pick<PrivateStateProvider, 'getSigningKey' | 'setSigningKey'>;
}

// Refuses where the attach path reports absent: maintenance can do nothing without the key.
const readLedger8MaintenanceSigningKey = async (
  privateStateProvider: Pick<PrivateStateProvider, 'getSigningKey'>,
  contractAddress: string,
  sink: BreadcrumbSink | undefined
): Promise<Ledger8SigningKey> => {
  let stored: SigningKey | null | undefined;
  try {
    stored = await privateStateProvider.getSigningKey(contractAddress);
  } catch (error) {
    throw new Ledger8SigningKeyError('unavailable', contractAddress, { cause: error });
  }
  const signingKey =
    stored === undefined || stored === null ? undefined : fromStoredLedger8SigningKey(stored, contractAddress, sink);
  if (signingKey === undefined) {
    throw new Ledger8SigningKeyError('unavailable', contractAddress);
  }
  return signingKey;
};

/**
 * The update in the shape the engine takes, with the replacement key checked and unwrapped.
 *
 * @throws InvalidArgumentError if the artifact declares no circuit of that name.
 * @throws Ledger8SigningKeyError with reason `'unusable'` if the replacement key is not one ledger 8 can sign with.
 */
const toLedger8MaintenanceUpdate = (
  contract: Ledger8Contract,
  contractAddress: string,
  update: Ledger8MaintenanceEntryUpdate
): Ledger8MaintenanceUpdate => {
  if (update.kind === 'replace-authority') {
    return { kind: update.kind, newSigningKey: requireLedger8SigningKey(update.newSigningKey, contractAddress) };
  }
  if (!Object.hasOwn(contract.provableCircuits, update.circuitId)) {
    throw new InvalidArgumentError(`Circuit '${update.circuitId}' is undefined`);
  }
  return update;
};

/**
 * Refuses a ledger 8 maintenance update the node recorded with a non-success status, with the
 * class that names the update.
 *
 * @throws TxFailedError if the recorded status is not `SucceedEntirely`.
 */
const assertLedger8MaintenanceSucceeded = (
  record: Ledger8FinalizedTxData,
  contractAddress: string,
  update: Ledger8MaintenanceEntryUpdate
): void => {
  if (record.status === SucceedEntirely) {
    return;
  }
  switch (update.kind) {
    case 'insert-verifier-key':
      throw new TxFailedError('insert-verifier-key', record, { contractAddress, circuitId: update.circuitId });
    case 'remove-verifier-key':
      throw new TxFailedError('remove-verifier-key', record, { contractAddress, circuitId: update.circuitId });
    case 'replace-authority':
      throw new TxFailedError('replace-authority', record, { contractAddress, signingKey: update.newSigningKey });
    default:
      return assertNever(update, 'assertLedger8MaintenanceSucceeded');
  }
};

// Pre-fork only, so the record is always a ledger 8 one; anything else is an era violation (see
// KeepStatePipeline "Contract maintenance on ledger 8").
export const submitLedger8MaintenanceTx = async (
  providers: Ledger8MaintenanceEntryProviders,
  request: Ledger8MaintenanceEntryRequest
): Promise<Ledger8FinalizedTxData> => {
  assertValidMidnightConfig(providers.config);
  const { contract, contractAddress } = request;
  assertIsContractAddress(contractAddress);
  const update = toLedger8MaintenanceUpdate(contract, contractAddress, request.update);
  const { networkId } = providers.config;
  const ttl = intentTtl(providers.config);

  const { resolved, engine, ledger8Era } = await acquireLedger8Runtime(providers, 'maintenance', {
    logger: providers.loggerProvider,
    contractAddress
  });
  const signingKey = await readLedger8MaintenanceSigningKey(
    providers.privateStateProvider,
    contractAddress,
    providers.loggerProvider
  );

  const unprovenTx = await runLedger8MaintenancePipeline({
    ledger8Era,
    era: resolved.era,
    head: resolved.head,
    engine,
    publicDataProvider: providers.publicDataProvider,
    logger: providers.loggerProvider,
    contract,
    contractAddress,
    // Normalized as on the call path: the ledger 8 runtime reads hex only.
    coinPublicKey: parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), networkId),
    signingKey,
    networkId,
    ttl,
    update
  });

  const circuitId = update.kind === 'replace-authority' ? NO_CIRCUIT : update.circuitId;
  const unconfirmed = (error: unknown): unknown =>
    request.update.kind === 'replace-authority'
      ? new Ledger8UnconfirmedError('replace-authority', contractAddress, request.update.newSigningKey, error)
      : error;

  let txId: string;
  try {
    txId = await submitLedger8Tx(providers, unprovenTx, {
      networkVersion: resolved.head,
      kind: 'maintenance',
      circuitId,
      contractAddress
    });
  } catch (error) {
    throw mayHaveLanded(error) ? unconfirmed(error) : error;
  }

  let record: Ledger8FinalizedTxData;
  try {
    record = requireLedger8Record(
      await providers.publicDataProvider.watchForTxData(txId),
      resolved.head,
      circuitId,
      'watchForTxData'
    );
  } catch (error) {
    throw unconfirmed(error);
  }
  assertLedger8MaintenanceSucceeded(record, contractAddress, request.update);

  if (request.update.kind === 'replace-authority') {
    const newSigningKey = request.update.newSigningKey;
    try {
      await providers.privateStateProvider.setSigningKey(contractAddress, newSigningKey);
    } catch (error) {
      throw new Ledger8NotStoredError('replace-authority', contractAddress, newSigningKey, 'signing-key', error);
    }
  }
  return record;
};
