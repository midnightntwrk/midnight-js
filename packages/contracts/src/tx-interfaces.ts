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

import type { CoinPublicKey, ContractAddress, EncPublicKey } from '@midnightntwrk/midnight-js-protocol/v9';
import { type CompiledContract, ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { type PrivateStateId } from '@midnightntwrk/midnight-js-types';
import { assertIsContractAddress } from '@midnightntwrk/midnight-js-utils';

import { type Ledger9CallResult, type Ledger10CallResult } from './call';
import { type ContainerContractProviders, type Ledger9ContractProviders } from './contract-providers';
import { providersForArtifact } from './internal/artifact-providers';
import { hasLedger8ContractShape } from './internal/era';
import { ledger8ScopeOf } from './internal/ledger8-scope';
import * as Internal from './internal/transaction';
import type {
  Ledger8CallTxOptions,
  Ledger8CircuitCallTxInterface,
  Ledger8CircuitId,
  Ledger8CircuitParameters,
  Ledger8Contract,
  Ledger8ContractProviders
} from './ledger8-contract';
import { submitCallTx } from './submit-call-tx';
import type * as Transaction from './transaction';
import type { Ledger9FinalizedCallTxData, Ledger10FinalizedCallTxData } from './tx-model';
import type { Ledger9CallTxOptions, Ledger9CallTxOptionsWithPrivateStateId } from './unproven-call-tx';

/**
 * A type that lifts each circuit defined in a contract to a function that builds
 * and submits a call transaction.
 */
export type Ledger9CircuitCallTxInterface<C extends Contract.Any> = {
  [PCK in Contract.ProvableCircuitId<C>]: {
    (...args: Contract.CircuitParameters<C, PCK>): Promise<Ledger9FinalizedCallTxData<C, PCK>>,
    (txCtx: Transaction.Ledger9TransactionContext<C, PCK>, ...args: Contract.CircuitParameters<C, PCK>): Promise<Ledger9CallResult<C, PCK>>
  };
};

/**
 * The ledger 10 twin of {@link Ledger9CircuitCallTxInterface}.
 */
export type Ledger10CircuitCallTxInterface<C extends Contract.Any> = {
  [PCK in Contract.ProvableCircuitId<C>]: {
    (...args: Contract.CircuitParameters<C, PCK>): Promise<Ledger10FinalizedCallTxData<C, PCK>>,
    (txCtx: Transaction.Ledger10TransactionContext<C, PCK>, ...args: Contract.CircuitParameters<C, PCK>): Promise<Ledger10CallResult<C, PCK>>
  };
};

/**
 * The call interface of a contract handed in as a `CompiledContract` container, whose era is read
 * from its artifacts at call time.
 *
 * A ledger 9 and a ledger 10 container are the same shape, so this cannot name one era up front.
 * Each result carries its own `era`; narrow on it, or use `isLedger8Result` and the era-pinned
 * interfaces when the era is known at the call site.
 */
export type ContainerCircuitCallTxInterface<C extends Contract.Any> = {
  [PCK in Contract.ProvableCircuitId<C>]: {
    (...args: Contract.CircuitParameters<C, PCK>): Promise<
      Ledger9FinalizedCallTxData<C, PCK> | Ledger10FinalizedCallTxData<C, PCK>
    >,
    (
      txCtx: Transaction.Ledger9TransactionContext<C, PCK>,
      ...args: Contract.CircuitParameters<C, PCK>
    ): Promise<Ledger9CallResult<C, PCK> | Ledger10CallResult<C, PCK>>
  };
};

/**
 * Builds a ledger 8 `CallTxOptions`, leaving out every member the caller did not supply.
 */
const createLedger8CallTxOptions = <C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  compiledContract: C,
  circuitId: PCK,
  contractAddress: ContractAddress,
  privateStateId: PrivateStateId | undefined,
  additionalCoinEncPublicKeyMappings: ReadonlyMap<CoinPublicKey, EncPublicKey> | undefined,
  args: Ledger8CircuitParameters<C, PCK>
): Ledger8CallTxOptions<C, PCK> => {
  const target = {
    compiledContract,
    contractAddress,
    circuitId,
    ...(additionalCoinEncPublicKeyMappings === undefined ? {} : { additionalCoinEncPublicKeyMappings }),
    // Omitted, not `undefined`: downstream must tell "named none" from "named one".
    ...(privateStateId === undefined ? {} : { privateStateId })
  };
  return (args.length === 0 ? target : { ...target, args }) as Ledger8CallTxOptions<C, PCK>;
};

