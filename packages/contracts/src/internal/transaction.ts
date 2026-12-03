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

import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import {
  type CoinPublicKey,
  type ContractAddress,
  type EncPublicKey,
  Transaction as Ledger9Transaction
} from '@midnightntwrk/midnight-js-protocol/v9';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { ChargedState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { LEDGER_ERAS, type LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import {
  type AnyProvableCircuitId,
  LedgerTransaction,
  type LoggerProvider,
  type PrivateStateId,
  type PublicStatesRead,
  SerializedContractState,
  SucceedEntirely
} from '@midnightntwrk/midnight-js-types';
import { assertNever } from '@midnightntwrk/midnight-js-utils';

import { type Ledger9CallResult } from '../call';
import { type Ledger9ContractProviders } from '../contract-providers';
import {
  EraMismatchError,
  ScopedTransactionIdentityMismatchError,
  TxFailedError
} from '../errors';
import { type Ledger9PayloadSubmitOptions, submitLedger9Payload } from '../submit-tx';
import type * as Transaction from '../transaction';
import { type Ledger9FinalizedCallTxData, type Ledger9UnsubmittedCallTxData } from '../tx-model';
import { type BreadcrumbSink, emitHeadResolution } from './breadcrumbs';
import {
  acquireHeadEra,
  type HeadEraReading,
  type HeadVersionSource,
  type Ledger9ContractStates,
  type Ledger9PublicStates,
  readHeadEra,
  type ResolvedOperationEra
} from './era';
import { mergeUnprovenTransactions } from './utils/merge-unproven';

/**
 * Where a call's next private state is stored once the call succeeds.
 *
 * @internal
 */
export interface PrivateStateTarget {
  readonly contractAddress: ContractAddress;
  readonly privateStateId: PrivateStateId;
}

/** @internal */
export interface CachedStateIdentity {
  readonly contractAddress: string;
  readonly privateStateId?: PrivateStateId;
}

/** @internal */
export interface CachedStatesWithIdentity<PS> {
  readonly identity: CachedStateIdentity;
  readonly states: Ledger9ContractStates<PS> | Ledger9PublicStates;
  /** The public states as read, as bytes. Its contract state is the one the scope started from. */
  readonly read: PublicStatesRead;
  /**
   * The hash of the block the states were read as of. A scoped transaction is a single chain
   * snapshot: the first read pins this block and every subsequent call in the scope reuses it, so
   * the cached `zswapChainState`/`ledgerParameters` and the block used for `parentBlockHash` and
   * cross-contract callee reads all refer to one coherent block.
   */
  readonly blockHash: string;
}

/** @internal The states pinned to a block within a scoped transaction. */
export interface PinnedContractStates<PS> {
  readonly states: Ledger9ContractStates<PS> | Ledger9PublicStates;
  readonly blockHash: string;
}

/** @internal */
export const TypeId: Transaction.TypeId = Symbol.for('@midnight-ntwrk/midnight-js#Transaction') as Transaction.TypeId;
/** @internal */
export const Submit = Symbol.for('@midnight-ntwrk/midnight-js#Transaction/Submit');
/** @internal */
export const MergeUnsubmittedCallTxData = Symbol.for('@midnight-ntwrk/midnight-js#Transaction/MergeUnsubmittedCallTxData');
/** @internal */
export const CacheStates = Symbol.for('@midnight-ntwrk/midnight-js#Transaction/CacheStates');
/** @internal */
export const GetCurrentStatesForIdentity = Symbol.for('@midnight-ntwrk/midnight-js#Transaction/GetCurrentStatesForIdentity');
/** @internal The ledger era a scope context composes for. */
export const ScopeEra = Symbol.for('@midnight-ntwrk/midnight-js#Transaction/ScopeEra');

/**
 * @internal The states a scope caches between its calls, decoded by the framework's own runtime.
 */
export interface ScopeStateCache<C extends Contract.Any> {
  readonly [CacheStates]: (
    states: Ledger9ContractStates<Contract.PrivateState<C>> | Ledger9PublicStates,
    read: PublicStatesRead,
    identity: CachedStateIdentity,
    blockHash: string
  ) => void;
  readonly [GetCurrentStatesForIdentity]: (identity: CachedStateIdentity) => PinnedContractStates<Contract.PrivateState<C>> | undefined;
}

const hasScopeStateCache = <C extends Contract.Any>(context: object): context is ScopeStateCache<C> =>
  typeof Reflect.get(context, CacheStates) === 'function' &&
  typeof Reflect.get(context, GetCurrentStatesForIdentity) === 'function';

/**
 * @internal The state cache of a transaction context, or `undefined` when there is no context.
 *
 * @throws InvalidArgumentError if the context was not made by a scoped transaction.
 */
export const scopeStateCacheOf = <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  context: Transaction.Ledger9TransactionContext<C, PCK> | undefined
): ScopeStateCache<C> | undefined => {
  if (context === undefined) {
    return undefined;
  }
  if (!hasScopeStateCache<C>(context)) {
    throw new InvalidArgumentError(
      'The transaction context was not made by withContractScopedTransaction, so it holds no scope states. ' +
        'Pass the context the scope handed to your function.'
    );
  }
  return context;
};

const mergeSubmitTxOptions = <PCK extends AnyProvableCircuitId>(
  current: Ledger9PayloadSubmitOptions<PCK> | undefined,
  next: Ledger9PayloadSubmitOptions<PCK>
): Ledger9PayloadSubmitOptions<PCK> => {
  if (!current) {
    return next;
  }
  const circuitIds = new Set([
      ...(Array.isArray(current.circuitId) ? current.circuitId! : [current.circuitId!]),
      ...(Array.isArray(next.circuitId) ? next.circuitId! : [next.circuitId!])
    ]);

  return {
    unprovenTx: LedgerTransaction.seal(
      'v9',
      'Unproven',
      mergeUnprovenTransactions(
        current.unprovenTx.deserialize({ v9: Ledger9Transaction }),
        next.unprovenTx.deserialize({ v9: Ledger9Transaction })
      )
    ),
    circuitId: Array.from(circuitIds)
  };
};

/**
 * Makes the ONE head read of a scope and breadcrumbs it, before any refusal.
 *
 * @internal
 */
export const readScopeHead = async (pdp: HeadVersionSource, logger?: BreadcrumbSink): Promise<HeadEraReading> => {
  const reading = await readHeadEra(pdp);
  emitHeadResolution(logger, reading, 'operation-start');
  return reading;
};

/**
 * The refusal of a scope function bound to one ledger era, run on a head of another.
 *
 * @internal
 */
export const scopeEraMismatch = (
  entryPoint: 'withLedger8ContractScopedTransaction' | 'withLedger9ContractScopedTransaction',
  head: LedgerEra
): EraMismatchError =>
  new EraMismatchError('scope-era-mismatch', { detail: `Function: ${entryPoint}. Network version: '${head}'.` });

/**
 * Resolves the ONE era reading a ledger 9 scope runs under, and refuses a head of another era.
 *
 * Read once, when the scope is created, and threaded down as a value. Nothing is
 * cached ACROSS scopes.
 *
 * KEEP THE REFUSAL HERE. It is the earliest point it can be made: before the
 * scope body runs, and before the head era's own runtime is acquired, so a
 * refused scope pays for no era load and its refusal cannot be replaced by one
 * failing.
 *
 * The reading is breadcrumbed BEFORE the refusal below, so a refused scope
 * still says in the log which head it was refused on.
 *
 * @internal
 * @param pdp The read surface, for the single head read.
 * @param logger The optional logger the network-version-read breadcrumb is written to.
 * @returns The era facts the scope runs under.
 * @throws EraMismatchError with reason `'scope-era-mismatch'` if the head is not on ledger 9.
 * @throws UnknownProtocolVersionError if the head integer is off the era timeline.
 * @see {@link ForkCrossedRemediation} for why both properties of this placement
 *      are load-bearing.
 */
export const resolveScopeEra = async (pdp: HeadVersionSource, logger?: BreadcrumbSink): Promise<ResolvedOperationEra> => {
  const reading = await readScopeHead(pdp, logger);
  // REFUSED FROM THE READING ALONE, before any era is acquired. Acquiring first would make every
  // refused scope pay to instantiate a ledger it is about to be refused on -- and would make the
  // refusal depend on that instantiation succeeding.
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 9 path refuses every other era
  if (reading.head !== 'v9') {
    throw scopeEraMismatch('withLedger9ContractScopedTransaction', reading.head);
  }

  return acquireHeadEra(reading);
};

/** @internal */
export class TransactionContextImpl<
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
> implements Transaction.Ledger9TransactionContext<C, PCK>, ScopeStateCache<C> {
  readonly [TypeId]: Transaction.TypeId = TypeId;
  readonly [ScopeEra] = 'v9';
  readonly providers: Ledger9ContractProviders<any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  readonly options?: Transaction.ScopedTransactionOptions;
  /**
   * The era facts this scope resolved when it was created, or `undefined` for a
   * context built without them.
   *
   * OPTIONAL, and the two cases are genuinely different rather than one being a
   * degraded form of the other. A scope created through
   * `withContractScopedTransaction` always carries a reading, resolved once by
   * {@link readScopeHead}. A context built for a SINGLE call outside any
   * scope carries none, because the current-era single-call path resolves no
   * era of its own and reading the head for it would add a network round trip
   * to every call in the framework to answer a question that path does not ask.
   */
  readonly resolvedEra?: ResolvedOperationEra;

  cachedStates: CachedStatesWithIdentity<Contract.PrivateState<C>> | undefined = undefined;
  /**
   * The call this scope will transact, with the circuit that made it.
   *
   * One field rather than a call and a circuit id side by side: the two must
   * be set together or the result names a circuit from a different call, and
   * holding them in one object is what makes the existing "no calls were
   * submitted" guard prove both. The circuit is kept here rather than read
   * back off `submitTxOptions`, whose own `circuitId` accumulates EVERY
   * circuit merged into the scope and becomes an array.
   */
  currentUnsubmittedCall:
    | { readonly callTxData: Ledger9UnsubmittedCallTxData<C, PCK>; readonly privateStateTarget?: PrivateStateTarget; readonly circuitId: PCK }
    | undefined;
  submitTxOptions: Ledger9PayloadSubmitOptions<PCK> | undefined = undefined;

  constructor(
    providers: Ledger9ContractProviders<C, PCK>,
    options?: Transaction.ScopedTransactionOptions,
    resolvedEra?: ResolvedOperationEra
  ) {
    this.providers = providers;
    this.options = options;
    this.resolvedEra = resolvedEra;
  }

  getAdditionalMappings(): ReadonlyMap<CoinPublicKey, EncPublicKey> | undefined {
    return this.options?.additionalCoinEncPublicKeyMappings;
  }

  /**
   * @deprecated This method bypasses identity validation and may return states from a different
   * contract or private state ID than expected. Use {@link GetCurrentStatesForIdentity} instead
   * for validated access to cached states within scoped transactions.
   */
  getCurrentStates(): PublicStatesRead | undefined {
    if (!this.cachedStates) {
      return undefined;
    }
    const { read, states } = this.cachedStates;
    return { ...read, contractState: SerializedContractState.fromBytes('v9', states.contractState.serialize()) };
  }

  [GetCurrentStatesForIdentity](
    identity: CachedStateIdentity
  ): PinnedContractStates<Contract.PrivateState<C>> | undefined {
    if (!this.cachedStates) {
      return undefined;
    }
    const cached = this.cachedStates.identity;
    if (cached.contractAddress !== identity.contractAddress || cached.privateStateId !== identity.privateStateId) {
      throw new ScopedTransactionIdentityMismatchError(
        { contractAddress: cached.contractAddress, privateStateId: cached.privateStateId },
        { contractAddress: identity.contractAddress, privateStateId: identity.privateStateId }
      );
    }
    return { states: this.cachedStates.states, blockHash: this.cachedStates.blockHash };
  }

  getLastUnsubmittedCallTxDataToTransact(): [Ledger9UnsubmittedCallTxData<C, PCK>, PrivateStateId?] | undefined {
    return this.currentUnsubmittedCall === undefined
      ? undefined
      : [this.currentUnsubmittedCall.callTxData, this.currentUnsubmittedCall.privateStateTarget?.privateStateId];
  }

  async [Submit](): Promise<Ledger9FinalizedCallTxData<C, PCK>> {
    const current = this.currentUnsubmittedCall;
    if (current === undefined) {
      throw new InvalidArgumentError('No calls were submitted.');
    }
    const { callTxData: unprovenCallTxData, privateStateTarget, circuitId } = current;
    const finalizedTxData = await submitLedger9Payload(this.providers, this.submitTxOptions!);
    if (finalizedTxData.status !== SucceedEntirely) {
      throw new TxFailedError('call', finalizedTxData, {
        circuitId: this.submitTxOptions!.circuitId ?? circuitId,
        privateState: unprovenCallTxData.private.nextPrivateState
      });
    }
    if (privateStateTarget) {
      await this.providers.privateStateProvider!
        .forContract(privateStateTarget.contractAddress)
        .set(privateStateTarget.privateStateId, unprovenCallTxData.private.nextPrivateState);
    }
    return {
      era: 'v9',
      circuitId,
      private: unprovenCallTxData.private,
      public: {
        ...unprovenCallTxData.public,
        ...finalizedTxData
      },
      calls: unprovenCallTxData.calls
    }
  }

  [CacheStates](
    states: Ledger9ContractStates<Contract.PrivateState<C>> | Ledger9PublicStates,
    read: PublicStatesRead,
    identity: CachedStateIdentity,
    blockHash: string
  ): void {
    this.cachedStates = { states, read, identity, blockHash };
  }

  [MergeUnsubmittedCallTxData](circuitId: PCK, callData: Ledger9UnsubmittedCallTxData<C, PCK>, privateStateTarget?: PrivateStateTarget): void {
    this.currentUnsubmittedCall = { callTxData: callData, privateStateTarget, circuitId };
    this.submitTxOptions = mergeSubmitTxOptions(
      this.submitTxOptions,
      {
        unprovenTx: callData.private.unprovenTx,
        circuitId
       }
    );

    // If there is no currently cached state, then return...
    if (!this.cachedStates) return;

    // ...otherwise apply the changes in `callData` to the cached state, preserving the identity.
    const privateState = callData.private.nextPrivateState;
    const contractState = this.cachedStates.states.contractState;
    const zswapChainState = this.cachedStates.states.zswapChainState; // Preserve the current Zswap chain state.
    const ledgerParameters = this.cachedStates.states.ledgerParameters; // Preserve the current ledger parameters.

    // compact-runtime minted the StateValue and decoded the ContractState, therefore ChargedState comes from
    // compact-runtime too: a WASM class rejects objects from another copy of onchain-runtime.
    contractState.data = new ChargedState(callData.public.nextContractState);

    // Preserve the pinned block: in-scope calls advance the contract state in memory but the scope
    // stays pinned to the block its states were first read at.
    this[CacheStates](
      { contractState, zswapChainState, ledgerParameters, privateState },
      this.cachedStates.read,
      this.cachedStates.identity,
      this.cachedStates.blockHash
    );
  }
}

/** @internal */
export const mergeUnsubmittedCallTxData = <
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
>(
  txCtx: Transaction.Ledger9TransactionContext<C, PCK>,
  circuitId: PCK,
  callData: Ledger9UnsubmittedCallTxData<C, PCK>,
  privateStateTarget?: PrivateStateTarget
): void => {
  txCtx[MergeUnsubmittedCallTxData](circuitId, callData, privateStateTarget);
};

/**
 * Whether `u` carries the scope brand `TypeId`, of either era.
 *
 * Type-parameterised so a caller can narrow to ITS OWN context type instead of
 * the widest one. Both parameters default to the widest, so supplying none
 * behaves exactly as before.
 *
 * @internal
 * @see {@link OverloadTyping} for why the internal call sites supply them.
 */
export const isTransactionContext = <
  C extends Contract.Any = Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>
>(
  u: unknown
): u is Transaction.Ledger9TransactionContext<C, PCK> => typeof u === "object" && u != null && TypeId in u;

/** @internal The entry points that take a transaction context, named in a refusal. */
export type ScopeEntryPoint =
  | 'submitCallTx'
  | 'createUnprovenCallTx'
  | 'createLedger8UnprovenCallTx'
  | 'createLedger9UnprovenCallTx'
  | 'withContractScopedTransaction'
  | 'withLedger8ContractScopedTransaction'
  | 'withLedger9ContractScopedTransaction'
  | 'callTx';

/**
 * The era a value's scope brand names: `undefined` when it carries no brand, `'unrecognised'`
 * when the brand names no era this version knows. Read through `Symbol.for` keys, so a context
 * made by another copy of this package reads the same.
 *
 * @internal
 */
export const readScopeEra = (u: unknown): LedgerEra | 'unrecognised' | undefined => {
  if (!isTransactionContext(u)) {
    return undefined;
  }
  const era: unknown = Reflect.get(u, ScopeEra);
  return LEDGER_ERAS.find((known) => known === era) ?? 'unrecognised';
};

/** @internal Whether `u` is a scope context of the ledger 9 era. */
export const isLedger9ScopeContext = <
  C extends Contract.Any = Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>
>(
  u: unknown
// eslint-disable-next-line no-restricted-syntax -- a predicate for one named era: every other era answers false
): u is Transaction.Ledger9TransactionContext<C, PCK> => readScopeEra(u) === 'v9';

/** @internal The refusal of a value passed where a transaction context goes that is not one. */
export const notATransactionContext = (entryPoint: ScopeEntryPoint, value: unknown): InvalidArgumentError =>
  new InvalidArgumentError(
    `${entryPoint} was passed a third argument that is not a transaction context (received ` +
      `${value === null ? 'null' : typeof value}). A transaction context comes ` +
      `from the callback withContractScopedTransaction runs; pass that value, or omit the argument to ` +
      `run this call as its own transaction.`
  );

/** @internal The refusal of a scope context whose brand names no era this version knows. */
export const unrecognisedScopeContext = (entryPoint: ScopeEntryPoint): InvalidArgumentError =>
  new InvalidArgumentError(
    `${entryPoint} was passed a transaction context that names no ledger era this version of midnight-js ` +
      'knows. Pass the context withContractScopedTransaction hands to its function.'
  );

/** @internal The refusal of a ledger 8 scope context made by another copy of this package. */
export const foreignLedger8ScopeContext = (entryPoint: ScopeEntryPoint): InvalidArgumentError =>
  new InvalidArgumentError(
    `${entryPoint} was passed a ledger 8 transaction context made by another copy of ` +
      '@midnightntwrk/midnight-js-contracts. Install one copy of the package.'
  );

/**
 * The ledger 9 scope a ledger 9 call was handed, or `undefined` when it was handed none.
 *
 * @internal
 * @throws EraMismatchError with reason `'ledger9-artifact-on-ledger8-network'` for a ledger 8 scope.
 * @throws InvalidArgumentError for a value that is not a scope context, or one of an unknown era.
 */
export const ledger9ScopeOf = <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  transactionContext: unknown,
  circuitId: string,
  entryPoint: ScopeEntryPoint
): Transaction.Ledger9TransactionContext<C, PCK> | undefined => {
  if (transactionContext === undefined) {
    return undefined;
  }
  if (isLedger9ScopeContext<C, PCK>(transactionContext)) {
    return transactionContext;
  }
  switch (readScopeEra(transactionContext)) {
    case 'v8':
      throw new EraMismatchError('ledger9-artifact-on-ledger8-network', { detail: `Circuit: '${circuitId}'.`, circuitId });
    case 'unrecognised':
      throw unrecognisedScopeContext(entryPoint);
    default:
      throw notATransactionContext(entryPoint, transactionContext);
  }
};

