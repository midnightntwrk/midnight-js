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

import type { ContractAddress } from '@midnightntwrk/midnight-js-protocol/v9';
import { type CompiledContract, ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import type { SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { type VerifierKey } from '@midnightntwrk/midnight-js-types';
import { assertIsContractAddress } from '@midnightntwrk/midnight-js-utils';

import { type Ledger9ContractProviders, type Ledger10ContractProviders } from '../contract-providers';
import { hasLedger8ContractShape } from '../internal/era';
import type {
  Ledger8CircuitId,
  Ledger8CircuitMaintenanceTxInterface,
  Ledger8CircuitMaintenanceTxInterfaces,
  Ledger8Contract,
  Ledger8ContractMaintenanceTxInterface,
  Ledger8ContractProviders
} from '../ledger8-contract';
import type { Ledger9FinalizedMaintenanceTxData, Ledger10FinalizedMaintenanceTxData } from '../tx-model';
import { submitInsertVerifierKeyTx } from './submit-insert-vk-tx';
import { submitRemoveVerifierKeyTx } from './submit-remove-vk-tx';
import { submitReplaceAuthorityTx } from './submit-replace-authority-tx';

/**
 * An interface for creating maintenance transactions for a specific circuit defined in a
 * given contract.
 */
export interface Ledger9CircuitMaintenanceTxInterface {
  /**
   * Constructs and submits a transaction that removes the current verifier key stored
   * on the blockchain for this circuit at this contract's address.
   */
  removeVerifierKey(): Promise<Ledger9FinalizedMaintenanceTxData>;
  /**
   * Constructs and submits a transaction that adds a new verifier key to the
   * blockchain for this circuit at this contract's address.
   *
   * @param newVk The new verifier key to add for this circuit.
   */
  insertVerifierKey(newVk: VerifierKey): Promise<Ledger9FinalizedMaintenanceTxData>;
}

/**
 * Creates a {@link Ledger9CircuitMaintenanceTxInterface}, or ledger 8's
 * `Ledger8CircuitMaintenanceTxInterface` for a contract the ledger 8 Compact toolchain produced.
 *
 * The contract's shape only picks which overload each method calls; the era itself is resolved by
 * that call, when the method runs.
 *
 * @param providers The providers to use to create and submit transactions.
 * @param circuitId The circuit ID the interface is for.
 * @param compiledContract The contract the circuit belongs to.
 * @param contractAddress The address of the deployed contract for which this
 *                        interface is being created.
 * @throws InvalidArgumentError If `contractAddress` is malformed.
 * @throws EraMismatchError If `compiledContract` has neither toolchain's shape.
 */
export function createCircuitMaintenanceTxInterface<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  circuitId: Ledger8CircuitId<C>,
  compiledContract: C,
  contractAddress: ContractAddress
): Ledger8CircuitMaintenanceTxInterface;
export function createCircuitMaintenanceTxInterface<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9ContractProviders<C, PCK>,
  circuitId: PCK,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress
): Ledger9CircuitMaintenanceTxInterface;
export function createCircuitMaintenanceTxInterface<C extends Contract.Any>(
  providers: Ledger9ContractProviders,
  circuitId: Contract.ProvableCircuitId<C>,
  compiledContract: CompiledContract.CompiledContract<C, any> | Ledger8Contract, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress
): Ledger9CircuitMaintenanceTxInterface | Ledger8CircuitMaintenanceTxInterface {
  assertIsContractAddress(contractAddress);
  // Both branches are the same expression: the narrowing is what lets each call resolve an overload.
  if (hasLedger8ContractShape(compiledContract)) {
    return {
      removeVerifierKey: () => submitRemoveVerifierKeyTx(providers, compiledContract, contractAddress, circuitId),
      insertVerifierKey: (newVk: VerifierKey) =>
        submitInsertVerifierKeyTx(providers, compiledContract, contractAddress, circuitId, newVk)
    };
  }
  return {
    removeVerifierKey: () => submitRemoveVerifierKeyTx(providers, compiledContract, contractAddress, circuitId),
    insertVerifierKey: (newVk: VerifierKey) =>
      submitInsertVerifierKeyTx(providers, compiledContract, contractAddress, circuitId, newVk)
  };
}

/**
 * A set of maintenance transaction creation interfaces, one for each circuit defined in
 * a given contract, keyed by the circuit name.
 */
export type Ledger9CircuitMaintenanceTxInterfaces<C extends Contract.Any> = Record<Contract.ProvableCircuitId<C>, Ledger9CircuitMaintenanceTxInterface>;

/**
 * Creates a {@link Ledger9CircuitMaintenanceTxInterfaces}, or ledger 8's
 * `Ledger8CircuitMaintenanceTxInterfaces` for a contract the ledger 8 Compact toolchain produced.
 *
 * @param providers The providers to use to build transactions.
 * @param compiledContract The contract to use to execute circuits.
 * @param contractAddress The ledger address of the contract.
 * @throws InvalidArgumentError If `contractAddress` is malformed.
 * @throws EraMismatchError If `compiledContract` has neither toolchain's shape.
 */
