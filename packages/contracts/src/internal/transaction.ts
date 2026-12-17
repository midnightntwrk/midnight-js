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

import { InvalidArgumentError, InvariantViolationError } from '@midnightntwrk/midnight-js-protocol/errors';
import {
  type CoinPublicKey,
  type ContractAddress,
  type EncPublicKey,
  Transaction as Ledger9Transaction
} from '@midnightntwrk/midnight-js-protocol/v9';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { ChargedState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { Transaction as Ledger10Transaction } from '@midnightntwrk/midnight-js-protocol/v10';
import { LEDGER_ERAS, type LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import {
  type AnyProvableCircuitId,
  type Ledger9FinalizedTxData,
  type Ledger10FinalizedTxData,
  LedgerTransaction,
  type LoggerProvider,
  type PrivateStateId,
  type PublicStatesRead,
  SerializedContractState,
  SucceedEntirely,
  type UnprovenTx} from '@midnightntwrk/midnight-js-types';
import { assertNever } from '@midnightntwrk/midnight-js-utils';

import { type Ledger9CallResult } from '../call';
import { type Ledger9ContractProviders } from '../contract-providers';
import {
  EraMismatchError,
  ScopedTransactionIdentityMismatchError,
  TxFailedError
} from '../errors';
import { type Ledger9PayloadSubmitOptions, submitLedger9Payload, submitLedger10Payload } from '../submit-tx';
import type * as Transaction from '../transaction';
import { type Ledger9FinalizedCallTxData, type Ledger9UnsubmittedCallTxData } from '../tx-model';
import { type BreadcrumbSink, emitHeadResolution } from './breadcrumbs';
import {
  acquireHeadEra,
  type HeadEraReading,
  type HeadVersionSource,
  type Ledger9ComposeTarget,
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
  /** Cached WITH the states: a hit that lost it would compose the call for the wrong era. */
  readonly composeTarget: Ledger9ComposeTarget;
  /** The public states as read, as bytes. Its contract state is the one the scope started from. */
  readonly read: PublicStatesRead;
  // The block the first read pinned; every later call in the scope reuses it, so the whole scope is
  // one chain snapshot (see CrossContractOffers "Reading the call tree from one block").
  readonly blockHash: string;
}

/** @internal The states pinned to a block within a scoped transaction. */
export interface PinnedContractStates<PS> {
  readonly states: Ledger9ContractStates<PS> | Ledger9PublicStates;
  readonly composeTarget: Ledger9ComposeTarget;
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
    composeTarget: Ledger9ComposeTarget,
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

// Merged in the era the HEAD is on, which is the era both handles already carry: a ledger 9 scope
// on a ledger 10 head composes each of its calls as a v10 transaction (#1872), and v9's merger
// cannot read those. `mergeUnprovenTransactions` is structural, so only the decode and the re-seal
// are era-specific. Two handles of DIFFERENT eras are a bug in the scope, not a case to merge
// across: one scope reads one head.
const mergeUnprovenHandles = <PCK extends AnyProvableCircuitId>(
  left: UnprovenTx,
  right: UnprovenTx,
  circuitId: PCK[]
): Ledger9PayloadSubmitOptions<PCK> => {
  if (left.era !== right.era) {
    throw new InvariantViolationError(
      `A contract-scoped transaction merged a '${left.era}' call with a '${right.era}' one. Every call in ` +
        'one scope composes against the head the scope read once, so these cannot both be right.'
    );
  }
  switch (left.era) {
    case 'v9':
      return {
        unprovenTx: LedgerTransaction.seal(
          'v9',
          'Unproven',
          mergeUnprovenTransactions(
            left.deserialize({ v9: Ledger9Transaction }),
            right.deserialize({ v9: Ledger9Transaction })
          )
        ),
        circuitId
      };
    case 'v10':
      return {
        unprovenTx: LedgerTransaction.seal(
          'v10',
          'Unproven',
          mergeUnprovenTransactions(
            left.deserialize({ v10: Ledger10Transaction }),
            right.deserialize({ v10: Ledger10Transaction })
          )
        ),
        circuitId
      };
    case 'v8':
      // Unreachable for the reason `submitScopedPayload` gives.
      throw new InvariantViolationError(
        'A contract-scoped transaction merged a v8 transaction, which no scope composes.'
      );
    default:
      return assertNever(left.era, 'mergeUnprovenHandles');
  }
};

/**
 * Submits a scope's merged transaction through the submitter of the era it was composed in, and
 * waits for its record.
 *
 * @internal
 */
const submitScopedPayload = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9ContractProviders<C, PCK>,
  options: Ledger9PayloadSubmitOptions<PCK>
): Promise<Ledger9FinalizedTxData | Ledger10FinalizedTxData> => {
  const unprovenTx = options.unprovenTx;
  switch (unprovenTx.era) {
    case 'v9':
      return submitLedger9Payload(providers, { ...options, unprovenTx });
    case 'v10':
      return submitLedger10Payload(providers, { ...options, unprovenTx });
    case 'v8':
      // Unreachable: a ledger 8 call is refused at the door with `ledger8-call-in-scope`, so a v8
      // handle here means the scope accepted one. Reported as the internal fault it is.
      throw new InvariantViolationError(
        'A contract-scoped transaction holds a v8 transaction, which no scope composes.'
      );
    default:
      return assertNever(unprovenTx.era, 'submitScopedPayload');
  }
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

  return mergeUnprovenHandles(current.unprovenTx, next.unprovenTx, Array.from(circuitIds));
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

/** @internal The scope FUNCTIONS, a narrower set than `ScopeEntryPoint`: only these take a head. */
export type ScopeFunction =
  | 'withLedger8ContractScopedTransaction'
  | 'withLedger9ContractScopedTransaction'
  | 'withContractScopedTransaction';

/**
 * The refusal of a scope function bound to one ledger era, run on a head of another.
 *
 * @internal
 */
export const scopeEraMismatch = (entryPoint: ScopeFunction, head: LedgerEra): EraMismatchError =>
  new EraMismatchError('scope-era-mismatch', { detail: `Function: ${entryPoint}. Network version: '${head}'.` });

/**
 * The refusal of any scope on a ledger 10 head or context.
 *
 * @internal
 */
export const ledger10ScopesUnsupported = (entryPoint: ScopeFunction): EraMismatchError =>
  new EraMismatchError('ledger10-scopes-unsupported', { detail: `Function: ${entryPoint}.` });

/**
 * The refusal a scope function owes an era it cannot serve.
 *
 * Ledger 10 is told apart because the two remediations differ: for ledger 8 and ledger 9 ANOTHER
 * scope function serves the era and the caller is pointed at it, while no scope function serves
 * ledger 10 yet, so the same advice there would name the function that just refused.
 *
 * @internal
 */
export const scopeRefusal = (entryPoint: ScopeFunction, era: LedgerEra): EraMismatchError =>
  // eslint-disable-next-line no-restricted-syntax -- names the one era no scope serves; every other era is pointed at the scope function that does
  era === 'v10' ? ledger10ScopesUnsupported(entryPoint) : scopeEraMismatch(entryPoint, era);

// The scope's ONE head read. KEEP THE REFUSAL HERE: before the body runs and before any era load,
// and after the breadcrumb (ADR 0025; ForkCrossedRemediation "Why a scope function of one era is refused").
//
// A ledger 9 scope runs on a ledger 9 head AND on a ledger 10 one: its calls still execute on
// ledger 9 and are composed by the head, exactly as a single call is (#1872). Only a ledger 8 head
// is refused, and that refusal points at the ledger 8 scope function.
export const resolveScopeEra = async (pdp: HeadVersionSource, logger?: BreadcrumbSink): Promise<ResolvedOperationEra> => {
  const reading = await readScopeHead(pdp, logger);
  // Refused from the reading alone, before any era is acquired.
  switch (reading.head) {
    case 'v9':
    case 'v10':
      return acquireHeadEra(reading);
    case 'v8':
      throw scopeRefusal('withLedger9ContractScopedTransaction', reading.head);
    default:
      return assertNever(reading.head, 'resolveScopeEra');
  }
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
  // Absent for a single call outside any scope: that path reads no head, by a cost decision (see
  // EraDispatch "Pairing the two").
  readonly resolvedEra?: ResolvedOperationEra;

  cachedStates: CachedStatesWithIdentity<Contract.PrivateState<C>> | undefined = undefined;
  // Call and circuit in one field, so they are set together. Not read off `submitTxOptions`,
  // whose `circuitId` accumulates every merged circuit into an array.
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
    const { read, states, composeTarget } = this.cachedStates;
    // Dated by the COMPOSE target, not pinned to `'v9'`: the in-scope state is a ledger 9 object
    // whichever era wrote the block (#1872), so its own class cannot say which era this read is of.
    return {
      ...read,
      contractState: SerializedContractState.fromBytes(composeTarget.era, states.contractState.serialize())
    };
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
    return {
      states: this.cachedStates.states,
      composeTarget: this.cachedStates.composeTarget,
      blockHash: this.cachedStates.blockHash
    };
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
    // Routed by the merged handle's era, for the reason `mergeUnprovenHandles` gives: on a ledger
    // 10 head the scope's transaction IS a v10 one, and the ledger 9 submitter refuses it by design.
    const finalizedTxData = await submitScopedPayload(this.providers, this.submitTxOptions!);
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
    composeTarget: Ledger9ComposeTarget,
    read: PublicStatesRead,
    identity: CachedStateIdentity,
    blockHash: string
  ): void {
    this.cachedStates = { states, composeTarget, read, identity, blockHash };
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
      this.cachedStates.composeTarget,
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

// Type-parameterised so a caller narrows to its own context type (see OverloadTyping).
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

// Shared body, so the two entry points below differ only in whether an era was resolved.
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

// Single-call and nested entry point: resolves no era of its own (a cost decision, see EraDispatch).
// A nested call inherits the scope's one reading.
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

// A user ledger 9 scope: one head read up front, before the context exists (ADR 0025). Throws
// EraMismatchError `'scope-era-mismatch'` or InvalidArgumentError for an unknown-era context.
export const scopedTransaction = async <
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
> (
  providers: Ledger9ContractProviders<C, PCK>,
  fn: (txCtx: Transaction.Ledger9TransactionContext<C, PCK>) => Promise<void>,
  txCtxOrOptions?: Transaction.Ledger9TransactionContext<C, PCK> | Transaction.ScopedTransactionOptions,
  ledger9Reading?: HeadEraReading & { readonly head: 'v9' | 'v10' }
): Promise<Ledger9FinalizedCallTxData<C, PCK>> => {
  // DISCRIMINATED, not assumed to be options: a JavaScript caller may still pass a scope context
  // here (see ForkCrossedRemediation "Why a ledger 8 call cannot join a ledger 9 scope").
  const outerEra = readScopeEra(txCtxOrOptions);
  switch (outerEra) {
    case 'v8':
      throw scopeEraMismatch('withLedger9ContractScopedTransaction', 'v8');
    case 'v10':
      // A ledger 10 scope CONTEXT, not a ledger 10 head: there is no ledger 10 scope implementation
      // to have produced one, and a ledger 9 scope cannot adopt it. The head case is admitted by
      // `resolveScopeEra` above.
      throw ledger10ScopesUnsupported('withLedger9ContractScopedTransaction');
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
    // Nested: no head read of its own, and the outer scope submits.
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
