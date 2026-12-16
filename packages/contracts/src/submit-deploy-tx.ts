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

import { type Ledger9ContractProviders, type Ledger10ContractProviders } from './contract-providers';
import { Ledger9NotStoredError, Ledger9UnconfirmedError, TxFailedError } from './errors';
import {
  assertEraCompatible,
  readHeadEra,
  requireLedger8Contract,
  requireLedger9Contract,
  requireLedger10Contract,
  resolveEraRequest
} from './internal/era';
import { deployLedger8Contract, toLedger8DeployEntryOptions } from './internal/ledger8-entry';
import { submitLedger9KeyedPayload, submitLedger10KeyedPayload } from './internal/ledger9-keyed-submit';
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
import type { Ledger9FinalizedDeployTxData, Ledger10FinalizedDeployTxData } from './tx-model';
import type {
  Ledger9DeployTxOptionsBase,
  Ledger9DeployTxOptionsWithPrivateStateId,
  Ledger10DeployTxOptionsBase,
  Ledger10DeployTxOptionsWithPrivateStateId
} from './unproven-deploy-tx';
import { createLedger9UnprovenDeployTx, createLedger10UnprovenDeployTx } from './unproven-deploy-tx';

/**
 * Providers necessary to submit a deployment transaction - all providers.
 */
export type SubmitDeployTxProviders<C extends Contract.Any> =
  | Ledger9ContractProviders<C, Contract.ProvableCircuitId<C>, unknown>
  | Ledger9ContractProviders<C>;

/**
 * Configuration for creating deploy transactions.
 */
export type Ledger10DeployTxOptions<C extends Contract.Any> = Ledger10DeployTxOptionsBase<C> | Ledger10DeployTxOptionsWithPrivateStateId<C>;
export async function submitLedger10DeployTx<C extends Contract<undefined>>(
  providers: Ledger10ContractProviders<C, Contract.ProvableCircuitId<C>, unknown>,
  options: Ledger10DeployTxOptionsBase<C>
): Promise<Ledger10FinalizedDeployTxData<C>>;
export async function submitLedger10DeployTx<C extends Contract.Any>(
  providers: Ledger10ContractProviders<C>,
  options: Ledger10DeployTxOptionsWithPrivateStateId<C>
): Promise<Ledger10FinalizedDeployTxData<C>>;
/**
 * Creates and submits a deploy transaction for the given contract. On any status but
 * `SucceedEntirely` nothing is stored, the constructor's private state is on the error as
 * `privateState`, and the contract was not deployed, unless the message says it may have landed;
 * see `docs/guides/submitting-transactions-and-handling-failure.md`.
 *
 * @param providers The providers used to manage the deploy lifecycle.
 * @param options Configuration.
 *
 * @returns A `Promise` that resolves with the finalized deployment transaction data;
 *          or rejects with an error if the deployment fails.
 *
 * @throws {EraMismatchError} With reason `'contract-era-unsupported'` for a ledger 8 contract, and
 *         `'ledger8-artifacts-in-ledger9-container'` for a ledger 10 container whose artifacts declare
 *         ledger 8, before anything else.
 * @throws {EraMismatchError} With reason `'ledger9-artifact-on-ledger8-network'` when the network is
 *         still on ledger 8. Raised after one network version read, before the constructor runs and
 *         before anything is proven.
 * @throws {UnknownProtocolVersionError} When the network version cannot be placed on the era timeline.
 *         A rejection of the network version read propagates unchanged.
 * @throws {TxFailedError} When the chain records the deployment with a non-success status. It
 *         carries the record, the contract address and the signing key; nothing is stored.
 * @throws {Ledger9UnconfirmedError} When the deployment was submitted but could not be confirmed (the
 *         `submitTx` call failed, or the record could not be read). It carries the signing key and the constructor's
 *         private state; nothing is stored.
 * @throws {Ledger9NotStoredError} When the deployment was confirmed but the store refused a write. The
 *         signing key is written first; the error carries it and the private state.
 * @throws {IncompleteDeployContractPrivateStateConfig} When `privateStateId` is present without
 *         `initialPrivateState`, or `initialPrivateState` holds a value without `privateStateId`.
 *         Raised before anything is built or submitted.
 * @throws {InvalidArgumentError} When `privateStateId` is present with an undefined value. Raised before anything
 *         is built or submitted, and ahead of the pairing refusal.
 *
 * @remarks
 * The returned {@link Ledger10FinalizedDeployTxData} is privacy-sensitive; see that type.
 */