export function createCircuitMaintenanceTxInterfaces<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  compiledContract: C,
  contractAddress: ContractAddress
): Ledger8CircuitMaintenanceTxInterfaces<C>;
export function createCircuitMaintenanceTxInterfaces<C extends Contract.Any>(
  providers: Ledger10ContractProviders<C>,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress
): Ledger9CircuitMaintenanceTxInterfaces<C>;
export function createCircuitMaintenanceTxInterfaces<C extends Contract.Any>(
  providers: Ledger10ContractProviders<C>,
  compiledContract: CompiledContract.CompiledContract<C, any> | Ledger8Contract, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress
): Ledger9CircuitMaintenanceTxInterfaces<C> | Ledger8CircuitMaintenanceTxInterfaces<Ledger8Contract> {
  assertIsContractAddress(contractAddress);
  if (hasLedger8ContractShape(compiledContract)) {
    return Object.fromEntries(
      Object.keys(compiledContract.provableCircuits).map((circuitId) => [
        circuitId,
        createCircuitMaintenanceTxInterface(providers, circuitId, compiledContract, contractAddress)
      ])
    );
  }
  return ContractExecutable.make(compiledContract).getProvableCircuitIds().reduce(
    (acc, circuitId) => ({
      ...acc,
      [circuitId]: createCircuitMaintenanceTxInterface(providers, circuitId, compiledContract, contractAddress)
    }),
    {}
  ) as Ledger9CircuitMaintenanceTxInterfaces<C>;
}

/**
 * Interface for creating maintenance transactions for a contract that was
 * deployed.
 */
export interface Ledger9ContractMaintenanceTxInterface {
  /**
   * Constructs and submits a transaction that replaces the maintenance
   * authority stored on the blockchain for this contract.
   *
   * @param newAuthority The new contract maintenance authority for this contract.
   */
  replaceAuthority(newAuthority: SigningKey): Promise<Ledger9FinalizedMaintenanceTxData>;
}

/**
 * Creates a {@link Ledger9ContractMaintenanceTxInterface}, or ledger 8's
 * `Ledger8ContractMaintenanceTxInterface` for a contract the ledger 8 Compact toolchain produced.
 *
 * @param providers The providers to use to build transactions.
 * @param compiledContract The contract the interface is for.
 * @param contractAddress The ledger address of the contract.
 * @throws InvalidArgumentError If `contractAddress` is malformed.
 * @throws EraMismatchError If `compiledContract` has neither toolchain's shape.
 */
export function createContractMaintenanceTxInterface<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  compiledContract: C,
  contractAddress: ContractAddress
): Ledger8ContractMaintenanceTxInterface;
export function createContractMaintenanceTxInterface<C extends Contract.Any>(
  providers: Ledger9ContractProviders,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress
): Ledger9ContractMaintenanceTxInterface;
export function createContractMaintenanceTxInterface<C extends Contract.Any>(
  providers: Ledger9ContractProviders,
  compiledContract: CompiledContract.CompiledContract<C, any> | Ledger8Contract, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress
): Ledger9ContractMaintenanceTxInterface | Ledger8ContractMaintenanceTxInterface {
  assertIsContractAddress(contractAddress);
  // Both branches are the same expression: the narrowing is what lets the call resolve an overload.
  if (hasLedger8ContractShape(compiledContract)) {
    return { replaceAuthority: submitReplaceAuthorityTx(providers, compiledContract, contractAddress) };
  }
  return { replaceAuthority: submitReplaceAuthorityTx(providers, compiledContract, contractAddress) };
}

/**
 * The ledger 10 twin of {@link Ledger9CircuitMaintenanceTxInterface}.
 */
export interface Ledger10CircuitMaintenanceTxInterface {
  /**
   * Constructs and submits a transaction that removes the current verifier key stored
   * on the blockchain for this circuit at this contract's address.
   */
  removeVerifierKey(): Promise<Ledger10FinalizedMaintenanceTxData>;
  /**
   * Constructs and submits a transaction that adds a new verifier key to the
   * blockchain for this circuit at this contract's address.
   *
   * @param newVk The new verifier key to add for this circuit.
   */
  insertVerifierKey(newVk: VerifierKey): Promise<Ledger10FinalizedMaintenanceTxData>;
}

/** The ledger 10 twin of {@link Ledger9CircuitMaintenanceTxInterfaces}. */
export type Ledger10CircuitMaintenanceTxInterfaces<C extends Contract.Any> = Record<
  Contract.ProvableCircuitId<C>,
  Ledger10CircuitMaintenanceTxInterface
>;

/**
 * The ledger 10 twin of {@link Ledger9ContractMaintenanceTxInterface}.
 */
export interface Ledger10ContractMaintenanceTxInterface {
  /**
   * Constructs and submits a transaction that replaces the maintenance
   * authority stored on the blockchain for this contract.
   *
   * @param newAuthority The new contract maintenance authority for this contract.
   */
  replaceAuthority(newAuthority: SigningKey): Promise<Ledger10FinalizedMaintenanceTxData>;
}
