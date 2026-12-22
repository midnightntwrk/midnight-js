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

import type { CoinPublicKey, EncPublicKey } from '@midnightntwrk/midnight-js-protocol/v9';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { type PrivateStateId, type PublicStatesRead } from '@midnightntwrk/midnight-js-types';
import { assertNever, assertValidMidnightConfig } from '@midnightntwrk/midnight-js-utils';

import { type ContainerContractProviders, type Ledger9ContractProviders } from './contract-providers';
import * as Ledger8Scope from './internal/ledger8-scope';
import * as Internal from './internal/transaction';
import type {
  AnyLedger8FinalizedCallTxData,
  AnyLedger8UnsubmittedCallTxData,
  Ledger8CircuitId,
  Ledger8Contract,
  Ledger8ContractProviders,
  Ledger8FinalizedCallTxData,
  Ledger8UnsubmittedCallTxData
} from './ledger8-contract';
import type {
  Ledger9FinalizedCallTxData,
  Ledger9UnsubmittedCallTxData,
  Ledger10FinalizedCallTxData,
  Ledger10UnsubmittedCallTxData
} from './tx-model';

export const TypeId: unique symbol = Internal.TypeId;
export type TypeId = typeof TypeId;

/**
 * Encapsulates the context for managing a scoped contract transaction.
 */
export interface Ledger9TransactionContext<
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>
> {
  readonly [TypeId]: TypeId;
  readonly [Internal.ScopeEra]: 'v9';
  readonly [Internal.Submit]: () => Promise<Ledger9FinalizedCallTxData<C, PCK>>;
  readonly [Internal.MergeUnsubmittedCallTxData]: (
    circuitId: PCK,
    callData: Ledger9UnsubmittedCallTxData<C, PCK>,
    privateStateTarget?: Internal.PrivateStateTarget
  ) => void;

  /**
   * Gets the additional scoped {@link CoinPublicKey} to {@link EncPublicKey} mappings.
   *
   * @return A `ReadonlyMap`<{@link CoinPublicKey}, {@link EncPublicKey}> instance, or `undefined` if no additional
   * mappings were specified for the current transaction context.
   */
  getAdditionalMappings(): ReadonlyMap<CoinPublicKey, EncPublicKey> | undefined;

  /**
   * Gets the public states of the contract within the transaction context, as bytes. Decode them with
   * your own runtime, as with `getStates`: `states.contractState.deserialize({ v9: ContractState })`.
   *
   * @return The public states, or `undefined` if circuit calls are yet to be made.
   *
   * @remarks
   * The contract state is the unsubmitted _running_ state of the contract within the transaction context,
   * reflecting any unsubmitted circuit calls made to the contract during the scope of the transaction. The
   * ledger parameters and the zswap chain state are those of the block the scope was first read at. The
   * running private state is `getLastUnsubmittedCallTxDataToTransact()?.[0].private.nextPrivateState`.
   * On a ledger 10 head the running contract state is v9 and the two block values are v10.
   * To build a call for the same contract, pass all three returned objects unchanged to
   * `createLedger9UnprovenCallTxFromInitialStates`. To add a call to the scope, pass this context to `callTx`.
   */
  getCurrentStates(): PublicStatesRead | undefined;

  /**
   * Gets the last unsubmitted call transaction data.
   *
   * @return A tuple containing an {@link Ledger9UnsubmittedCallTxData} instance, and an optional private state
   * ID, or `undefined` if circuit calls are yet to be made.
   */
  getLastUnsubmittedCallTxDataToTransact(): [Ledger9UnsubmittedCallTxData<C, PCK>, PrivateStateId?] | undefined;
}

/**
 * Encapsulates the context for managing a scoped ledger 10 contract transaction.
 */