/**
 * Refuses a ledger 8 call that was handed something other than a ledger 8 scope of this copy of
 * midnight-js. No third argument passes.
 *
 * @internal
 * @param circuitId The circuit whose call was made.
 * @param transactionContext The value the caller passed. Typed as `unknown`: a JavaScript caller
 * can pass anything at all here.
 * @param entryPoint The public function the caller called, named in the refusal.
 * @throws EraMismatchError with reason `'ledger8-call-in-scope'` for a ledger 9 scope.
 * @throws InvalidArgumentError for anything else that was passed.
 * @see {@link ForkCrossedRemediation} for why a ledger 8 call cannot join a ledger 9 scope.
 */
export const assertScopeAdmitsLedger8Call = (
  circuitId: string,
  transactionContext: unknown,
  entryPoint: ScopeEntryPoint
): void => {
  switch (readScopeEra(transactionContext)) {
    case 'v9':
      throw new EraMismatchError('ledger8-call-in-scope', { detail: `Circuit: '${circuitId}'.`, circuitId });
    case 'v8':
      throw foreignLedger8ScopeContext(entryPoint);
    case 'unrecognised':
      throw unrecognisedScopeContext(entryPoint);
    default:
      if (transactionContext !== undefined) {
        throw notATransactionContext(entryPoint, transactionContext);
      }
  }
};