/**
 * Creates the options `submitCallTx` takes to call one circuit: a {@link Ledger9CallTxOptions} for a
 * ledger 9 `CompiledContract`, or a {@link Ledger8CallTxOptions} for a ledger 8 contract.
 *
 * `args` is left out for a circuit that takes no arguments, and `privateStateId` when it is
 * `undefined`. `circuitId` must be a circuit the contract declares; a plain string literal is
 * accepted.
 *
 * @param compiledContract The contract the circuit belongs to.
 * @param circuitId The circuit to call.
 * @param contractAddress The ledger address of the contract.
 * @param privateStateId Where to read and store the contract's private state,
 * or `undefined` for a contract that carries none.
 * @param additionalCoinEncPublicKeyMappings Encryption keys for shielded coins the circuit pays
 * to a recipient other than the calling wallet, or `undefined` for none.
 * @param args The circuit's own arguments.
 * @throws EraMismatchError If `compiledContract` has the shape of neither a ledger 8
 * contract nor a ledger 9 `CompiledContract`.
 */
export function createCallTxOptions<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  compiledContract: C,
  circuitId: PCK,
  contractAddress: ContractAddress,
  privateStateId: PrivateStateId | undefined,
  additionalCoinEncPublicKeyMappings: ReadonlyMap<CoinPublicKey, EncPublicKey> | undefined,
  args: Ledger8CircuitParameters<C, PCK>
): Ledger8CallTxOptions<C, PCK>;
export function createCallTxOptions<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  circuitId: PCK,
  contractAddress: ContractAddress,
  privateStateId: PrivateStateId | undefined,
  additionalCoinEncPublicKeyMappings: ReadonlyMap<CoinPublicKey, EncPublicKey> | undefined,
  args: Contract.CircuitParameters<C, PCK>
): Ledger9CallTxOptions<C, PCK>;
export function createCallTxOptions<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  compiledContract: CompiledContract.CompiledContract<C, any> | Ledger8Contract, // eslint-disable-line @typescript-eslint/no-explicit-any
  circuitId: PCK,
  contractAddress: ContractAddress,
  privateStateId: PrivateStateId | undefined,
  additionalCoinEncPublicKeyMappings: ReadonlyMap<CoinPublicKey, EncPublicKey> | undefined,
  args: Contract.CircuitParameters<C, PCK> | Ledger8CircuitParameters<Ledger8Contract, string>
): Ledger9CallTxOptions<C, PCK> | Ledger8CallTxOptions<Ledger8Contract, string> {
  if (hasLedger8ContractShape(compiledContract)) {
    return createLedger8CallTxOptions(
      compiledContract,
      circuitId,
      contractAddress,
      privateStateId,
      additionalCoinEncPublicKeyMappings,
      args as Ledger8CircuitParameters<Ledger8Contract, string>
    );
  }
  const callOptionsBase = {
    additionalCoinEncPublicKeyMappings,
    compiledContract,
    circuitId,
    contractAddress
  };
  const callTxOptionsBase = args.length !== 0 ? { ...callOptionsBase, args } : callOptionsBase;
  const callTxOptions = privateStateId === undefined ? callTxOptionsBase : { ...callTxOptionsBase, privateStateId };
  return callTxOptions as Ledger9CallTxOptions<C, PCK>;
}

const isLedger8ContextOf = <C extends Ledger8Contract>(
  u: unknown,
  circuitId: string
): u is Transaction.Ledger8TransactionContext<C, Ledger8CircuitId<C>> =>
  Internal.readScopeEra(u) !== undefined && ledger8ScopeOf(circuitId, u, 'callTx') !== undefined;

const isLedger9ContextOf = <C extends Contract.Any>(
  u: unknown,
  circuitId: string
): u is Transaction.Ledger9TransactionContext<C, Contract.ProvableCircuitId<C>> =>
  Internal.readScopeEra(u) !== undefined && Internal.ledger9ScopeOf(u, circuitId, 'callTx') !== undefined;

/**
 * Creates a circuit call transaction interface for a LEDGER 8 contract.
 *
 * `privateStateId` is carried on every call this interface makes, exactly as
 * the ledger 9 path of {@link createCircuitCallTxInterface} carries it. A handle
 * that could not carry one would execute against a DEFAULT private state and
 * then discard the state each call produced, with nothing erroring at any
 * stage — see the private-state section of `docs/keep-state-pipeline.md`.
 *
 * @param providers The providers to use to build transactions.
 * @param compiledContract The ledger 8 contract instance to execute circuits on.
 * @param contractAddress The ledger address of the contract.
 * @param privateStateId Where to read and store the contract's private state,
 * or `undefined` for a contract that carries none.
 */