export interface Ledger10TransactionContext<
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>
> {
  readonly [TypeId]: TypeId;
  readonly [Internal.ScopeEra]: 'v10';
  readonly [Internal.Submit]: () => Promise<Ledger10FinalizedCallTxData<C, PCK>>;
  readonly [Internal.MergeUnsubmittedCallTxData]: (
    circuitId: PCK,
    callData: Ledger10UnsubmittedCallTxData<C, PCK>,
    privateStateTarget?: Internal.PrivateStateTarget
  ) => void;

  /**
   * Gets the additional scoped {@link CoinPublicKey} to {@link EncPublicKey} mappings.
   *
   * @return A `ReadonlyMap`<{@link CoinPublicKey}, {@link EncPublicKey}> instance, or `undefined` if no additional
   * mappings were specified for the current transaction context.
   */
  getAdditionalMappings(): ReadonlyMap<CoinPublicKey, EncPublicKey> | undefined;

  /**
   * Gets the public states of the contract within the transaction context, as bytes. Decode them with
   * your own runtime, as with `getStates`: `states.contractState.deserialize({ v10: ContractState })`.
   *
   * @return The public states, or `undefined` if circuit calls are yet to be made.
   *
   * @remarks
   * The contract state is the unsubmitted _running_ state of the contract within the transaction context,
   * reflecting any unsubmitted circuit calls made to the contract during the scope of the transaction. The
   * ledger parameters and the zswap chain state are those of the block the scope was first read at. The
   * running private state is `getLastUnsubmittedCallTxDataToTransact()?.[0].private.nextPrivateState`.
   */
  getCurrentStates(): PublicStatesRead | undefined;

  /**
   * Gets the last unsubmitted call transaction data.
   *
   * @return A tuple containing an {@link Ledger10UnsubmittedCallTxData} instance, and an optional private state
   * ID, or `undefined` if circuit calls are yet to be made.
   */
  getLastUnsubmittedCallTxDataToTransact(): [Ledger10UnsubmittedCallTxData<C, PCK>, PrivateStateId?] | undefined;
}

/**
 * Encapsulates the context of a contract-scoped transaction on a ledger 8 (pre-fork) network.
 *
 * Every call added with `submitCallTx` or `callTx.<circuit>` is composed against the states the
 * scope's last call ended on, and all of them are submitted as one ledger 8 transaction when the
 * scope's function returns. `createUnprovenCallTx` builds against the same states and adds nothing.
 */
export interface Ledger8TransactionContext<
  C extends Ledger8Contract,
  PCK extends Ledger8CircuitId<C> = Ledger8CircuitId<C>
> {
  readonly [TypeId]: TypeId;
  readonly [Internal.ScopeEra]: 'v8';

  /**
   * Gets the additional scoped {@link CoinPublicKey} to {@link EncPublicKey} mappings.
   *
   * @return A `ReadonlyMap`<{@link CoinPublicKey}, {@link EncPublicKey}> instance, or `undefined` if no additional
   * mappings were specified for the current transaction context.
   */
  getAdditionalMappings(): ReadonlyMap<CoinPublicKey, EncPublicKey> | undefined;

  /**
   * Gets the last unsubmitted call transaction data.
   *
   * @return A tuple containing an {@link Ledger8UnsubmittedCallTxData} instance, and an optional private state
   * ID, or `undefined` if circuit calls are yet to be made. The running private state is
   * `getLastUnsubmittedCallTxDataToTransact()?.[0].private.nextPrivateState`.
   */
  getLastUnsubmittedCallTxDataToTransact(): [Ledger8UnsubmittedCallTxData<C, PCK>, PrivateStateId?] | undefined;
}

/** A {@link Ledger8TransactionContext} of any ledger 8 contract. */
export type AnyLedger8TransactionContext = Ledger8TransactionContext<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>;

/**
 * Options for use when creating scoped transactions.
 */
export interface ScopedTransactionOptions {
  /**
   * An optional name for the transaction scope.
   */
  readonly scopeName?: string;

  /**
   * An optional mapping of {@link CoinPublicKey} to {@link EncPublicKey} that can be used to resolve encryption
   * keys for coins created during circuit execution.
   */
  readonly additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>;
}

/**
 * Type guard to determine if a value is a Ledger9TransactionContext.
 *
 * @param u The value to check.
 * @returns `true` if `u` is a {@link Ledger9TransactionContext}, otherwise `false`.
 */
export const isLedger9TransactionContext: (u: unknown) => u is Ledger9TransactionContext<Contract.Any> =
  Internal.isLedger9ScopeContext;

/**
 * Type guard to determine if a value is a Ledger8TransactionContext.
 *
 * @param u The value to check.
 * @returns `true` if `u` is a {@link Ledger8TransactionContext}, otherwise `false`.
 */
