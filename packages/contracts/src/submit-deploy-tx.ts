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

import { type Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import { assertNever, assertValidMidnightConfig } from '@midnightntwrk/midnight-js-utils';

import { type Ledger9ContractProviders } from './contract-providers';
import { TxFailedError } from './errors';
import {
  assertEraCompatible,
  readHeadEra,
  requireLedger8Contract,
  requireLedger9Contract,
  resolveEraRequest
} from './internal/era';
import { deployLedger8Contract, toLedger8DeployEntryOptions } from './internal/ledger8-entry';
import { assertDeployPrivateStatePairing } from './internal/private-state-pairing';
import type {
  AnyLedger8DeployContractOptions,
  AnyLedger8FinalizedDeployTxData,
  Ledger8CircuitId,
  Ledger8Contract,
  Ledger8ContractProviders,
  Ledger8DeployContractOptions,
  Ledger8FinalizedDeployTxData
} from './ledger8-contract';
import { submitLedger9Payload } from './submit-tx';
import type { Ledger9FinalizedDeployTxData } from './tx-model';
import type { Ledger9DeployTxOptionsBase, Ledger9DeployTxOptionsWithPrivateStateId } from './unproven-deploy-tx';
import { createLedger9UnprovenDeployTx } from './unproven-deploy-tx';

/**
 * Providers necessary to submit a deployment transaction - all providers.
 */
export type SubmitDeployTxProviders<C extends Contract.Any> =
  | Ledger9ContractProviders<C, Contract.ProvableCircuitId<C>, unknown>
  | Ledger9ContractProviders<C>;

/**
 * Configuration for creating deploy transactions.
 */
export type Ledger9DeployTxOptions<C extends Contract.Any> = Ledger9DeployTxOptionsBase<C> | Ledger9DeployTxOptionsWithPrivateStateId<C>;

export async function submitLedger9DeployTx<C extends Contract<undefined>>(
  providers: Ledger9ContractProviders<C, Contract.ProvableCircuitId<C>, unknown>,
  options: Ledger9DeployTxOptionsBase<C>
): Promise<Ledger9FinalizedDeployTxData<C>>;

export async function submitLedger9DeployTx<C extends Contract.Any>(
  providers: Ledger9ContractProviders<C>,
  options: Ledger9DeployTxOptionsWithPrivateStateId<C>
): Promise<Ledger9FinalizedDeployTxData<C>>;

/**
 * Creates and submits a deploy transaction for the given contract.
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
 * - Private state (if `privateStateId` provided) is NOT stored
 * - Contract signing key is NOT stored in private state provider
 * - Contract is NOT deployed
 *
 * **Fallible Phase Failure:**
 * - Transaction is recorded on-chain with non-`SucceedEntirely` status
 * - `TxFailedError` is thrown with transaction data
 * - Private state (if `privateStateId` provided) is NOT stored
 * - Contract signing key is NOT stored in private state provider
 * - The constructor's private state is on the error as `privateState`
 * - Transaction appears in blockchain history as partial success
 * - Contract is NOT deployed: deployment runs in the fallible phase, unless the record holds another fallible segment; then the message says it may have landed
 *
 * @param providers The providers used to manage the deploy lifecycle.
 * @param options Configuration.
 *
 * @returns A `Promise` that resolves with the finalized deployment transaction data;
 *          or rejects with an error if the deployment fails.
 *
 * @throws {EraMismatchError} With reason `'contract-era-unsupported'` for a ledger 8 contract, and
 *         `'ledger8-artifacts-in-ledger9-container'` for a ledger 9 container whose artifacts declare
 *         ledger 8, before anything else.
 * @throws {EraMismatchError} With reason `'ledger9-artifact-on-ledger8-network'` when the network is
 *         still on ledger 8. Raised after one network version read, before the constructor runs and
 *         before anything is proven.
 * @throws {UnknownProtocolVersionError} When the network version cannot be placed on the era timeline.
 *         A rejection of the network version read propagates unchanged.
 * @throws {TxFailedError} When transaction fails in either guaranteed or fallible phase.
 *         The error contains the finalized transaction data for debugging.
 * @throws {IncompleteDeployContractPrivateStateConfig} When `privateStateId` is present without
 *         `initialPrivateState`, or `initialPrivateState` holds a value without `privateStateId`.
 *         Raised before anything is built or submitted.
 * @throws {InvalidArgumentError} When `privateStateId` is present with an undefined value. Raised before anything
 *         is built or submitted, and ahead of the pairing refusal.
 *
 * @remarks
 * The returned {@link Ledger9FinalizedDeployTxData} is privacy-sensitive and carries
 * the unproven transaction, signing key, and initial private state. See that
 * type for handling guidance before logging, serializing, or transmitting the
 * result.
 */
export async function submitLedger9DeployTx<C extends Contract.Any>(
  providers: SubmitDeployTxProviders<C>,
  options: Ledger9DeployTxOptions<C>
): Promise<Ledger9FinalizedDeployTxData<C>> {
  await requireLedger9Contract(options.compiledContract, providers.zkConfigProvider, 'submitLedger9DeployTx');
  assertDeployPrivateStatePairing(options);
  assertValidMidnightConfig(providers.config);
  const { head } = await readHeadEra(providers.publicDataProvider);
  assertEraCompatible('v9', head, 'deploy');
  const unprovenDeployTxData = await createLedger9UnprovenDeployTx(providers, options);
  const finalizedTxData = await submitLedger9Payload(providers, {
    unprovenTx: unprovenDeployTxData.private.unprovenTx
  });
  if (finalizedTxData.status !== SucceedEntirely) {
    throw new TxFailedError('deploy', finalizedTxData, {
      contractAddress: unprovenDeployTxData.public.contractAddress,
      signingKey: unprovenDeployTxData.private.signingKey,
      privateState: unprovenDeployTxData.private.initialPrivateState
    });
  }
  if ('privateStateId' in options) {
    await providers.privateStateProvider
      .forContract(unprovenDeployTxData.public.contractAddress)
      .set(options.privateStateId, unprovenDeployTxData.private.initialPrivateState);
  }
  await providers.privateStateProvider.setSigningKey(
    unprovenDeployTxData.public.contractAddress,
    unprovenDeployTxData.private.signingKey
  );
  return {
    era: 'v9',
    private: unprovenDeployTxData.private,
    public: {
      ...finalizedTxData,
      ...unprovenDeployTxData.public
    }
  };
}

export async function submitLedger8DeployTx<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  options: Ledger8DeployContractOptions<C>
): Promise<Ledger8FinalizedDeployTxData<C>>;