/**
 * Logs a failure of the root scope, naming the scope, and returns it unchanged for the caller to
 * rethrow. A nested scope logs nothing: its failure reaches the root, which logs it once.
 *
 * The error object itself is logged under `err`, so a pino logger records its stack and `cause`
 * chain, not only the one-line message.
 */
export const logScopeFailure = (
  providers: { readonly loggerProvider?: LoggerProvider } | undefined,
  outerTxCtx: unknown,
  txOptions: Transaction.ScopedTransactionOptions | undefined,
  phase: 'executing' | 'submitting',
  err: unknown
): unknown => {
  if (outerTxCtx === undefined) {
    const scopeName = txOptions?.scopeName ?? '<unnamed>';
    try {
      const logger = providers?.loggerProvider;
      if (logger?.error) {
        let description: string;
        try {
          description = String(err);
        } catch {
          description = '<unprintable error>';
        }
        logger.error.call(
          logger,
          { err, scopeName, phase },
          `Scoped transaction '${scopeName}' failed while ${phase}: ${description}`
        );
      }
    } catch {
      // SWALLOWS a fault of the configured logger only: the caller must get `err` unchanged.
    }
  }
  return err;
};

/**
 * The body every scope runs, with its inputs already separated: the outer
 * context if this is a nested call, the scope options, and the era reading if
 * this scope has one.
 *
 * Split out from {@link scoped} so the two entry points below differ in exactly
 * ONE thing -- whether an era was resolved for the scope -- rather than each
 * re-implementing the execute-then-submit-or-rebuild logic here.
 */