export const isLedger8TransactionContext: (u: unknown) => u is AnyLedger8TransactionContext =
  Ledger8Scope.isLedger8ScopeContext;

type Ledger9ScopeBody<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> = (
  txCtx: Ledger9TransactionContext<C, PCK>
) => Promise<void>;

type Ledger8ScopeBody = (txCtx: AnyLedger8TransactionContext) => Promise<void>;

/**
 * Executes a function in a contract-scoped transaction. A ledger 8 head runs
 * {@link withLedger8ContractScopedTransaction}. Ledger 9 and 10 heads both run
 * {@link withLedger9ContractScopedTransaction} for ledger 9 contracts.
 *
 * @param providers The contract providers to use within the transaction.
 * @param fn The function to execute within the transaction context.
 * @param options Optional transaction scope options.
 * @returns A `Promise` that resolves with the finalized transaction data of the single transaction
 * created for all circuit calls made within `fn`.
 *
 * @remarks
 * Where `fn` makes circuit calls, these are batched together and submitted as a single transaction when
 * the function completes successfully. If `fn` throws an error, any unsubmitted circuit calls are discarded.
 *
 * The ledger era this scope runs against is read ONCE, before `fn` runs, and every call merged into
 * the scope shares that one reading. Before the hard fork the scope takes calls against contracts
 * produced by the ledger 8 Compact toolchain; type `fn`'s parameter as {@link Ledger8TransactionContext}
 * to call them. After the fork it takes calls against contracts produced by the ledger 9 toolchain, and a
 * ledger 8 contract's calls are submitted individually with `submitCallTx`.
 *
 * A JavaScript caller that passes a running scope's context in place of `options` runs `fn` inside that
 * scope. Nothing is submitted then, and the result is the execution data of the scope's last call, not
 * a finalized transaction.
 */
export function withContractScopedTransaction<
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>
>(
  providers: Ledger9ContractProviders<C, PCK>,
  fn: (txCtx: Ledger9TransactionContext<C, PCK>) => Promise<void>,
  options?: ScopedTransactionOptions
): Promise<Ledger9FinalizedCallTxData<C, PCK>>;

/**
 * Accepts the shared provider set for a ledger 9 scope on a ledger 9 or 10 head.
 * Each call resolves its own modules. Ledger 10 contracts cannot join a scope.
 */
export function withContractScopedTransaction<
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>
>(
  providers: ContainerContractProviders<C, PCK>,
  fn: (txCtx: Ledger9TransactionContext<C, PCK>) => Promise<void>,
  options?: ScopedTransactionOptions
): Promise<Ledger9FinalizedCallTxData<C, PCK>>;

/**
 * Executes a function within a contract-scoped transaction on a ledger 8 (pre-fork) network.
 */
export function withContractScopedTransaction<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  providers: Ledger8ContractProviders<C, PCK>,
  fn: (txCtx: Ledger8TransactionContext<C, PCK>) => Promise<void>,
  options?: ScopedTransactionOptions
): Promise<Ledger8FinalizedCallTxData<C, PCK>>;

export async function withContractScopedTransaction<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Omit<ContainerContractProviders<C, PCK>, 'contractModuleProvider'>,
  fn: Ledger9ScopeBody<C, PCK> | Ledger8ScopeBody,
  options?: ScopedTransactionOptions
): Promise<Ledger9FinalizedCallTxData<C, PCK> | AnyLedger8FinalizedCallTxData | AnyLedger8UnsubmittedCallTxData> {
  // The overload the caller chose types `fn` for one era; the head decides which context it is called
  // with. A function typed for the other era is refused when it hands that context to a call.
  const ledger9Body = fn as Ledger9ScopeBody<C, PCK>;
  const ledger8Body = fn as Ledger8ScopeBody;
  assertValidMidnightConfig(providers.config);
  const outerEra = Internal.readScopeEra(options);
  switch (outerEra) {
    case 'v8':
      return Ledger8Scope.nestLedger8Scope(ledger8Body, Ledger8Scope.requireLedger8Scope(options, 'withContractScopedTransaction'));
    case 'v9':
      return Internal.scopedTransaction(providers, ledger9Body, options);
    case 'v10':
      // A ledger 10 scope CONTEXT, not a ledger 10 head: no ledger 10 scope implementation exists
      // to have produced one. The head case is below, and it runs.
      throw Internal.ledger10ScopesUnsupported('withContractScopedTransaction');
    case 'unrecognised':
      throw Internal.unrecognisedScopeContext('withContractScopedTransaction');
    case undefined:
      break;
    default:
      return assertNever(outerEra, 'withContractScopedTransaction');
  }
  const reading = await Internal.readScopeHead(providers.publicDataProvider, providers.loggerProvider);
  switch (reading.head) {
    // Both post-fork heads run the ledger 9 scope: a ledger 9 contract's calls execute on ledger 9
    // either way, and the head composes them, which is what keeps it working across the ledger 10
    // fork (#1872).
    case 'v9':
    case 'v10':
      return Internal.scopedTransaction(providers, ledger9Body, options, { ...reading, head: reading.head });
    case 'v8':
      return Ledger8Scope.runLedger8Scope(providers, ledger8Body, options, reading);
    default:
      return assertNever(reading.head, 'withContractScopedTransaction');
  }
}

