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
import type { ContractAddress } from '@midnightntwrk/midnight-js-protocol/v9';
import type { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { SucceedEntirely, type VerifierKey } from '@midnightntwrk/midnight-js-types';
import { assertIsContractAddress, assertNever, assertValidMidnightConfig } from '@midnightntwrk/midnight-js-utils';

import { type ContainerContractProviders, type Ledger9ContractProviders, type Ledger10ContractProviders } from '../contract-providers';
import { TxFailedError } from '../errors';
import { resolveContractEraRequest } from '../internal/era';
import { submitLedger8MaintenanceTx } from '../internal/ledger8-entry';
import {
  getExistingSigningKey,
  queryExistingContractState,
  queryExistingLedger10ContractState
} from '../internal/required-reads';
import type {
  Ledger8CircuitId,
  Ledger8Contract,
  Ledger8ContractProviders,
  Ledger8FinalizedMaintenanceTxData
} from '../ledger8-contract';
import { submitLedger9Payload, submitLedger10Payload } from '../submit-tx';
import type { Ledger9FinalizedMaintenanceTxData, Ledger10FinalizedMaintenanceTxData } from '../tx-model';
import { createUnprovenInsertVerifierKeyTx, createUnprovenLedger10InsertVerifierKeyTx } from './unproven-tx';

const ledger8InsertVerifierKeyFlow = async (
  providers: Ledger9ContractProviders,
  compiledContract: Ledger8Contract,
  contractAddress: ContractAddress,
  circuitId: string,
  newVk: VerifierKey
): Promise<Ledger8FinalizedMaintenanceTxData> => ({
  era: 'v8',
  public: await submitLedger8MaintenanceTx(providers, {
    contract: compiledContract,
    contractAddress,
    update: { kind: 'insert-verifier-key', circuitId, verifierKey: newVk }
  })
});

const ledger9InsertVerifierKeyFlow = async <C extends Contract.Any>(
  providers: Ledger9ContractProviders,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress,
  circuitId: Contract.ProvableCircuitId<C> | string,
  newVk: VerifierKey
): Promise<Ledger9FinalizedMaintenanceTxData> => {
  assertIsContractAddress(contractAddress);
  const contractState = await queryExistingContractState(providers.publicDataProvider, contractAddress);
  const existingVerifierKey: Uint8Array | undefined = contractState.operation(circuitId)?.verifierKey;
  if (existingVerifierKey !== undefined && existingVerifierKey !== null) {
    throw new InvalidArgumentError(`Circuit '${circuitId}' is already defined for contract at address '${contractAddress}'`);
  }
  const signingKey = await getExistingSigningKey(providers.privateStateProvider, contractAddress);
  const unprovenTx = await createUnprovenInsertVerifierKeyTx(
    providers.zkConfigProvider,
    compiledContract,
    contractAddress,
    circuitId,
    newVk,
    contractState,
    signingKey,
    providers.walletProvider.getCoinPublicKey(),
    providers.config
  );
  const submitTxResult = await submitLedger9Payload(providers, { unprovenTx });
  if (submitTxResult.status !== SucceedEntirely) {
    throw new TxFailedError('insert-verifier-key', submitTxResult, { contractAddress, circuitId });
  }
  return { era: 'v9', public: submitTxResult };
};

/**
 * Constructs and submits a transaction that adds a new verifier key to the
 * blockchain for the given circuit ID at the given contract address.
 *
 * On any status but `SucceedEntirely` the update was not applied, unless the record holds another
 * fallible segment (the message then says it may have landed); see
 * `docs/guides/submitting-transactions-and-handling-failure.md`.
 *
 * @param providers The providers to use to manage the transaction lifecycle.
 * @param compiledContract The contract the circuit belongs to.
 * @param contractAddress The address of the contract containing the circuit for which
 *                        the verifier key should be inserted.
 * @param circuitId The circuit for which the verifier key should be inserted.
 * @param newVk The new verifier key for the circuit.
 *
 * @returns A promise that resolves with the finalized transaction data under `public`, tagged
 *          with the pipeline's `era`, or rejects if an error occurs along the way.
 *
 * @throws {TxFailedError} When the chain records the update with a non-success status; the update
 *         was not applied. Raised by both eras; `record.era` tells which.
 * @throws {EraMismatchError} with reason `'ledger8-maintenance-on-ledger9-network'` When a ledger 8 artifact is used after the fork.
 * @throws {Ledger8SigningKeyError} with reason `'unavailable'` When the ledger 8 overload finds no usable key.
 * @throws {MaintenanceAuthorityMismatchError} When the ledger 8 overload holds a key that is not
 *         the contract's maintenance authority. Raised before anything is proven.
 * @throws {InvalidArgumentError} When the circuit's verifier key slot already holds a key, or the
 *         ledger 8 artifact declares no such circuit. Raised before anything is composed.
 *
 * TODO: rotate verifier keys automatically through the ZK config provider (store key versions).
 */
const ledger10InsertVerifierKeyFlow = async <C extends Contract.Any>(
  providers: Ledger10ContractProviders,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress,
  circuitId: Contract.ProvableCircuitId<C> | string,
  newVk: VerifierKey
): Promise<Ledger10FinalizedMaintenanceTxData> => {
  assertIsContractAddress(contractAddress);
  const contractState = await queryExistingLedger10ContractState(providers.publicDataProvider, contractAddress);
  const existingVerifierKey: Uint8Array | undefined = contractState.operation(circuitId)?.verifierKey;
  if (existingVerifierKey !== undefined && existingVerifierKey !== null) {
    throw new InvalidArgumentError(`Circuit '${circuitId}' is already defined for contract at address '${contractAddress}'`);
  }
  const signingKey = await getExistingSigningKey(providers.privateStateProvider, contractAddress);
  const unprovenTx = await createUnprovenLedger10InsertVerifierKeyTx(
    providers.zkConfigProvider,
    compiledContract,
    contractAddress,
    circuitId,
    newVk,
    contractState,
    signingKey,
    providers.walletProvider.getCoinPublicKey(),
    providers.config
  );
  const submitTxResult = await submitLedger10Payload(providers, { unprovenTx });
  if (submitTxResult.status !== SucceedEntirely) {
    throw new TxFailedError('insert-verifier-key', submitTxResult, { contractAddress, circuitId });
  }
  return { era: 'v10', public: submitTxResult };
};

/**
 * Constructs and submits a transaction that adds a new verifier key to the
 * blockchain for the given circuit ID at the given contract address.
 *
 * On any status but `SucceedEntirely` the update was not applied, unless the record holds another
 * fallible segment (the message then says it may have landed); see
 * `docs/guides/submitting-transactions-and-handling-failure.md`.
 *
 * @param providers The providers to use to manage the transaction lifecycle.
 * @param compiledContract The contract the circuit belongs to.
 * @param contractAddress The address of the contract containing the circuit for which
 *                        the verifier key should be inserted.
 * @param circuitId The circuit for which the verifier key should be inserted.
 * @param newVk The new verifier key for the circuit.
 *
 * @returns A promise that resolves with the finalized transaction data under `public`, tagged
 *          with the pipeline's `era`, or rejects if an error occurs along the way.
 *
 * @throws {TxFailedError} When the chain records the update with a non-success status; the update
 *         was not applied. Raised by both eras; `record.era` tells which.
 * @throws {EraMismatchError} with reason `'ledger8-maintenance-on-ledger9-network'` When a ledger 8 artifact is used after the fork.
 * @throws {Ledger8SigningKeyError} with reason `'unavailable'` When the ledger 8 overload finds no usable key.
 * @throws {MaintenanceAuthorityMismatchError} When the ledger 8 overload holds a key that is not
 *         the contract's maintenance authority. Raised before anything is proven.
 * @throws {InvalidArgumentError} When the circuit's verifier key slot already holds a key, or the
 *         ledger 8 artifact declares no such circuit. Raised before anything is composed.
 *
 * TODO: rotate verifier keys automatically through the ZK config provider (store key versions).
 */
export async function submitInsertVerifierKeyTx<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  compiledContract: C,
  contractAddress: ContractAddress,
  circuitId: Ledger8CircuitId<C>,
  newVk: VerifierKey
): Promise<Ledger8FinalizedMaintenanceTxData>;
export async function submitInsertVerifierKeyTx<C extends Contract.Any>(
  providers: ContainerContractProviders,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress,
  circuitId: Contract.ProvableCircuitId<C>,
  newVk: VerifierKey
): Promise<Ledger9FinalizedMaintenanceTxData | Ledger10FinalizedMaintenanceTxData>;
export async function submitInsertVerifierKeyTx<C extends Contract.Any>(
  providers: Omit<ContainerContractProviders, 'contractModuleProvider'>,
  compiledContract: CompiledContract.CompiledContract<C, any> | Ledger8Contract, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress,
  circuitId: Contract.ProvableCircuitId<C> | string,
  newVk: VerifierKey
): Promise<Ledger9FinalizedMaintenanceTxData | Ledger10FinalizedMaintenanceTxData | Ledger8FinalizedMaintenanceTxData> {
  assertValidMidnightConfig(providers.config);
  const request = await resolveContractEraRequest(compiledContract, providers.zkConfigProvider);
  switch (request.era) {
    case 'v8':
      return ledger8InsertVerifierKeyFlow(providers, request.compiledContract, contractAddress, circuitId, newVk);
    case 'v9':
      return ledger9InsertVerifierKeyFlow(providers, request.compiledContract, contractAddress, circuitId, newVk);
    case 'v10':
      return ledger10InsertVerifierKeyFlow(providers, request.compiledContract, contractAddress, circuitId, newVk);
    default:
      return assertNever(request, 'submitInsertVerifierKeyTx');
  }
}
