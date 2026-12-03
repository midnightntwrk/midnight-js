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

import type { ContractAddress, SigningKey } from '@midnightntwrk/midnight-js-protocol/v9';
import type { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import { assertIsContractAddress, assertNever, assertValidMidnightConfig } from '@midnightntwrk/midnight-js-utils';

import { type Ledger9ContractProviders } from '../contract-providers';
import { TxFailedError } from '../errors';
import { resolveContractEraRequest } from '../internal/era';
import { submitLedger8MaintenanceTx } from '../internal/ledger8-entry';
import { getExistingSigningKey, queryExistingContractState } from '../internal/required-reads';
import type {
  Ledger8CircuitId,
  Ledger8Contract,
  Ledger8ContractProviders,
  Ledger8FinalizedMaintenanceTxData
} from '../ledger8-contract';
import { submitLedger9Payload } from '../submit-tx';
import type { Ledger9FinalizedMaintenanceTxData } from '../tx-model';
import { createUnprovenReplaceAuthorityTx } from './unproven-tx';

const ledger8ReplaceAuthorityFlow = async (
  providers: Ledger9ContractProviders,
  compiledContract: Ledger8Contract,
  contractAddress: ContractAddress,
  newAuthority: SigningKey
): Promise<Ledger8FinalizedMaintenanceTxData> => ({
  era: 'v8',
  public: await submitLedger8MaintenanceTx(providers, {
    contract: compiledContract,
    contractAddress,
    update: { kind: 'replace-authority', newSigningKey: newAuthority }
  })
});

const ledger9ReplaceAuthorityFlow = async <C extends Contract.Any>(
  providers: Ledger9ContractProviders,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress,
  newAuthority: SigningKey
): Promise<Ledger9FinalizedMaintenanceTxData> => {
  assertIsContractAddress(contractAddress);
  const contractState = await queryExistingContractState(providers.publicDataProvider, contractAddress);
  const currentAuthority = await getExistingSigningKey(providers.privateStateProvider, contractAddress);
  const unprovenTx = await createUnprovenReplaceAuthorityTx(
    providers.zkConfigProvider,
    compiledContract,
    contractAddress,
    newAuthority,
    contractState,
    currentAuthority,
    providers.walletProvider.getCoinPublicKey(),
    providers.config
  );
  const submitTxResult = await submitLedger9Payload(providers, { unprovenTx });
  if (submitTxResult.status !== SucceedEntirely) {
    throw new TxFailedError('replace-authority', submitTxResult, { contractAddress, signingKey: newAuthority });
  }
  // TODO: What if machine crashes right before the following set executes? How to recover?
  //       Likely will need a history of pending transactions.
  await providers.privateStateProvider.setSigningKey(contractAddress, newAuthority);
  return { era: 'v9', public: submitTxResult };
};

/**
 * Constructs and submits a transaction that replaces the maintenance
 * authority stored on the blockchain for this contract. After the transaction is
 * finalized, the current signing key stored in the given private state provider
 * is overwritten with the given new authority key.
 *
 * ## Transaction Execution Phases
 *
 * Midnight transactions execute in two phases:
 * 1. **Guaranteed phase**: If failure occurs, the transaction is NOT included in the blockchain
 * 2. **Fallible phase**: If failure occurs, the transaction IS recorded on-chain as a partial success
 *
 * ## Failure Behavior
 *
 * **Guaranteed Phase Failure:**
 * - Transaction is rejected and not included in the blockchain
 * - `TxFailedError` is thrown with transaction data
 * - Signing key in private state provider is NOT updated (remains as current authority)
 * - Contract authority on-chain remains unchanged
 *
 * **Fallible Phase Failure:**
 * - Transaction is recorded on-chain with non-`SucceedEntirely` status
 * - `TxFailedError` is thrown with transaction data
 * - Signing key in private state provider is NOT updated (remains as current authority)
 * - Contract authority on-chain remains unchanged: maintenance runs in the fallible phase, unless the record holds another fallible segment; then the message says it may have landed
 * - Transaction appears in blockchain history as partial success
 *
 * @param providers The providers to use to manage the transaction lifecycle.
 * @param compiledContract The contract whose maintenance authority should be replaced.
 * @param contractAddress The address of the contract for which the maintenance
 *                        authority should be updated.
 *
 * @returns A function that takes the signing key of the new contract maintenance authority and
 *          resolves with the finalized transaction data under `public`, tagged with the pipeline's
 *          `era`, or rejects if an error occurs along the way.
 *
 * @throws {TxFailedError} When transaction fails in either guaranteed or fallible phase.
 *         The error contains the finalized transaction data for debugging. Raised by both eras;
 *         `record.era` tells which. The error carries the new key as `signingKey`.
 * @throws {EraMismatchError} with reason `'ledger8-maintenance-on-ledger9-network'` When a ledger 8 artifact is used after the fork.
 * @throws {Ledger8SigningKeyError} with reason `'unusable'` When the ledger 8 overload is given a new key that era
 *         cannot sign with. Raised before anything is composed.
 * @throws {Ledger8SigningKeyError} with reason `'unavailable'` When the ledger 8 overload finds no usable current key.
 * @throws {MaintenanceAuthorityMismatchError} When the ledger 8 overload holds a key that is not
 *         the contract's maintenance authority. Raised before anything is proven.
 * @throws {Ledger8NotStoredError} with operation `'replace-authority'` When a ledger 8 replacement was confirmed and the
 *         store then refused the new key. It carries the key.
 * @throws {Ledger8UnconfirmedError} with operation `'replace-authority'` When a ledger 8 replacement was submitted but
 *         whether it landed could not be confirmed. It carries the new key, which was not stored.
 *
 * TODO: There are at least three options we should support in the future:
 *       1. Replace authority and maintain key (current).
 *       2. Replace authority and do not maintain key.
 *       3. Add additional authorities and maintain original key.
 */
export function submitReplaceAuthorityTx<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  compiledContract: C,
  contractAddress: ContractAddress
): (newAuthority: SigningKey) => Promise<Ledger8FinalizedMaintenanceTxData>;
export function submitReplaceAuthorityTx<C extends Contract.Any>(
  providers: Ledger9ContractProviders,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress
): (newAuthority: SigningKey) => Promise<Ledger9FinalizedMaintenanceTxData>;
export function submitReplaceAuthorityTx<C extends Contract.Any>(
  providers: Ledger9ContractProviders,
  compiledContract: CompiledContract.CompiledContract<C, any> | Ledger8Contract, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress
): (newAuthority: SigningKey) => Promise<Ledger9FinalizedMaintenanceTxData | Ledger8FinalizedMaintenanceTxData> {
  return async (newAuthority: SigningKey): Promise<Ledger9FinalizedMaintenanceTxData | Ledger8FinalizedMaintenanceTxData> => {
    assertValidMidnightConfig(providers.config);
    const request = await resolveContractEraRequest(compiledContract, providers.zkConfigProvider);
    switch (request.era) {
      case 'v8':
        return ledger8ReplaceAuthorityFlow(providers, request.compiledContract, contractAddress, newAuthority);
      case 'v9':
        return ledger9ReplaceAuthorityFlow(providers, request.compiledContract, contractAddress, newAuthority);
      default:
        return assertNever(request, 'submitReplaceAuthorityTx');
    }
  };
}