export const createLedger8CircuitCallTxInterface = <C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  compiledContract: C,
  contractAddress: ContractAddress,
  privateStateId: PrivateStateId | undefined
): Ledger8CircuitCallTxInterface<C> => {
  assertIsContractAddress(contractAddress);
  const circuitIds = Object.keys(compiledContract.provableCircuits) as Ledger8CircuitId<C>[];
  return circuitIds.reduce(
    (acc, circuitId) => ({
      ...acc,
      [circuitId]: async (...args: unknown[]) => {
        const txCtx = args.length > 0 && isLedger8ContextOf<C>(args[0], circuitId) ? args[0] : undefined;
        const callOptions = createLedger8CallTxOptions(
          compiledContract,
          circuitId,
          contractAddress,
          privateStateId,
          txCtx?.getAdditionalMappings(),
          (txCtx ? args.slice(1) : args) as Ledger8CircuitParameters<C, typeof circuitId>
        );
        return txCtx ? submitCallTx(providers, callOptions, txCtx) : submitCallTx(providers, callOptions);
      }
    }),
    {}
  ) as Ledger8CircuitCallTxInterface<C>;
};

/**
 * Creates a {@link Ledger9CircuitCallTxInterface}, or the ledger 8 `Ledger8CircuitCallTxInterface`
 * for a contract the ledger 8 Compact toolchain produced.
 *
 * @param providers The providers to use to build transactions.
 * @param compiledContract The contract to use to execute circuits.
 * @param contractAddress The ledger address of the contract.
 * @param privateStateId The identifier of the state of the witnesses of the contract,
 * or `undefined` for a contract that carries none.
 * @throws InvalidArgumentError If `contractAddress` is malformed.
 * @throws EraMismatchError If `compiledContract` has the shape of neither a ledger 8
 * contract nor a ledger 9 `CompiledContract`.
 */
export function createCircuitCallTxInterface<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  compiledContract: C,
  contractAddress: ContractAddress,
  privateStateId: PrivateStateId | undefined
): Ledger8CircuitCallTxInterface<C>;
export function createCircuitCallTxInterface<C extends Contract.Any, PS = Contract.PrivateState<C>>(
  providers: Ledger9ContractProviders<C>,
  compiledContract: CompiledContract.CompiledContract<C, PS>,
  contractAddress: ContractAddress,
  privateStateId: PrivateStateId | undefined
): Ledger9CircuitCallTxInterface<C>;
export function createCircuitCallTxInterface<C extends Contract.Any, PS = Contract.PrivateState<C>>(
  providers: ContainerContractProviders<C>,
  compiledContract: CompiledContract.CompiledContract<C, PS>,
  contractAddress: ContractAddress,
  privateStateId: PrivateStateId | undefined
): ContainerCircuitCallTxInterface<C>;
export function createCircuitCallTxInterface<C extends Contract.Any, PS = Contract.PrivateState<C>>(
  providers: ContainerContractProviders<C>,
  compiledContract: CompiledContract.CompiledContract<C, PS> | Ledger8Contract,
  contractAddress: ContractAddress,
  privateStateId: PrivateStateId | undefined
): ContainerCircuitCallTxInterface<C> | Ledger8CircuitCallTxInterface<Ledger8Contract> {
  assertIsContractAddress(contractAddress);
  if (hasLedger8ContractShape(compiledContract)) {
    return createLedger8CircuitCallTxInterface(providersForArtifact('v8', providers), compiledContract, contractAddress, privateStateId);
  }
  return ContractExecutable.make(compiledContract).getProvableCircuitIds().reduce(
    (acc, circuitId) => ({
      ...acc,
      [circuitId]: async (...args: unknown[]) => {
        const txCtx = args.length > 0 && isLedger9ContextOf<C>(args[0], circuitId) ? args[0] : undefined;
        const callArgs = txCtx ? args.slice(1) : args;
        const callOptions = createCallTxOptions<C, Contract.ProvableCircuitId<C>>(
          compiledContract,
          circuitId,
          contractAddress,
          privateStateId,
          txCtx?.getAdditionalMappings(),
          callArgs as Contract.CircuitParameters<C, Contract.ProvableCircuitId<C>>
        );
        return txCtx
          ? submitCallTx(providers, callOptions as Ledger9CallTxOptionsWithPrivateStateId<C, Contract.ProvableCircuitId<C>>, txCtx)
          : submitCallTx(providers, callOptions)
      }
    }),
    {}
  ) as ContainerCircuitCallTxInterface<C>;
}