export async function submitLedger10DeployTx<C extends Contract.Any>(
  providers: SubmitDeployTxProviders<C>,
  options: Ledger10DeployTxOptions<C>
): Promise<Ledger10FinalizedDeployTxData<C>> {
  await requireLedger10Contract(options.compiledContract, providers.zkConfigProvider, 'submitLedger10DeployTx');
  assertDeployPrivateStatePairing(options);
  assertValidMidnightConfig(providers.config);
  const { head } = await readHeadEra(providers.publicDataProvider);
  assertEraCompatible('v10', head, 'deploy');
  const unprovenDeployTxData = await createLedger10UnprovenDeployTx(providers, options);
  const { contractAddress } = unprovenDeployTxData.public;
  const { signingKey, initialPrivateState } = unprovenDeployTxData.private;
  const finalizedTxData = await submitLedger10KeyedPayload(
    providers,
    { unprovenTx: unprovenDeployTxData.private.unprovenTx },
    (cause) => new Ledger9UnconfirmedError('deploy', contractAddress, signingKey, cause, initialPrivateState)
  );
  if (finalizedTxData.status !== SucceedEntirely) {
    throw new TxFailedError('deploy', finalizedTxData, {
      contractAddress,
      signingKey,
      privateState: initialPrivateState
    });
  }
  try {
    await providers.privateStateProvider.setSigningKey(contractAddress, signingKey);
  } catch (error) {
    throw new Ledger9NotStoredError('deploy', contractAddress, signingKey, 'signing-key', error, initialPrivateState);
  }
  if ('privateStateId' in options) {
    try {
      await providers.privateStateProvider.forContract(contractAddress).set(options.privateStateId, initialPrivateState);
    } catch (error) {
      throw new Ledger9NotStoredError('deploy', contractAddress, signingKey, 'private-state', error, initialPrivateState);
    }
  }
  return {
    era: 'v10',
    private: unprovenDeployTxData.private,
    public: {
      ...finalizedTxData,
      ...unprovenDeployTxData.public
    }
  };
}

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
 * Creates and submits a deploy transaction for the given contract. On any status but
 * `SucceedEntirely` nothing is stored, the constructor's private state is on the error as
 * `privateState`, and the contract was not deployed, unless the message says it may have landed;
 * see `docs/guides/submitting-transactions-and-handling-failure.md`.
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
 * @throws {TxFailedError} When the chain records the deployment with a non-success status. It
 *         carries the record, the contract address and the signing key; nothing is stored.
 * @throws {Ledger9UnconfirmedError} When the deployment was submitted but could not be confirmed (the
 *         `submitTx` call failed, or the record could not be read). It carries the signing key and the constructor's
 *         private state; nothing is stored.
 * @throws {Ledger9NotStoredError} When the deployment was confirmed but the store refused a write. The
 *         signing key is written first; the error carries it and the private state.
 * @throws {IncompleteDeployContractPrivateStateConfig} When `privateStateId` is present without
 *         `initialPrivateState`, or `initialPrivateState` holds a value without `privateStateId`.
 *         Raised before anything is built or submitted.
 * @throws {InvalidArgumentError} When `privateStateId` is present with an undefined value. Raised before anything
 *         is built or submitted, and ahead of the pairing refusal.
 *
 * @remarks
 * The returned {@link Ledger9FinalizedDeployTxData} is privacy-sensitive; see that type.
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
  const { contractAddress } = unprovenDeployTxData.public;
  const { signingKey, initialPrivateState } = unprovenDeployTxData.private;
  const finalizedTxData = await submitLedger9KeyedPayload(
    providers,
    { unprovenTx: unprovenDeployTxData.private.unprovenTx },
    (cause) => new Ledger9UnconfirmedError('deploy', contractAddress, signingKey, cause, initialPrivateState)
  );
  if (finalizedTxData.status !== SucceedEntirely) {
    throw new TxFailedError('deploy', finalizedTxData, {
      contractAddress,
      signingKey,
      privateState: initialPrivateState
    });
  }
  try {
    await providers.privateStateProvider.setSigningKey(contractAddress, signingKey);
  } catch (error) {
    throw new Ledger9NotStoredError('deploy', contractAddress, signingKey, 'signing-key', error, initialPrivateState);
  }
  if ('privateStateId' in options) {
    try {
      await providers.privateStateProvider.forContract(contractAddress).set(options.privateStateId, initialPrivateState);
    } catch (error) {
      throw new Ledger9NotStoredError('deploy', contractAddress, signingKey, 'private-state', error, initialPrivateState);
    }
  }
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
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`. Any other failure
 *         of the ZK config provider propagates unchanged.
 * @throws EraMismatchError with reason `'ledger9-artifact-on-ledger8-network'` for a ledger 9 contract
 *         deployed before the fork, before anything is proven.
 */
export async function submitDeployTx<C extends Contract.Any>(
  providers: SubmitDeployTxProviders<C>,
  options: Ledger9DeployTxOptions<C> | AnyLedger8DeployContractOptions
): Promise<Ledger9FinalizedDeployTxData<C> | Ledger10FinalizedDeployTxData<C> | AnyLedger8FinalizedDeployTxData> {
  assertDeployPrivateStatePairing(options);
  const request = await resolveEraRequest<AnyLedger8DeployContractOptions, Ledger9DeployTxOptions<C>>(
    options,
    providers.zkConfigProvider
  );
  switch (request.era) {
    case 'v9':
      return submitLedger9DeployTx(providers, request.options);
    case 'v10':
      return submitLedger10DeployTx(providers, request.options);
    case 'v8':
      return deployLedger8Contract(providers, toLedger8DeployEntryOptions(request.options));
    default:
      return assertNever(request, 'submitDeployTx');
  }
}