/**
 * Executes a function within a contract-scoped transaction on a ledger 8 (pre-fork) head. The rules are
 * those of {@link withContractScopedTransaction}.
 *
 * @throws {EraMismatchError} with reason `'scope-era-mismatch'` when the network is not on ledger 8.
 *         Raised before `fn` runs, and before the ledger 8 runtime is loaded.
 *
 * @remarks
 * A JavaScript caller that passes a running ledger 8 scope's context in place of `options` runs `fn`
 * inside that scope. Nothing is submitted then, and the result is the execution data of the scope's
 * last call, not a finalized transaction.
 */
export function withLedger8ContractScopedTransaction<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  providers: Ledger8ContractProviders<C, PCK>,
  fn: (txCtx: Ledger8TransactionContext<C, PCK>) => Promise<void>,
  options?: ScopedTransactionOptions
): Promise<Ledger8FinalizedCallTxData<C, PCK>>;

export async function withLedger8ContractScopedTransaction(
  providers: Ledger8ContractProviders<Ledger8Contract, string>,
  fn: Ledger8ScopeBody,
  options?: ScopedTransactionOptions
): Promise<AnyLedger8FinalizedCallTxData | AnyLedger8UnsubmittedCallTxData> {
  assertValidMidnightConfig(providers.config);
  const outerEra = Internal.readScopeEra(options);
  switch (outerEra) {
    case 'v8':
      return Ledger8Scope.nestLedger8Scope(fn, Ledger8Scope.requireLedger8Scope(options, 'withLedger8ContractScopedTransaction'));
    case 'v9':
      throw Internal.scopeEraMismatch('withLedger8ContractScopedTransaction', 'v9');
    case 'v10':
      throw Internal.ledger10ScopesUnsupported('withLedger8ContractScopedTransaction');
    case 'unrecognised':
      throw Internal.unrecognisedScopeContext('withLedger8ContractScopedTransaction');
    case undefined:
      break;
    default:
      return assertNever(outerEra, 'withLedger8ContractScopedTransaction');
  }
  const reading = await Internal.readScopeHead(providers.publicDataProvider, providers.loggerProvider);
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 8 path refuses every other era
  if (reading.head !== 'v8') {
    throw Internal.scopeEraMismatch('withLedger8ContractScopedTransaction', reading.head);
  }
  return Ledger8Scope.runLedger8Scope(providers, fn, options, reading);
}

/**
 * Executes a function within a contract-scoped transaction on a ledger 9 head. The rules are those of
 * {@link withContractScopedTransaction}.
 *
 * @throws {EraMismatchError} with reason `'scope-era-mismatch'` when the network is on ledger 8.
 *         Raised before `fn` runs.
 */
export const withLedger9ContractScopedTransaction: <
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>
>(
  providers: Ledger9ContractProviders<C, PCK>,
  fn: (txCtx: Ledger9TransactionContext<C, PCK>) => Promise<void>,
  options?: ScopedTransactionOptions
) => Promise<Ledger9FinalizedCallTxData<C, PCK>> =
  async (providers, fn, options?) => {
    assertValidMidnightConfig(providers.config);
    return Internal.scopedTransaction(providers, fn, options);
  };