const runScope = async <
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
> (
  providers: Ledger9ContractProviders<C, PCK>,
  fn: (txCtx: Transaction.Ledger9TransactionContext<C, PCK>) => Promise<void>,
  outerTxCtx: Transaction.Ledger9TransactionContext<C, PCK> | undefined,
  txOptions: Transaction.ScopedTransactionOptions | undefined,
  scopeEra: ResolvedOperationEra | undefined
): Promise<any> => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const innerTxCtx = outerTxCtx ?? new TransactionContextImpl<C, PCK>(providers, txOptions, scopeEra);

  try {
    await fn(innerTxCtx);
  } catch (err: unknown) {
    throw logScopeFailure(providers, outerTxCtx, txOptions, 'executing', err);
  }
  try {
    // Only submit when there is no outer transaction context (i.e., no parent transaction context, meaning
    // that this is the root transaction context).
    if (!outerTxCtx) {
      return await innerTxCtx[Submit]();
    }

    // ...otherwise, return the `Ledger9CallResult` from the last submitted call within the scope of the transaction context.
    const [unprovenCallTxData] = innerTxCtx.getLastUnsubmittedCallTxDataToTransact() ?? [];
    if (!unprovenCallTxData) {
      //disable-next-line: no-throw-literal
      throw new InvalidArgumentError('No calls were submitted.');
    }
    // ANNOTATED, not asserted: this function answers both scope cases and so
    // returns `any`, which on its own would let a member fall off this rebuild
    // and reach a caller as `undefined` at a non-optional member.
    const nestedCallResult: Ledger9CallResult<C, PCK> = {
      era: 'v9',
      public: {
        nextContractState: unprovenCallTxData.public.nextContractState,
        nextContractStateEncoded: unprovenCallTxData.public.nextContractStateEncoded,
        partitionedTranscript: unprovenCallTxData.public.partitionedTranscript,
        publicTranscript: unprovenCallTxData.public.publicTranscript,
        logEvents: unprovenCallTxData.public.logEvents
      },
      private: {
        input: unprovenCallTxData.private.input,
        output: unprovenCallTxData.private.output,
        privateTranscriptOutputs: unprovenCallTxData.private.privateTranscriptOutputs,
        result: unprovenCallTxData.private.result,
        nextPrivateState: unprovenCallTxData.private.nextPrivateState,
        nextZswapLocalState: unprovenCallTxData.private.nextZswapLocalState
      },
      calls: unprovenCallTxData.calls
    };
    return nestedCallResult;
  } catch (err: unknown) {
    throw logScopeFailure(providers, outerTxCtx, txOptions, 'submitting', err);
  }
};