/**
 * Creates and submits a deploy transaction for a ledger 8 contract, waits for the chain to record
 * it, and only then stores the signing key and, when `privateStateId` is given, the private state
 * the constructor produced. Works only before the fork.
 *
 * @param providers The providers used to deploy the contract.
 * @param options Configuration.
 *
 * @returns The finalized deploy data, including the minted contract address and the signing key now
 *          stored against it.
 *
 * @throws InvalidArgumentError If `privateStateId` is present with an undefined value, or the
 *         config is invalid. Raised before any provider is touched.
 * @throws IncompleteDeployContractPrivateStateConfig If `privateStateId` and `initialPrivateState`
 *         are not given together. Raised before any provider is touched.
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a contract whose artifacts
 *         do not declare ledger 8, and with reason `'ledger8-deploy-on-ledger9-network'` after the
 *         fork, before the constructor runs.
 * @throws Ledger8SigningKeyError with reason `'unusable'` If `signingKey` is not a `schnorr` key of
 *         64 hex characters.
 * @throws TxFailedError If the node recorded a non-success status. Nothing is stored.
 * @throws Ledger8UnconfirmedError, Ledger8NotStoredError If the deploy may have landed but could not
 *         be confirmed or stored. Both carry the signing key.
 *
 * @remarks
 * The returned {@link Ledger8FinalizedDeployTxData} is privacy-sensitive: it carries the signing key
 * and the private state.
 */
export async function submitLedger8DeployTx(
  providers: Ledger8ContractProviders<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>,
  options: AnyLedger8DeployContractOptions
): Promise<AnyLedger8FinalizedDeployTxData> {
  assertValidMidnightConfig(providers.config);
  assertDeployPrivateStatePairing(options);
  await requireLedger8Contract(options.compiledContract, providers.zkConfigProvider, 'submitLedger8DeployTx');
  return deployLedger8Contract(providers, toLedger8DeployEntryOptions(options));
}

export async function submitDeployTx<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  options: Ledger8DeployContractOptions<C>
): Promise<Ledger8FinalizedDeployTxData<C>>;

export async function submitDeployTx<C extends Contract<undefined>>(
  providers: Ledger9ContractProviders<C, Contract.ProvableCircuitId<C>, unknown>,
  options: Ledger9DeployTxOptionsBase<C>
): Promise<Ledger9FinalizedDeployTxData<C>>;

export async function submitDeployTx<C extends Contract.Any>(
  providers: Ledger9ContractProviders<C>,
  options: Ledger9DeployTxOptionsWithPrivateStateId<C>
): Promise<Ledger9FinalizedDeployTxData<C>>;

/**
 * Creates and submits a deploy transaction for a contract of the era its artifacts declare. A
 * ledger 9 contract runs {@link submitLedger9DeployTx}, a ledger 8 contract {@link submitLedger8DeployTx};
 * their documentation covers the parameters and the privacy-sensitive result.
 *
 * @throws IncompleteDeployContractPrivateStateConfig If `privateStateId` and `initialPrivateState`
 *         are not given together. Raised before any provider is touched.
 * @throws InvalidArgumentError If `privateStateId` is given as `undefined` or `null`. Raised before
 *         any provider is touched.
 *
 * @throws EraMismatchError with the reasons of the artifact era read: `'unwrapped-ledger9-contract'`,
 *         `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`. A failure of the
 *         ZK config provider propagates unchanged.
 * @throws EraMismatchError with reason `'ledger9-artifact-on-ledger8-network'` for a ledger 9 contract
 *         deployed before the fork, before anything is proven.
 */
export async function submitDeployTx<C extends Contract.Any>(
  providers: SubmitDeployTxProviders<C>,
  options: Ledger9DeployTxOptions<C> | AnyLedger8DeployContractOptions
): Promise<Ledger9FinalizedDeployTxData<C> | AnyLedger8FinalizedDeployTxData> {
  assertDeployPrivateStatePairing(options);
  const request = await resolveEraRequest<AnyLedger8DeployContractOptions, Ledger9DeployTxOptions<C>>(
    options,
    providers.zkConfigProvider
  );
  switch (request.era) {
    case 'v9':
      return submitLedger9DeployTx(providers, request.options);
    case 'v8':
      return deployLedger8Contract(providers, toLedger8DeployEntryOptions(request.options));
    default:
      return assertNever(request, 'submitDeployTx');
  }
}
