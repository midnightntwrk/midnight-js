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

import {
  type LedgerEra,
  type LedgerEraFacade,
  loadLedgerEra,
  protocolVersionToLedger,
  rebuildLedger9ExecutableState,
  UnknownLedgerEraError
} from '@midnightntwrk/midnight-js-protocol';
import { InvalidArgumentError, InvariantViolationError } from '@midnightntwrk/midnight-js-protocol/errors';
import type { LedgerParameters, ZswapChainState } from '@midnightntwrk/midnight-js-protocol/v9';
import type { ContractState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { LedgerParameters as LedgerParameters10, ZswapChainState as ZswapChainState10 } from '@midnightntwrk/midnight-js-protocol/v10';
import type { ContractState as ContractState10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import {
  isNewerEra,
  LEDGER_ERAS,
  type StateKind
} from '@midnightntwrk/midnight-js-protocol/version';
import {
  type ContractStateRead,
  type FinalizedTxRead,
  InvalidSerializedStateError,
  type Ledger9FinalizedTxData,
  type Ledger10FinalizedTxData,
  LedgerTransaction,
  PROVIDER_ERROR_CODES,
  type PublicDataProvider,
  type PublicStatesRead,
  type ReadMethod,
  SerializedContractState,
  SerializedLedgerParameters,
  SerializedZswapChainState,
  type TransactionMethod,
  type TransactionStage,
  type ZKConfigProvider
} from '@midnightntwrk/midnight-js-types';
import {
  assertNever,
  deserializeLedger9CompactContractState,
  deserializeLedger9Parameters,
  deserializeLedger9ZswapChainState,
  deserializeLedger10CompactContractState,
  deserializeLedger10Parameters,
  deserializeLedger10ZswapChainState,
  hasErrorCode,
  UTILS_ERROR_CODES
} from '@midnightntwrk/midnight-js-utils';

import {
  EraInvariantViolationError,
  EraMismatchError,
  type EraMismatchReason,
  IndexerInconsistencyError,
  NetworkVersionReadFailedError,
  NetworkVersionStateMismatchError,
  PublicStatesEraMismatchError,
  type SubmittedOperationKind} from '../errors';
import type { Ledger8Contract } from '../ledger8-contract';
import { type BreadcrumbSink, emitEncoding, emitHeadResolution } from './breadcrumbs';

// A provider's answer must be a handle of this package, at the method's stage, in the era sent:
// the method types do not tie answer era to request era (see EraDispatch). Throws
// InvalidTransactionHandleError (`not-a-handle`, `wrong-stage`) or EraInvariantViolationError.
export function requireProviderResult<S extends TransactionStage>(
  result: unknown,
  expectedEra: LedgerEra,
  stage: S,
  method: TransactionMethod,
  circuitId?: string | readonly string[]
): LedgerTransaction<S> {
  const handle = LedgerTransaction.require(result, stage, method);
  if (handle.era !== expectedEra) {
    throw new EraInvariantViolationError(method, circuitId, expectedEra, handle.era);
  }
  return handle;
}

const CONTRACTS_PACKAGE = '@midnightntwrk/midnight-js-contracts';

const describeEraTag = (era: unknown): string =>
  (typeof era === 'object' && era !== null) || typeof era === 'function'
    ? typeof era
    : String(era);

/**
 * The raw era tag of a value a provider answered with, or `undefined` when it carries none.
 *
 * @param record The value a provider answered with.
 */
export const eraTagOf = (record: unknown): unknown =>
  typeof record === 'object' && record !== null ? Reflect.get(record, 'era') : undefined;

/**
 * Reads the era tag of a record for an error message, without being able to throw.
 *
 * @param record The value a provider answered with.
 * @returns The tag as text, the type of a tag that is an object, or
 *   `'undefined'` when `record` is not an object.
 */
export const readEraTag = (record: unknown): string => describeEraTag(eraTagOf(record));

type StateReadMethod = 'queryContractState' | 'queryDeployContractState' | 'queryZSwapAndContractState';

const isLedgerEra = (value: unknown): value is LedgerEra => LEDGER_ERAS.some((era) => era === value);

const ownSerialized = <T>(
  value: unknown,
  kind: StateKind,
  fromBytes: (era: LedgerEra, bytes: Uint8Array) => T
): T | undefined => {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const era: unknown = Reflect.get(value, 'era');
  if (!isLedgerEra(era)) {
    return undefined;
  }
  const serialize: unknown = Reflect.get(value, 'serialize');
  const bytes: unknown = typeof serialize === 'function' ? Reflect.apply(serialize, value, []) : undefined;
  if (!(bytes instanceof Uint8Array)) {
    throw new InvalidSerializedStateError(kind, era, 'not-bytes');
  }
  return fromBytes(era, bytes);
};

/**
 * The `SerializedContractState` of this copy of the types package for a state a provider or a caller
 * handed in, or `undefined` when the value names no era this build knows. A state made by a second
 * installed copy of the types package fails the class guard, so every state is rebuilt from its
 * bytes, which checks the tag again. The tag also tells the kinds apart, so a state of another kind
 * is refused by it.
 *
 * @throws InvalidSerializedStateError if the value does not serialize to bytes (`not-bytes`), or the
 * bytes are not a contract state written by the era the value names (`tag-mismatch`).
 */
export const ownContractState = (value: unknown): SerializedContractState | undefined =>
  ownSerialized(value, 'ContractState', SerializedContractState.fromBytes);

/** {@link ownContractState} for ledger parameters. */
export const ownLedgerParameters = (value: unknown): SerializedLedgerParameters | undefined =>
  ownSerialized(value, 'LedgerParameters', SerializedLedgerParameters.fromBytes);

/** {@link ownContractState} for a zswap chain state. */
export const ownZswapChainState = (value: unknown): SerializedZswapChainState | undefined =>
  ownSerialized(value, 'ZswapChainState', SerializedZswapChainState.fromBytes);

/**
 * The contract state of a read, rebuilt by this copy of the types package.
 *
 * @throws UnknownLedgerEraError if the record carries no state of a known era, such as a state
 *   in the shape of a pre-5.0.0 provider.
 * @throws InvalidSerializedStateError if the state's bytes are not a contract state of its era.
 */
export const requireContractStateRead = (read: ContractStateRead, servedBy: StateReadMethod): SerializedContractState => {
  const contractState: unknown = read?.contractState;
  const state = ownContractState(contractState);
  if (state === undefined) {
    throw new UnknownLedgerEraError(eraTagOf(contractState), servedBy);
  }
  return state;
};

/**
 * The contract state of a read, which a ledger 9 operation can run on only when the v9 ledger wrote
 * it.
 *
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` if the v8 ledger wrote the state.
 * @throws Everything {@link requireContractStateRead} raises.
 */
export const requireLedger9ContractStateRead = (
  read: ContractStateRead,
  contractAddress: string,
  operation: string,
  servedBy: StateReadMethod
): SerializedContractState<'v9'> => {
  const state = requireContractStateRead(read, servedBy);
  switch (state.era) {
    case 'v8':
      throw new EraMismatchError('ledger8-contract-state-unsupported', {
        detail: `Contract address: ${contractAddress}. Operation: ${operation}.`,
        contractAddress
      });
    case 'v9':
      return SerializedContractState.fromBytes('v9', state.serialize());
    case 'v10':
      throw new EraMismatchError('newer-contract-state-unsupported', {
        detail: `Contract address: ${contractAddress}. Operation: ${operation}. State era: 'v10'. Operation era: 'v9'.`,
        contractAddress
      });
    default:
      return assertNever(state.era, 'requireLedger9ContractStateRead');
  }
};

// The one era a ledger 9 call can neither execute against nor compose onto, narrowed out here so
// every later step reads a closed pair.
const requireLedger9ComposableEra = (
  state: SerializedContractState,
  contractAddress: string,
  operation: string
): Exclude<LedgerEra, 'v8'> => {
  switch (state.era) {
    case 'v9':
    case 'v10':
      return state.era;
    case 'v8':
      throw new EraMismatchError('ledger8-contract-state-unsupported', {
        detail: `Contract address: ${contractAddress}. Operation: ${operation}.`,
        contractAddress
      });
    default:
      return assertNever(state.era, 'requireLedger9ComposableEra');
  }
};

/**
 * The contract state of a read for an operation that serves a ledger 9 contract on ANY post-fork
 * head: v9 before the ledger 10 fork and v10 after it.
 *
 * A ledger 9 contract keeps being readable and callable across that fork (#1872), and the indexer
 * serves its state translated to whatever the head is on — so pinning this to `'v9'` makes every
 * ledger 9 contract unfindable the moment the head crosses. Ledger 8 is still refused: that state
 * belongs to the keep-state pipeline, which reads it through its own snapshot.
 *
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` if the v8 ledger wrote the state.
 * @throws Everything {@link requireContractStateRead} raises.
 */
export const requirePostForkContractStateRead = (
  read: ContractStateRead,
  contractAddress: string,
  operation: string,
  servedBy: StateReadMethod
): SerializedContractState<'v9' | 'v10'> => {
  const state = requireContractStateRead(read, servedBy);
  const era = requireLedger9ComposableEra(state, contractAddress, operation);

  return SerializedContractState.fromBytes(era, state.serialize());
};

/**
 * The contract state of a read, which a ledger 10 operation can run on only when the v10 ledger
 * wrote it.
 *
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` if the v8 ledger wrote
 * the state, or `'newer-contract-state-unsupported'` if the v9 ledger did — a v9 state is not one a
 * ledger 10 operation can run against, and the indexer serves it only before the head has crossed.
 * @throws Everything {@link requireContractStateRead} raises.
 */
export const requireLedger10ContractStateRead = (
  read: ContractStateRead,
  contractAddress: string,
  operation: string,
  servedBy: StateReadMethod
): SerializedContractState<'v10'> => {
  const state = requireContractStateRead(read, servedBy);
  switch (state.era) {
    case 'v8':
      throw new EraMismatchError('ledger8-contract-state-unsupported', {
        detail: `Contract address: ${contractAddress}. Operation: ${operation}.`,
        contractAddress
      });
    case 'v9':
      throw new EraMismatchError('older-contract-state-unsupported', {
        detail: `Contract address: ${contractAddress}. Operation: ${operation}. State era: 'v9'. Operation era: 'v10'.`,
        contractAddress
      });
    case 'v10':
      return SerializedContractState.fromBytes('v10', state.serialize());
    default:
      return assertNever(state.era, 'requireLedger10ContractStateRead');
  }
};

// Checked against the CONTRACT state's era rather than against `'v9'`: a ledger 9 call reads a
// ledger 10 head's states after the fork (#1872), and there all three are v10. The pairing is what
// matters -- companions from another block than the contract state are the real fault, and it is
// the one this guard was always catching.
const requireLedger9Companion = <T extends { readonly era: LedgerEra }>(
  read: PublicStatesRead,
  field: 'ledgerParameters' | 'zswapChainState',
  own: (value: unknown) => T | undefined,
  contractAddress: string,
  expected: LedgerEra
): T => {
  const served: unknown = read[field];
  if (served === undefined || served === null) {
    throw new PublicStatesEraMismatchError(contractAddress, field, expected, undefined);
  }
  const state = own(served);
  if (state === undefined) {
    throw new UnknownLedgerEraError(eraTagOf(served), 'queryZSwapAndContractState');
  }
  if (state.era !== expected) {
    throw new PublicStatesEraMismatchError(contractAddress, field, expected, state.era);
  }
  return state;
};

/**
 * The public states of a contract, decoded by the framework's own runtime to build a transaction.
 */
export interface Ledger9PublicStates {
  readonly contractState: ContractState;
  readonly ledgerParameters: LedgerParameters;
  readonly zswapChainState: ZswapChainState;
}

/** {@link Ledger9PublicStates} together with the private state of the contract. */
export interface Ledger9ContractStates<PS> extends Ledger9PublicStates {
  readonly privateState: PS;
}

/**
 * Decodes a contract state this package read on the caller's behalf, with the framework's own
 * runtime. Only for building a transaction: a dApp decodes the state with its own runtime.
 *
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` if the v8 ledger wrote the state.
 * @throws UnknownLedgerEraError if the record carries no state of a known era.
 */
export const decodeLedger9ContractState = (
  read: ContractStateRead,
  contractAddress: string,
  operation: string,
  servedBy: StateReadMethod
): ContractState => {
  const state = requireLedger9ContractStateRead(read, contractAddress, operation, servedBy);
  const caller = `${CONTRACTS_PACKAGE}:${operation}`;
  return state.deserialize({ v9: { deserialize: (bytes) => deserializeLedger9CompactContractState(bytes, { caller }) } });
};

/**
 * The ledger 10 twin of {@link decodeLedger9ContractState}.
 *
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` if the v8 ledger
 * wrote the state, or `'older-contract-state-unsupported'` if the v9 ledger did.
 * @throws UnknownLedgerEraError if the record carries no state of a known era.
 */
export const decodeLedger10ContractState = (
  read: ContractStateRead,
  contractAddress: string,
  operation: string,
  servedBy: StateReadMethod
): ContractState10 => {
  const state = requireLedger10ContractStateRead(read, contractAddress, operation, servedBy);
  const caller = `${CONTRACTS_PACKAGE}:${operation}`;
  return state.deserialize({ v10: { deserialize: (bytes) => deserializeLedger10CompactContractState(bytes, { caller }) } });
};

/**
 * Where a ledger 9 call's transaction is COMPOSED, which is not always where it executed.
 *
 * A ledger 9 artifact keeps working after the 9 → 10 fork (#1872): it still executes in the ledger 9
 * Compact runtime, because a compiled contract binds its on-chain runtime at module scope, but the
 * transaction has to be composed by the ledger the head is on or that head cannot read it.
 *
 * @internal
 */
export interface Ledger9ComposeTarget {
  /**
   * The era the CHAIN wrote the states in, which is the era whose composer must build the call.
   *
   * Never `'v8'`: a ledger 9 artifact on a ledger 8 head is `artifact-newer-than-head`, refused by
   * `ERA_PAIRING` long before anything is composed.
   */
  readonly era: Exclude<LedgerEra, 'v8'>;
  /** That block's ledger parameters, as the chain served them, for that era's composer. */
  readonly ledgerParametersBytes: Uint8Array;
}

/** {@link Ledger9PublicStates} with where they came from, which the states themselves cannot say. */
export interface Ledger9StatesForCall {
  readonly states: Ledger9PublicStates;
  readonly composeTarget: Ledger9ComposeTarget;
  readonly blockHash?: string;
}

interface Ledger9ScopeOrigin {
  readonly contractAddress: string;
  readonly blockHash: string;
  readonly composeTarget: Ledger9ComposeTarget;
}

// The builder receives three separate handles. Only the running contract state is fresh on
// every snapshot, so use it to remember which two block values belong with it.
const scopeOrigins = new WeakMap<
  SerializedContractState,
  Ledger9ScopeOrigin & Pick<PublicStatesRead, 'ledgerParameters' | 'zswapChainState'>
>();

/** Serializes a scope's running state and keeps its block available to initial-state builders. */
export const ledger9ScopeSnapshot = (
  runningState: ContractState,
  read: PublicStatesRead,
  origin: Ledger9ScopeOrigin
): PublicStatesRead => {
  const snapshot = { ...read, contractState: SerializedContractState.fromBytes('v9', runningState.serialize()) };
  scopeOrigins.set(snapshot.contractState, {
    ...origin,
    ledgerParameters: snapshot.ledgerParameters,
    zswapChainState: snapshot.zswapChainState
  });
  return snapshot;
};

/**
 * A contract state the LEDGER 9 runtime can execute against, whichever era wrote it.
 *
 * A v9 state is decoded directly. A v10 state — what the indexer serves for every contract once the
 * head has crossed the second fork — is decoded by the head's own facade and rebuilt as ledger 9
 * bytes, because `contract-state[v8]` and `contract-state[v9]` are distinct tags and ledger 9
 * cannot read a ledger 10 envelope. Only this one of the three states a call needs is rebuilt; see
 * `packages/protocol/docs/cross-era-operation-registry.md`.
 */
const decodeLedger9ExecutableState = async (
  state: SerializedContractState,
  era: Exclude<LedgerEra, 'v8'>,
  operation: string
): Promise<ContractState> => {
  const caller = `${CONTRACTS_PACKAGE}:${operation}`;
  switch (era) {
    case 'v9':
      return state.deserialize({
        v9: { deserialize: (bytes) => deserializeLedger9CompactContractState(bytes, { caller }) }
      });
    case 'v10': {
      const head = await loadLedgerEra('v10');
      const rebuilt = await rebuildLedger9ExecutableState(head.decodeContractState(state.serialize()));
      return deserializeLedger9CompactContractState(rebuilt, { caller });
    }
    default:
      return assertNever(era, 'decodeLedger9ExecutableState');
  }
};

const decodeLedger9States = async (
  contractState: SerializedContractState,
  era: Exclude<LedgerEra, 'v8'>,
  ledgerParameters: SerializedLedgerParameters,
  zswapChainState: SerializedZswapChainState,
  operation: string,
  scope?: Ledger9ScopeOrigin
): Promise<Ledger9StatesForCall> => {
  const caller = `${CONTRACTS_PACKAGE}:${operation}`;
  const parametersBytes = ledgerParameters.serialize();
  return {
    states: {
      contractState: await decodeLedger9ExecutableState(contractState, era, operation),
      // Neither companion is rebuilt: ledger 9 and ledger 10 SHARE the `ledger-parameters` and
      // `zswap-ledger-state` tags (`_LedgerParametersTagsAreSharedByV9AndV10`,
      // `_ZswapChainStateTagsAreSharedByEveryEra`), so the ledger 9 reader reads the head's bytes
      // as they are. Read through the raw bytes rather than `deserialize({ v9: ... })`, which keys
      // on the era the state NAMES and would refuse a v10-dated one.
      ledgerParameters: deserializeLedger9Parameters(parametersBytes, { caller }),
      zswapChainState: deserializeLedger9ZswapChainState(zswapChainState.serialize(), { caller })
    },
    // The running state is always v9. Its scope already dated the original block's contract state.
    composeTarget: scope?.composeTarget ?? { era, ledgerParametersBytes: parametersBytes },
    blockHash: scope?.blockHash
  };
};

/**
 * Decodes the public states this package read on the caller's behalf, with the framework's own
 * runtime. Only for building a transaction: a dApp decodes the states with its own runtime.
 *
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` if the v8 ledger wrote the contract state.
 * @throws UnknownLedgerEraError if a state names no era this build knows, such as a state in the
 *   shape of a pre-5.0.0 provider.
 * @throws InvalidSerializedStateError if a state does not serialize to bytes of its kind and era.
 * @throws PublicStatesEraMismatchError if the ledger parameters or the zswap chain state are missing
 *   or disagree with the contract state's era.
 */
export const decodeLedger9PublicStates = async (
  read: PublicStatesRead,
  contractAddress: string,
  operation: string
): Promise<Ledger9StatesForCall> => {
  const contractState = requireContractStateRead(read, 'queryZSwapAndContractState');
  // Narrowed FIRST: a ledger 8 contract state is its own refusal, with its own remediation, and
  // must not be reported as a companion that disagrees with it.
  const era = requireLedger9ComposableEra(contractState, contractAddress, operation);
  const ledgerParameters = requireLedger9Companion(read, 'ledgerParameters', ownLedgerParameters, contractAddress, era);
  const zswapChainState = requireLedger9Companion(read, 'zswapChainState', ownZswapChainState, contractAddress, era);
  return decodeLedger9States(contractState, era, ledgerParameters, zswapChainState, operation);
};

/** The states a caller hands to a ledger 9 call, as the options name them. */
export interface Ledger9InitialStates {
  readonly initialContractState: SerializedContractState;
  readonly initialZswapChainState: SerializedZswapChainState;
  readonly ledgerParameters: SerializedLedgerParameters;
}

/**
 * Refuses a value that names an era this build does not know, such as a serialized state made by a
 * newer installed copy of the types package.
 *
 * @throws UnknownLedgerEraError if the value carries an `era` that is not a ledger era.
 */
export const refuseUnknownEra = (value: unknown): void => {
  const era = eraTagOf(value);
  if (era !== undefined) {
    throw new UnknownLedgerEraError(era);
  }
};

/**
 * A state a caller passed in an option, rebuilt by this copy of the types package.
 *
 * @throws UnknownLedgerEraError if the value names an era this build does not know.
 * @throws InvalidArgumentError if the value is not a serialized state.
 * @throws InvalidSerializedStateError if its bytes are not of the expected kind and era.
 */
export const requireStateOption = <T extends { readonly era: LedgerEra }>(
  value: unknown,
  own: (value: unknown) => T | undefined,
  option: string,
  className: string
): T => {
  const state = own(value);
  if (state === undefined) {
    refuseUnknownEra(value);
    throw new InvalidArgumentError(
      `options.${option} is not a ${className}. Pass the field of a PublicDataProvider read as it is, ` +
        `or build one with ${className}.fromBytes(era, bytes).`
    );
  }
  return state;
};

const requireLedger10OptionEra = <T extends { readonly era: LedgerEra }>(
  state: T,
  option: keyof Ledger10InitialStates
): T => {
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 10 path refuses every other era
  if (state.era !== 'v10') {
    throw new InvalidArgumentError(
      `options.${option} was written by the ${state.era} ledger, but a ledger 10 call runs on v10 states. ` +
        `Read the states of one block after the fork and pass them together.`
    );
  }
  return state;
};

// Both companions must match the era of the original block.
const requireLedger9OptionEra = <T extends { readonly era: LedgerEra }>(
  state: T,
  option: keyof Ledger9InitialStates,
  expected: LedgerEra
): T => {
  if (state.era !== expected) {
    throw new InvalidArgumentError(
      `options.${option} was written by the ${state.era} ledger, but options.initialContractState was ` +
        `written by the ${expected} ledger. Read the states of ONE block and pass them together.`
    );
  }
  return state;
};

/**
 * Decodes the states a caller passed to a ledger 9 call, with the framework's own runtime. Every
 * state is rebuilt from its bytes first, so one made by a second installed copy of the types package
 * is accepted. The zswap chain state has the same tag in both eras, so its era is the one it names.
 *
 * @throws UnknownLedgerEraError if a state names an era this build does not know.
 * @throws InvalidArgumentError if a state is not a serialized state, the eras disagree on a chain
 *   read, or a running state is used with a different contract or different block values.
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` if the v8 ledger wrote
 *   the contract state.
 * @throws InvalidSerializedStateError if a state's bytes are not of its kind and era.
 * @throws SerializedStateDecodeFailedError, or the decoder's own coded error, if the bytes after the
 *   tag do not decode.
 */
export const decodeLedger9InitialStates = async (
  states: Ledger9InitialStates,
  contractAddress: string,
  operation: string
): Promise<Ledger9StatesForCall> => {
  const { initialContractState } = states;
  const contractState = requireStateOption(
    initialContractState,
    ownContractState,
    'initialContractState',
    'SerializedContractState'
  );
  // Narrowed FIRST, for the reason `decodeLedger9PublicStates` gives.
  const era = requireLedger9ComposableEra(contractState, contractAddress, operation);
  const { initialZswapChainState, ledgerParameters: parameters } = states;
  const scope = scopeOrigins.get(initialContractState);
  if (
    scope && (scope.contractAddress !== contractAddress ||
      scope.zswapChainState !== initialZswapChainState ||
      scope.ledgerParameters !== parameters)
  ) {
    throw new InvalidArgumentError(
      'Pass all three values from getCurrentStates() together for the contract that owns the scope.'
    );
  }
  const blockEra = scope?.composeTarget.era ?? era;
  const zswapChainState = requireLedger9OptionEra(
    requireStateOption(initialZswapChainState, ownZswapChainState, 'initialZswapChainState', 'SerializedZswapChainState'),
    'initialZswapChainState',
    blockEra
  );
  const ledgerParameters = requireLedger9OptionEra(
    requireStateOption(parameters, ownLedgerParameters, 'ledgerParameters', 'SerializedLedgerParameters'),
    'ledgerParameters',
    blockEra
  );
  return decodeLedger9States(contractState, era, ledgerParameters, zswapChainState, operation, scope);
};

const requireRecordHandle = <R extends FinalizedTxRead>(
  record: R,
  method: ReadMethod,
  circuitId: string | readonly string[] | undefined
): R => {
  const tx = LedgerTransaction.require(record.tx, 'Finalized', method);
  if (tx.era !== record.era) {
    throw new EraInvariantViolationError(method, circuitId, record.era, tx.era);
  }
  return record;
};

// Accepts either era: the ledger 8 path and the current-era attach (a contract deployed before the
// fork) legitimately get either record (see EraDispatch). Throws UnknownLedgerEraError for no known
// tag, InvalidTransactionHandleError or EraInvariantViolationError for a `tx` that does not match it.
export function requireTaggedRecord(
  record: FinalizedTxRead,
  method: ReadMethod,
  circuitId?: string | readonly string[]
): FinalizedTxRead {
  if (typeof record !== 'object' || record === null) {
    throw new UnknownLedgerEraError(eraTagOf(record), method);
  }
  switch (record.era) {
    case 'v8':
    case 'v9':
    case 'v10':
      return requireRecordHandle(record, method, circuitId);
    default: {
      const unhandled: never = record;
      throw new UnknownLedgerEraError(eraTagOf(unhandled), method);
    }
  }
}

/**
 * Narrows a finalized-transaction record from the read surface to its v9 variant.
 *
 * @see {@link EraDispatch} for why the v9-only flows reject here rather than
 *      widening their own public return types.
 *
 * @param record The record the read surface returned.
 * @param method The read-surface method that returned it.
 * @param circuitId The circuit, or circuits, this flow is running, for the error message.
 * @returns The v9 finalized-transaction record.
 * @throws EraInvariantViolationError if the record carries the v8 variant, or its
 *         `tx` is a v8 handle.
 * @throws UnknownLedgerEraError if `era` is missing or unrecognised.
 * @throws InvalidTransactionHandleError if `tx` is not a transaction handle.
 */
export function requireLedger9Record(
  record: FinalizedTxRead,
  method: ReadMethod,
  circuitId?: string | readonly string[]
): Ledger9FinalizedTxData {
  if (typeof record !== 'object' || record === null) {
    throw new UnknownLedgerEraError(eraTagOf(record), method);
  }
  switch (record.era) {
    case 'v9':
      return requireRecordHandle(record, method, circuitId);
    case 'v8':
      throw new EraInvariantViolationError(method, circuitId, 'v9', 'v8');
    case 'v10':
      throw new EraInvariantViolationError(method, circuitId, 'v9', 'v10');
    default: {
      const unhandled: never = record;
      throw new UnknownLedgerEraError(eraTagOf(unhandled), method);
    }
  }
}

/**
 * Narrows a finalized-transaction record from the read surface to its v10 variant.
 *
 * @see {@link EraDispatch} for why the v10-only flows reject here rather than
 *      widening their own public return types.
 *
 * @param record The record the read surface returned.
 * @param method The read-surface method that returned it.
 * @param circuitId The circuit, or circuits, this flow is running, for the error message.
 * @returns The v10 finalized-transaction record.
 * @throws EraInvariantViolationError if the record carries an older era's variant, or its
 *         `tx` is an older era's handle.
 * @throws UnknownLedgerEraError if `era` is missing or unrecognised.
 * @throws InvalidTransactionHandleError if `tx` is not a transaction handle.
 */
export function requireLedger10Record(
  record: FinalizedTxRead,
  method: ReadMethod,
  circuitId?: string | readonly string[]
): Ledger10FinalizedTxData {
  if (typeof record !== 'object' || record === null) {
    throw new UnknownLedgerEraError(eraTagOf(record), method);
  }
  switch (record.era) {
    case 'v10':
      return requireRecordHandle(record, method, circuitId);
    case 'v8':
      throw new EraInvariantViolationError(method, circuitId, 'v10', 'v8');
    case 'v9':
      throw new EraInvariantViolationError(method, circuitId, 'v10', 'v9');
    default: {
      const unhandled: never = record;
      throw new UnknownLedgerEraError(eraTagOf(unhandled), method);
    }
  }
}

// Resolved once per operation and never cached across operations (see EraDispatch). The facade is
// acquired once, so nothing downstream awaits an era.
export interface ResolvedOperationEra extends HeadEraReading {
  readonly era: LedgerEraFacade;
}

// One head reading and nothing acquired: a caller can refuse from the reading before paying for the
// lazy v8 runtime load (ADR 0004; ForkCrossedRemediation "Why a scope function of one era is
// refused on a head of the other"). The integer distinguishes node minor versions.
export interface HeadEraReading {
  readonly head: LedgerEra;
  readonly headProtocolVersion: number;
}

// A `Pick`, so a test and a reader see exactly which provider member is consulted.
export type HeadVersionSource = Pick<PublicDataProvider, 'queryLatestProtocolVersion'>;

// `ASYNC_FUNCTION` refuses; `PLAIN_FUNCTION` decides nothing, because a build can erase `async` but
// never add it (ADR 0012; EraDispatch "Why constructor.name may refuse and may not route").
const PLAIN_FUNCTION = 'Function';
const ASYNC_FUNCTION = 'AsyncFunction';

// A toolchain version becomes an era here, keyed by `major.minor` (ADR 0012). The gate below must
// be a CONSTRAINT: a bare conditional type is computed and discarded, so it never fails a build.
//
// The `0.22` line is deliberately absent: its package (`@midnight-ntwrk/compact-runtime`) is no
// longer installed, so an artifact declaring it could not execute even if this table placed it --
// it would fail at import rather than at this gate.
//
// Line `0.23` is declared by ledger 9 AND by ledger 10, so it no longer identifies an era on its
// own. It still maps to `v9` here because that is what it has always meant and what every ledger 9
// artifact and provider already relies on; ledger 10 is recognised only on the POSITIVE evidence of
// ONCHAIN_RUNTIME_VERSION_TO_ERA. Adding a ledger 10 era must not add a precondition to resolving a
// ledger 9 one.
const RUNTIME_VERSION_TO_ERA = Object.freeze({
  '0.16': 'v8',
  '0.23': 'v9'
} as const satisfies Readonly<Record<`${number}.${number}`, LedgerEra>>);

// The discriminator that still works once `runtime-version` stops discriminating. compactc 0.38
// declares `runtime-version 0.23.0` in BOTH ledger modes and differs only here: it tracks the
// on-chain runtime package the artifact imports one-to-one, and the ledger era follows that
// package (`4.0` <-> `compact-runtime-v1` <-> ledger 9, `5.0` <-> `compact-runtime-v2` <-> ledger 10).
// `zkir-version` also differs, but it is a proving-system version that can move for reasons
// unrelated to the ledger, so it is not read here.
const ONCHAIN_RUNTIME_VERSION_TO_ERA = Object.freeze({
  '4.0': 'v9',
  '5.0': 'v10'
} as const satisfies Readonly<Record<`${number}.${number}`, LedgerEra>>);

// Compile-time gate: every pipeline era must map from some declared version, in either table.
type MappedEra =
  | (typeof RUNTIME_VERSION_TO_ERA)[keyof typeof RUNTIME_VERSION_TO_ERA]
  | (typeof ONCHAIN_RUNTIME_VERSION_TO_ERA)[keyof typeof ONCHAIN_RUNTIME_VERSION_TO_ERA];
type Assert<T extends true> = T;
// The tuple wrapping keeps this a whole-union check rather than a distributive one, so a single
// mapped era could never satisfy it on behalf of the rest.
type _EveryEraHasARuntimeVersion = Assert<[LedgerEra] extends [MappedEra] ? true : false>;

const RUNTIME_VERSION = /^(\d+\.\d+)\.\d+/;
// The on-chain line is declared as `major.minor` already, with no patch component to trim.
const ONCHAIN_RUNTIME_VERSION = /^(\d+\.\d+)/;

// `Object.hasOwn`, not `in`: a discriminator that survives an object spread is an own property.
const hasOwnProperty = <K extends string>(value: object, key: K): value is object & Record<K, unknown> =>
  Object.hasOwn(value, key);

/** What the artifact's own shape can establish, which is never an era on its own. */
type ArtifactShape = 'ledger9-container' | 'ledger8-candidate';

// The eras each shape admits. The era itself always comes from the artifacts' declaration; the
// shape only refuses a declaration that contradicts it.
//
// The container shape admits BOTH post-fork eras, and that is not a loosening: compact-js wraps a
// contract into the same structure through `/v9/effect` and `/v10/effect` alike, because
// `CompiledContract` sits in its era-free surface. A v10 container is structurally identical to a
// v9 one by design, so the shape cannot separate them and must not pretend to.
const ERAS_OF_SHAPE = Object.freeze({
  'ledger9-container': Object.freeze(['v9', 'v10'] as const),
  'ledger8-candidate': Object.freeze(['v8'] as const)
} as const satisfies Record<ArtifactShape, readonly LedgerEra[]>);

export type ArtifactRuntimeVersionSource = Pick<ZKConfigProvider<string>, 'getArtifactRuntimeVersion'> &
  // Optional so a provider written against an earlier version of the interface still satisfies this
  // type. Declaring NO on-chain line falls back to `runtime-version`; declaring one this build
  // cannot place is refused -- see `OnchainRuntimeEvidence`.
  Partial<Pick<ZKConfigProvider<string>, 'getArtifactOnchainRuntimeVersion'>>;

/**
 * Places a declared `compact-runtime` version on the era timeline.
 *
 * @param runtimeVersion The version string the compiler recorded, verbatim.
 * @returns The pipeline era that toolchain builds for, or `undefined` if this framework knows no
 * such toolchain -- which the caller reports rather than resolving to a default.
 */
const eraOfRuntimeVersion = (runtimeVersion: string): LedgerEra | undefined => {
  const majorMinor = RUNTIME_VERSION.exec(runtimeVersion)?.[1];

  return majorMinor === undefined ? undefined : RUNTIME_VERSION_TO_ERA[majorMinor as keyof typeof RUNTIME_VERSION_TO_ERA];
};

// What the artifact's on-chain runtime line establishes. `'undeclared'` and `'unplaceable'` are
// kept apart because they call for opposite answers: a bundle that declares no line at all is
// every bundle built before compactc 0.38, and must resolve from `runtime-version` exactly as it
// did before ledger 10 existed; a bundle that declares a line this build knows no era for is a
// toolchain from the future, and defaulting it to the older era is the silent misroute §4.4 of the
// adoption analysis measured -- it fails deep inside WASM instead of here.
type OnchainRuntimeEvidence =
  | { readonly kind: 'undeclared' }
  | { readonly kind: 'era'; readonly era: LedgerEra }
  | { readonly kind: 'unplaceable'; readonly declared: string };

/**
 * What the artifact's on-chain runtime line says about its era.
 *
 * This is ADDITIONAL evidence, never a precondition: only a line this framework recognises moves
 * the answer, which is what lets a ledger 10 artifact be told apart from a ledger 9 one on the
 * shared `0.23` runtime line.
 *
 * @param source The artifact version source, normally `zkConfigProvider`.
 * @returns Whether the line is absent, names an era, or names a runtime this build places on none.
 */
const onchainRuntimeEvidence = async (source: ArtifactRuntimeVersionSource): Promise<OnchainRuntimeEvidence> => {
  const declared = await source.getArtifactOnchainRuntimeVersion?.();
  if (declared === undefined) {
    return { kind: 'undeclared' };
  }
  const majorMinor = ONCHAIN_RUNTIME_VERSION.exec(declared)?.[1];
  const era =
    majorMinor === undefined
      ? undefined
      : ONCHAIN_RUNTIME_VERSION_TO_ERA[majorMinor as keyof typeof ONCHAIN_RUNTIME_VERSION_TO_ERA];

  return era === undefined ? { kind: 'unplaceable', declared } : { kind: 'era', era };
};


// Structural, and never decides an era. Do not test the `CompiledContract` brand instead: the
// container's own combinators drop it (era-dispatch.test.ts pins that; see EraDispatch).
const artifactShapeOf = (compiledContract: unknown): ArtifactShape => {
  if (typeof compiledContract !== 'object' || compiledContract === null) {
    throw new EraMismatchError('unrecognised-contract-shape');
  }

  if (!hasOwnProperty(compiledContract, 'impureCircuits')) {
    // Requiring the own `tag` stops an arbitrary object, `{}` included, from passing as a ledger 9
    // container (see EraDispatch "What the shape is still read for").
    if (hasOwnProperty(compiledContract, 'tag') && typeof compiledContract.tag === 'string') {
      return 'ledger9-container';
    }
    throw new EraMismatchError('unrecognised-contract-shape');
  }

  // Through the prototype on purpose: `initialState` is a class method.
  const initialState: unknown = 'initialState' in compiledContract ? compiledContract.initialState : undefined;
  if (typeof initialState !== 'function') {
    throw new EraMismatchError('unrecognised-contract-shape');
  }

  switch (initialState.constructor.name) {
    case PLAIN_FUNCTION:
      return 'ledger8-candidate';
    case ASYNC_FUNCTION:
      throw new EraMismatchError('unwrapped-ledger9-contract');
    default:
      // A codegen shape neither era produces. Refused rather than routed anywhere by default.
      throw new EraMismatchError('unrecognised-contract-shape');
  }
};

// Shape only, for typing and option shapes, NEVER to choose a pipeline: `resolveArtifactEra` is the
// one era decision (ADR 0012).
export const hasLedger8ContractShape = <L extends Ledger8Contract>(compiledContract: object | L): compiledContract is L =>
  artifactShapeOf(compiledContract) === 'ledger8-candidate';

// The era comes from the artifacts' declared `runtime-version`; the shape only refuses a
// contradiction (ADR 0012, EraDispatch "Placing a declared runtime version"). Every refusal is an
// `EraMismatchError`: `'unrecognised-contract-shape'` or `'unwrapped-ledger9-contract'` before the
// provider is asked; `'artifact-era-undeclared'` or `'provider-cannot-declare-era'` (failure on
// `cause`); `'unknown-artifact-runtime-version'`; `'ledger8-artifacts-in-ledger9-container'`; and
// `'unwrapped-ledger9-contract'` for a ledger 8 candidate whose artifacts declare ledger 9.
export const resolveArtifactEra = async (
  compiledContract: unknown,
  source: ArtifactRuntimeVersionSource
): Promise<LedgerEra> => {
  const shape = artifactShapeOf(compiledContract);

  let runtimeVersion: string;
  try {
    runtimeVersion = await source.getArtifactRuntimeVersion();
  } catch (error) {
    // Only failures that are statements about the era become era refusals; any other propagates (ADR 0012).
    // Matched by error CODE, not `instanceof`, so a second installed copy of the package still matches (ADR 0017).
    if (hasErrorCode(error, UTILS_ERROR_CODES.ZK_ARTIFACT_CONTRACT_INFO_INVALID)) {
      throw new EraMismatchError('artifact-era-undeclared', { cause: error });
    }
    if (hasErrorCode(error, PROVIDER_ERROR_CODES.ARTIFACT_RUNTIME_VERSION_UNAVAILABLE)) {
      throw new EraMismatchError('provider-cannot-declare-era', { cause: error });
    }
    throw error;
  }

  // The runtime line answers first, as it always has. The on-chain line REPLACES that answer when
  // it names an era, and REFUSES when it names a runtime this build knows none for -- a bundle
  // that declares no line at all is what still behaves as it did before ledger 10 existed.
  const fromLine = eraOfRuntimeVersion(runtimeVersion);
  if (fromLine === undefined) {
    throw new EraMismatchError('unknown-artifact-runtime-version', {
      detail: `The artifacts declare compact-runtime ${runtimeVersion}.`
    });
  }
  const evidence = await onchainRuntimeEvidence(source);
  if (evidence.kind === 'unplaceable') {
    throw new EraMismatchError('unknown-artifact-runtime-version', {
      detail: `The artifacts declare on-chain runtime ${evidence.declared}.`
    });
  }
  const era = evidence.kind === 'era' ? evidence.era : fromLine;
  if (!ERAS_OF_SHAPE[shape].some((admitted) => admitted === era)) {
    // A container whose artifacts declare ledger 8 is served another contract's artifacts. A
    // ledger 8 SHAPE whose artifacts declare ledger 9 is a ledger 9 contract passed raw, with its
    // `async` erased by the caller's build: it reads as ledger 8 and is not.
    throw shape === 'ledger9-container'
      ? new EraMismatchError('ledger8-artifacts-in-ledger9-container', {
          detail: `The artifacts declare compact-runtime ${runtimeVersion}.`
        })
      : new EraMismatchError('unwrapped-ledger9-contract');
  }

  return era;
};

/**
 * The refusal of a low-level function given a contract of an era it does not serve.
 */
export const unsupportedContractEra = (functionName: string, era: LedgerEra): EraMismatchError =>
  new EraMismatchError('contract-era-unsupported', { detail: `Function: ${functionName}. Contract era: '${era}'.` });

/**
 * Reads the era the contract's artifacts declare and refuses any era but ledger 9.
 *
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a contract of another era,
 *         and the refusals of {@link resolveArtifactEra}.
 */
export const requireLedger9Contract = async (
  compiledContract: unknown,
  source: ArtifactRuntimeVersionSource,
  functionName: string
): Promise<void> => {
  const era = await resolveArtifactEra(compiledContract, source);
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 9 path refuses every other era
  if (era !== 'v9') {
    throw unsupportedContractEra(functionName, era);
  }
};

/**
 * Reads the era the contract's artifacts declare and refuses any era but ledger 10.
 *
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a contract of another era,
 *         and the refusals of {@link resolveArtifactEra}.
 */
export const requireLedger10Contract = async (
  compiledContract: unknown,
  source: ArtifactRuntimeVersionSource,
  functionName: string
): Promise<void> => {
  const era = await resolveArtifactEra(compiledContract, source);
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 10 path refuses every other era
  if (era !== 'v10') {
    throw unsupportedContractEra(functionName, era);
  }
};

/**
 * Reads the era the contract's artifacts declare and refuses any era but ledger 8.
 *
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a contract of another era,
 *         and the refusals of {@link resolveArtifactEra}.
 */
export const requireLedger8Contract = async (
  compiledContract: unknown,
  source: ArtifactRuntimeVersionSource,
  functionName: string
): Promise<void> => {
  const era = await resolveArtifactEra(compiledContract, source);
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 8 path refuses every other era
  if (era !== 'v8') {
    throw unsupportedContractEra(functionName, era);
  }
};

// Not a second decision: reads only the resolved `era`, and narrows the options without a cast.
const isLedger8Request = <L extends { readonly compiledContract: Ledger8Contract }>(
  _options: { readonly compiledContract: unknown } | L,
  era: LedgerEra
// eslint-disable-next-line no-restricted-syntax -- type predicate called only inside the exhaustive era switch of resolveEraRequest
): _options is L => era === 'v8';

/**
 * {@link isLedger8Request} for {@link resolveContractEraRequest}, which takes the contract as its
 * own argument rather than on an options object.
 *
 * @param _compiledContract The contract a router received. Read by the type system only.
 * @param era The era {@link resolveArtifactEra} resolved for that contract.
 * @returns Whether this is a ledger 8 contract.
 */
const isLedger8Contract = <C extends object>(
  _compiledContract: C | Ledger8Contract,
  era: LedgerEra
// eslint-disable-next-line no-restricted-syntax -- type predicate called only inside the exhaustive era switch of resolveContractEraRequest
): _compiledContract is Ledger8Contract => era === 'v8';

/**
 * A router's options, tagged with the era their contract's artifacts declare.
 *
 * `L10` defaults to `L9` because the two are the same shape: a ledger 9 and a ledger 10 contract
 * both arrive as a `CompiledContract` container, and only the declaration separates them (see
 * ERAS_OF_SHAPE). Ledger 8 is the one era whose options really differ, because it takes the raw
 * contract instance.
 */
export type EraRequest<L8, L9, L10 = L9> =
  | { readonly era: 'v8'; readonly options: L8 }
  | { readonly era: 'v9'; readonly options: L9 }
  | { readonly era: 'v10'; readonly options: L10 };

// Compile-time gate: a new ledger era must get a variant here, and through it a case in every router.
type _EveryEraHasARequest = Assert<[LedgerEra] extends [EraRequest<unknown, unknown>['era']] ? true : false>;

/**
 * Reads the era the contract's artifacts declare -- the one artifact read of a routed operation --
 * and tags the options with it.
 *
 * @param options The options a router received.
 * @param source The artifact runtime version source, normally `zkConfigProvider`.
 * @returns The options, tagged with their era.
 * @throws EraMismatchError for the reasons listed at {@link resolveArtifactEra}.
 */
export const resolveEraRequest = async <
  L8 extends { readonly compiledContract: Ledger8Contract },
  L9 extends { readonly compiledContract: unknown }
>(
  options: L8 | L9,
  source: ArtifactRuntimeVersionSource
): Promise<EraRequest<L8, L9>> => {
  const era = await resolveArtifactEra(options.compiledContract, source);
  switch (era) {
    case 'v8':
    case 'v9':
      return isLedger8Request<L8>(options, era) ? { era: 'v8', options } : { era: 'v9', options };
    case 'v10':
      // The predicate is false for every era but v8; it is called here for the NEGATIVE narrowing,
      // which is what rules `options` out of the ledger 8 shape without an assertion.
      return isLedger8Request<L8>(options, era) ? { era: 'v8', options } : { era: 'v10', options };
    default:
      return assertNever(era, 'resolveEraRequest');
  }
};

/** A governance router's contract, tagged with the era its artifacts declare. */
export type ContractEraRequest<C> =
  | { readonly era: 'v8'; readonly compiledContract: Ledger8Contract }
  | { readonly era: 'v9'; readonly compiledContract: C }
  | { readonly era: 'v10'; readonly compiledContract: C };

// Compile-time gate: a new ledger era must get a variant here, and through it a case in every governance router.
type _EveryEraHasAContractRequest = Assert<
  [LedgerEra] extends [ContractEraRequest<unknown>['era']] ? true : false
>;

/**
 * {@link resolveEraRequest} for a router that takes the contract as its own argument rather than on
 * an options object: the governance functions.
 *
 * @param compiledContract The contract a router received.
 * @param source The artifact runtime version source, normally `zkConfigProvider`.
 * @returns The contract, tagged with its era.
 * @throws EraMismatchError for the reasons listed at {@link resolveArtifactEra}.
 */
export const resolveContractEraRequest = async <C extends object>(
  compiledContract: C | Ledger8Contract,
  source: ArtifactRuntimeVersionSource
): Promise<ContractEraRequest<C>> => {
  const era = await resolveArtifactEra(compiledContract, source);
  switch (era) {
    case 'v8':
    case 'v9':
      return isLedger8Contract(compiledContract, era) ? { era: 'v8', compiledContract } : { era: 'v9', compiledContract };
    case 'v10':
      // As in `resolveEraRequest`: called for the NEGATIVE narrowing, which rules the contract out
      // of the ledger 8 shape without an assertion.
      return isLedger8Contract(compiledContract, era)
        ? { era: 'v8', compiledContract }
        : { era: 'v10', compiledContract };
    default:
      return assertNever(era, 'resolveContractEraRequest');
  }
};

// The ONE head read (EraDispatch "Reading the network's era"), acquiring nothing, so a caller can
// refuse from the reading alone (ForkCrossedRemediation "Why a scope function of one era is refused
// on a head of the other"). A provider rejection propagates unchanged.
export const readHeadEra = async (pdp: HeadVersionSource): Promise<HeadEraReading> => {
  const headProtocolVersion = await pdp.queryLatestProtocolVersion();

  return { headProtocolVersion, head: protocolVersionToLedger(headProtocolVersion, 'construct') };
};

// The single acquisition site: the one place a lazy era load happens. Throws
// Ledger8RuntimeMissingError if the ledger 8 runtime cannot be acquired.
export const acquireHeadEra = async (reading: HeadEraReading): Promise<ResolvedOperationEra> => ({
  ...reading,
  era: await loadLedgerEra(reading.head)
});

// EXACTLY ONE head read per operation, never cached: two reads can disagree in the fork window
// (ADR 0007, EraDispatch).
export const resolveOperationEra = async (
  pdp: HeadVersionSource,
  logger?: BreadcrumbSink
): Promise<ResolvedOperationEra> => {
  const reading = await readHeadEra(pdp);
  // Before acquiring, so a failed lazy load still leaves the reading in the log.
  emitHeadResolution(logger, reading, 'operation-start');

  return acquireHeadEra(reading);
};

// A closed set, not a boolean: `'call-only'` is the one asymmetric cell of the fork window.
export type EraPairing =
  /** Both kinds run. */
  | 'run'
  /** Calls run -- as keep-state, when the head has moved past the artifact -- and deploys do not. */
  | 'call-only'
  /** Neither kind runs: the artifact is from an era the network head has not reached. */
  | 'artifact-newer-than-head';

/** One artifact era's ruling against every era the network head can be on. */
export type EraRulings = Readonly<Record<LedgerEra, EraPairing>>;

// Rows: artifact era; columns: head era. Every pair must be ruled (see EraDispatch).
export type EraPairingTable = Readonly<Record<LedgerEra, EraRulings>>;

// Null prototype and frozen (SharedTableDiscipline). The one cast lives here, out of the literals.
const withNullPrototype = <T extends object>(source: T): Readonly<T> =>
  Object.freeze(Object.assign(Object.create(null) as T, source));

// These constructors exist for their PARAMETER types: they are the build gate on the literals. Do
// not "simplify" them away (see EraDispatch "Where the build-time gate actually is").
const rulings = (byHead: EraRulings): EraRulings => withNullPrototype(byHead);
const pairingTable = (byPipeline: EraPairingTable): EraPairingTable => withNullPrototype(byPipeline);

// Exported only so a test can assert the construction; nothing outside reads it to dispatch.
//
// The shape is the same rule in every cell, not a list of special cases: an artifact runs fully on
// its own era, runs calls only (as keep-state) on any LATER head, and runs nothing on an EARLIER
// one. `v8`/`v10` is the first cell where an artifact is two forks behind its head; it is still
// `'call-only'` because the ledger 8 pipeline binds its keep-state call onto whichever era the head
// is on (`reexpressOperationsForLedger10`, then `composeLedger10CallTx`), not onto ledger 9.
export const ERA_PAIRING: EraPairingTable = pairingTable({
  v8: rulings({ v8: 'run', v9: 'call-only', v10: 'call-only' }),
  v9: rulings({ v8: 'artifact-newer-than-head', v9: 'run', v10: 'call-only' }),
  v10: rulings({ v8: 'artifact-newer-than-head', v9: 'artifact-newer-than-head', v10: 'run' })
});

// One reason per refused pair, not one per verdict. With three eras a verdict no longer says which
// pair produced it, and `reason` is what a caller branches on (ADR 0017), so a ledger 9 deploy on a
// ledger 10 head must not report itself as a ledger 8 deploy on a ledger 9 head.
//
// `Partial` because only the refused cells of ERA_PAIRING have a reason; `refusalFor` turns a
// missing row into an InvariantViolationError rather than another pair's mistake.
type RefusedPair = `${LedgerEra}-on-${LedgerEra}`;

const DEPLOY_REFUSAL: Readonly<Partial<Record<RefusedPair, EraMismatchReason>>> = {
  'v8-on-v9': 'ledger8-deploy-on-ledger9-network',
  'v8-on-v10': 'ledger8-deploy-on-ledger10-network',
  'v9-on-v10': 'ledger9-deploy-on-ledger10-network'
};

const MAINTENANCE_REFUSAL: Readonly<Partial<Record<RefusedPair, EraMismatchReason>>> = {
  'v8-on-v9': 'ledger8-maintenance-on-ledger9-network',
  'v8-on-v10': 'ledger8-maintenance-on-ledger10-network',
  'v9-on-v10': 'ledger9-maintenance-on-ledger10-network'
};

const ARTIFACT_NEWER_REFUSAL: Readonly<Partial<Record<RefusedPair, EraMismatchReason>>> = {
  'v9-on-v8': 'ledger9-artifact-on-ledger8-network',
  'v10-on-v8': 'ledger10-artifact-on-ledger8-network',
  'v10-on-v9': 'ledger10-artifact-on-ledger9-network'
};

// Both eras ride on `detail` as well as in the reason: a consumer that only logs the message still
// learns which pair failed.
const refusalFor = (
  table: Readonly<Partial<Record<RefusedPair, EraMismatchReason>>>,
  pipeline: LedgerEra,
  head: LedgerEra
): EraMismatchError => {
  const reason = table[`${pipeline}-on-${head}`];
  if (reason === undefined) {
    throw new InvariantViolationError(
      `ERA_PAIRING refuses a '${pipeline}' artifact on a '${head}' head, but no reason names that pair.`
    );
  }
  return new EraMismatchError(reason, { detail: `Artifact era: '${pipeline}'. Network head era: '${head}'.` });
};

// Rules every cell of ERA_PAIRING (see EraDispatch "Pairing the two"). Throws EraMismatchError
// for a refused pair, UnknownLedgerEraError for a value with no cell.
export const assertEraCompatible = (
  pipeline: LedgerEra,
  head: LedgerEra,
  kind: SubmittedOperationKind
): void => {
  // A live boundary (`options.head` from JavaScript callers). The `typeof` checks stop a member
  // access coercing an object key into a real row; do not remove them (see EraDispatch).
  if (typeof pipeline !== 'string') {
    throw new UnknownLedgerEraError(pipeline);
  }
  const pipelineRulings = ERA_PAIRING[pipeline];
  if (pipelineRulings === undefined) {
    throw new UnknownLedgerEraError(pipeline);
  }

  if (typeof head !== 'string') {
    throw new UnknownLedgerEraError(head);
  }
  const verdict = pipelineRulings[head];
  if (verdict === undefined) {
    throw new UnknownLedgerEraError(head);
  }

  switch (verdict) {
    case 'run':
      return;
    case 'call-only':
      // Anything that is not a call is refused, so an unanticipated kind lands on the refusing side.
      if (kind === 'call') {
        return;
      }
      throw refusalFor(kind === 'maintenance' ? MAINTENANCE_REFUSAL : DEPLOY_REFUSAL, pipeline, head);
    case 'artifact-newer-than-head':
      throw refusalFor(ARTIFACT_NEWER_REFUSAL, pipeline, head);
    default: {
      const unhandled: never = verdict;
      throw new UnknownLedgerEraError(unhandled);
    }
  }
};

// The envelope decides which decoder reads the bytes; the head only bounds it. DO NOT REINTRODUCE
// AN EQUALITY CHECK between head and envelope: it refuses the whole keep-state path (ADR 0028).
// The tag-to-era mapping lives once, as `LEDGER_STATE_TAGS` in the protocol package.
export const resolveContractStateEra = async (
  head: LedgerEra,
  state: ContractStateRead,
  pdp: HeadVersionSource,
  logger?: BreadcrumbSink
): Promise<LedgerEra> => {
  const served: unknown = state?.contractState;
  const contractState = ownContractState(served);
  if (contractState === undefined) {
    throw new UnknownLedgerEraError(eraTagOf(served), 'queryContractState');
  }
  const stateEra = contractState.era;
  // Reported on the accepted path too: which era decoded a state is what an operator needs.
  emitEncoding(logger, stateEra);
  // Not newer than the head: ordinary. An older envelope is what keep-state operates on; whether the
  // caller's artifacts fit it is `assertSnapshotVerifierKey`'s question, not the envelope's.
  if (!isNewerEra(stateEra, head)) {
    return stateEra;
  }

  // Envelope newer than the head: a stale reading or an inconsistent read surface. A fresh read decides.
  let freshReading: HeadEraReading;
  try {
    // `readHeadEra`, not `latestNetworkLedgerVersion`: the breadcrumb needs the raw integer.
    freshReading = await readHeadEra(pdp);
  } catch (cause) {
    // Wrapped so the error says an era check was under way; the transport failure stays on `cause`.
    throw new NetworkVersionReadFailedError(
      `Could not read the network's ledger version again while checking it ('${head}') against the ` +
        `version tag of the contract state ('${stateEra}'). Whether those two disagree is still unresolved, so ` +
        `this operation is refused rather than run against a guess. Retry once the read surface is reachable.`,
      { cause }
    );
  }

  emitHeadResolution(logger, freshReading, 'disagreement-re-read');

  if (isNewerEra(stateEra, freshReading.head)) {
    throw new IndexerInconsistencyError(freshReading.head, stateEra);
  }
  throw new NetworkVersionStateMismatchError(head, stateEra);
};

const requireLedger10Companion = <T extends { readonly era: LedgerEra }>(
  read: PublicStatesRead,
  field: 'ledgerParameters' | 'zswapChainState',
  own: (value: unknown) => T | undefined,
  contractAddress: string
): T => {
  const served: unknown = read[field];
  if (served === undefined || served === null) {
    throw new PublicStatesEraMismatchError(contractAddress, field, 'v10', undefined);
  }
  const state = own(served);
  if (state === undefined) {
    throw new UnknownLedgerEraError(eraTagOf(served), 'queryZSwapAndContractState');
  }
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 10 path refuses every other era
  if (state.era !== 'v10') {
    throw new PublicStatesEraMismatchError(contractAddress, field, 'v10', state.era);
  }
  return state;
};

/**
 * The public states of a contract, decoded by the framework's own runtime to build a transaction.
 */
export interface Ledger10PublicStates {
  readonly contractState: ContractState10;
  readonly ledgerParameters: LedgerParameters10;
  readonly zswapChainState: ZswapChainState10;
}

/** {@link Ledger10PublicStates} together with the private state of the contract. */
export interface Ledger10ContractStates<PS> extends Ledger10PublicStates {
  readonly privateState: PS;
}

const decodeLedger10States = (
  contractState: SerializedContractState,
  ledgerParameters: SerializedLedgerParameters,
  zswapChainState: SerializedZswapChainState,
  operation: string
): Ledger10PublicStates => {
  const caller = `${CONTRACTS_PACKAGE}:${operation}`;
  return {
    contractState: contractState.deserialize({
      v10: { deserialize: (bytes) => deserializeLedger10CompactContractState(bytes, { caller }) }
    }),
    ledgerParameters: ledgerParameters.deserialize({
      v10: { deserialize: (bytes) => deserializeLedger10Parameters(bytes, { caller }) }
    }),
    zswapChainState: zswapChainState.deserialize({
      v10: { deserialize: (bytes) => deserializeLedger10ZswapChainState(bytes, { caller }) }
    })
  };
};

/**
 * Decodes the public states this package read on the caller's behalf, with the framework's own
 * runtime. Only for building a transaction: a dApp decodes the states with its own runtime.
 *
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` if the v8 ledger wrote the contract state.
 * @throws UnknownLedgerEraError if a state names no era this build knows, such as a state in the
 *   shape of a pre-5.0.0 provider.
 * @throws InvalidSerializedStateError if a state does not serialize to bytes of its kind and era.
 * @throws PublicStatesEraMismatchError if the ledger parameters or the zswap chain state are missing
 *   or were not written by the v10 ledger.
 */
export const decodeLedger10PublicStates = (
  read: PublicStatesRead,
  contractAddress: string,
  operation: string
): Ledger10PublicStates => {
  const contractState = requireLedger10ContractStateRead(read, contractAddress, operation, 'queryZSwapAndContractState');
  const ledgerParameters = requireLedger10Companion(read, 'ledgerParameters', ownLedgerParameters, contractAddress);
  const zswapChainState = requireLedger10Companion(read, 'zswapChainState', ownZswapChainState, contractAddress);
  return decodeLedger10States(contractState, ledgerParameters, zswapChainState, operation);
};

/** The states a caller hands to a ledger 10 call, as the options name them. */
export interface Ledger10InitialStates {
  readonly initialContractState: SerializedContractState;
  readonly initialZswapChainState: SerializedZswapChainState;
  readonly ledgerParameters: SerializedLedgerParameters;
}/**
 * Decodes the states a caller passed to a ledger 10 call, with the framework's own runtime. Every
 * state is rebuilt from its bytes first, so one made by a second installed copy of the types package
 * is accepted. The zswap chain state has the same tag in both eras, so its era is the one it names.
 *
 * @throws UnknownLedgerEraError if a state names an era this build does not know.
 * @throws InvalidArgumentError if a state is not a serialized state, or the ledger parameters or the
 *   zswap chain state were not written by the v10 ledger.
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` if the v8 ledger wrote
 *   the contract state.
 * @throws InvalidSerializedStateError if a state's bytes are not of its kind and era.
 * @throws SerializedStateDecodeFailedError, or the decoder's own coded error, if the bytes after the
 *   tag do not decode.
 */
export const decodeLedger10InitialStates = (
  states: Ledger10InitialStates,
  contractAddress: string,
  operation: string
): Ledger10PublicStates => {
  const contractState = requireStateOption(
    states.initialContractState,
    ownContractState,
    'initialContractState',
    'SerializedContractState'
  );
  switch (contractState.era) {
    case 'v8':
      throw new EraMismatchError('ledger8-contract-state-unsupported', {
        detail: `Contract address: ${contractAddress}. Operation: ${operation}.`,
        contractAddress
      });
    case 'v9':
      throw new EraMismatchError('older-contract-state-unsupported', {
        detail: `Contract address: ${contractAddress}. Operation: ${operation}. State era: 'v9'. Operation era: 'v10'.`,
        contractAddress
      });
    case 'v10':
      break;
    default:
      return assertNever(contractState.era, 'decodeLedger10InitialStates');
  }
  const zswapChainState = requireLedger10OptionEra(
    requireStateOption(states.initialZswapChainState, ownZswapChainState, 'initialZswapChainState', 'SerializedZswapChainState'),
    'initialZswapChainState'
  );
  const ledgerParameters = requireLedger10OptionEra(
    requireStateOption(states.ledgerParameters, ownLedgerParameters, 'ledgerParameters', 'SerializedLedgerParameters'),
    'ledgerParameters'
  );
  return decodeLedger10States(contractState, ledgerParameters, zswapChainState, operation);
};