/**
 * Runs `fn` against a transaction context, WITHOUT resolving an era of its own.
 *
 * This is the single-call entry point, plus the nested form a call inside a
 * user scope takes. It resolves no era deliberately: the current-era
 * single-call path asks no era question, and reading the head here would add a
 * network round trip to every call in the framework. A call nested inside a
 * user scope inherits that scope's reading through `outerTxCtx`, so the scope
 * is still read once and only once.
 *
 * @internal
 */
export const scoped: {
  <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
    providers: Ledger9ContractProviders<C, PCK>,
    fn: (txCtx: Transaction.Ledger9TransactionContext<C, PCK>) => Promise<void>,
    options?: Transaction.ScopedTransactionOptions,
  ): Promise<Ledger9FinalizedCallTxData<C, PCK>>,
  <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
    providers: Ledger9ContractProviders<C, PCK>,
    fn: (txCtx: Transaction.Ledger9TransactionContext<C, PCK>) => Promise<void>,
    txCtx: Transaction.Ledger9TransactionContext<C, PCK>,
    options?: Transaction.ScopedTransactionOptions
  ): Promise<Ledger9CallResult<C, PCK>>
} = async <
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
> (
  providers: Ledger9ContractProviders<C, PCK>,
  fn: (txCtx: Transaction.Ledger9TransactionContext<C, PCK>) => Promise<void>,
  txCtxOrOptions?: Transaction.Ledger9TransactionContext<C, PCK> | Transaction.ScopedTransactionOptions,
  options?: Transaction.ScopedTransactionOptions
): Promise<any> => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const outerTxCtx = isLedger9ScopeContext<C, PCK>(txCtxOrOptions) ? txCtxOrOptions : undefined;
  const txOptions = isLedger9ScopeContext<C, PCK>(txCtxOrOptions)
    ? options
    : txCtxOrOptions as Transaction.ScopedTransactionOptions | undefined;

  return runScope<C, PCK>(providers, fn, outerTxCtx, txOptions, undefined);
};

/**
 * Runs `fn` as a USER ledger 9 scope: one head read up front, unless the caller
 * hands in a reading it already took, and a refusal if the head is not on ledger 9.
 *
 * The era read happens BEFORE the context exists, so a scope on a head of another
 * era is refused before any circuit runs -- see {@link resolveScopeEra}. Every call
 * merged into the scope afterwards inherits that one reading, which is what makes
 * the head read once per scope rather than once per call.
 *
 * @internal
 * @throws EraMismatchError with reason `'scope-era-mismatch'` for a ledger 8 scope passed as the
 * outer scope, or a head that is not on ledger 9.
 * @throws InvalidArgumentError for a scope context of an unknown era.
 */
export const scopedTransaction = async <
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
> (
  providers: Ledger9ContractProviders<C, PCK>,
  fn: (txCtx: Transaction.Ledger9TransactionContext<C, PCK>) => Promise<void>,
  txCtxOrOptions?: Transaction.Ledger9TransactionContext<C, PCK> | Transaction.ScopedTransactionOptions,
  ledger9Reading?: HeadEraReading & { readonly head: 'v9' }
): Promise<Ledger9FinalizedCallTxData<C, PCK>> => {
  // The third argument is DISCRIMINATED, not assumed to be options, and the
  // guard is not decorative: this parameter is declared as options on the
  // public entry point, so a JavaScript caller passing a transaction context
  // here -- which the entry point accepted before these era rules, by nesting
  // into it -- would otherwise have it read as an options bag. A fresh scope
  // would be created and the transaction the caller believed was nested would
  // be submitted on its own. That is the same "silently ran outside the scope
  // it was handed" failure `'ledger8-call-in-scope'` exists to stop, one case over.
  const outerEra = readScopeEra(txCtxOrOptions);
  switch (outerEra) {
    case 'v8':
      throw scopeEraMismatch('withLedger9ContractScopedTransaction', 'v8');
    case 'unrecognised':
      throw unrecognisedScopeContext('withLedger9ContractScopedTransaction');
    case 'v9':
    case undefined:
      break;
    default:
      return assertNever(outerEra, 'withLedger9ContractScopedTransaction');
  }
  const outerTxCtx = isLedger9ScopeContext<C, PCK>(txCtxOrOptions) ? txCtxOrOptions : undefined;
  if (outerTxCtx !== undefined) {
    // Nested: no head read of its own. The scope this joins already made one,
    // which is what keeps it at one read per scope, and the outer scope is the
    // one that submits -- so this returns that scope's `Ledger9CallResult`, exactly as
    // it did before.
    return runScope<C, PCK>(providers, fn, outerTxCtx, undefined, undefined);
  }

  const options = txCtxOrOptions as Transaction.ScopedTransactionOptions | undefined;
  // A reading the caller already took and admitted as ledger 9 is acquired, not read again.
  const scopeEra =
    ledger9Reading === undefined
      ? await resolveScopeEra(providers.publicDataProvider, providers.loggerProvider)
      : await acquireHeadEra(ledger9Reading);

  return runScope<C, PCK>(providers, fn, undefined, options, scopeEra);
};
