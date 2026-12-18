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
import { sampleSigningKey, type SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { PrivateStateId } from '@midnightntwrk/midnight-js-types';
import { assertNever, assertValidMidnightConfig } from '@midnightntwrk/midnight-js-utils';

import type { Ledger9ContractConstructorOptionsWithArguments, Ledger10ContractConstructorOptionsWithArguments } from './call-constructor';
import { type Ledger9ContractProviders, type Ledger10ContractProviders } from './contract-providers';
import type { Ledger9FoundContract, Ledger10FoundContract } from './find-deployed-contract';
import {
  createCircuitMaintenanceTxInterfaces,
  createContractMaintenanceTxInterface
} from './governance/tx-interfaces';
import { resolveEraRequest } from './internal/era';
import { deployLedger8Contract, toLedger8DeployEntryOptions } from './internal/ledger8-entry';
import { assertDeployPrivateStatePairing } from './internal/private-state-pairing';
import {
  type AnyLedger8DeployContractOptions,
  type AnyLedger8DeployedContract,
  type Ledger8CircuitId,
  type Ledger8Contract,
  type Ledger8ContractProviders,
  type Ledger8DeployContractOptions,
  type Ledger8DeployedContract
} from './ledger8-contract';
import {
  type Ledger9DeployTxOptions,
  submitLedger9DeployTx,
  submitLedger10DeployTx
} from './submit-deploy-tx';
import { createCircuitCallTxInterface, createLedger8CircuitCallTxInterface } from './tx-interfaces';
import type { Ledger9FinalizedDeployTxData, Ledger10FinalizedDeployTxData } from './tx-model';

/**
 * What both {@link deployContract} option variants carry, and nothing either variant
 * decides. Identical to {@link Ledger9ContractConstructorOptionsWithArguments} except
 * the `signingKey` is now optional, since {@link deployContract} will generate a
 * fresh signing key in the event that `signingKey` is undefined.
 *
 * The two variants are siblings over this type; see {@link OverloadTyping}.
 */
export type Ledger9DeployContractOptionsShared<C extends Contract.Any> = Ledger9ContractConstructorOptionsWithArguments<C> & {
  /**
   * An optional mapping of {@link CoinPublicKey} to {@link EncPublicKey} that can be used to resolve encryption
   * keys for coins created in the contract constructor. This is useful in cases where the constructor creates
   * outputs to addresses that don't belong to the current user.
   */
  readonly additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>;

  /**
   * The signing key to add as the to-be-deployed contract's maintenance authority.
   * If undefined, a new signing key is sampled and used as the CMA then stored
   * in the private state provider under the newly deployed contract's address.
   * Otherwise, the passed signing key is added as the CMA. The second case is
   * useful when you want to use the same CMA for two different contracts.
   */
  readonly signingKey?: SigningKey;
};

/**
 * The {@link deployContract} options variant for a contract whose private state is stored
 * NOWHERE: the constructor runs against `undefined` and nothing is written.
 *
 * The other variant is {@link Ledger9DeployContractOptionsWithPrivateState}.
 */
export type Ledger9DeployContractOptionsBase<C extends Contract.Any> = Ledger9DeployContractOptionsShared<C> & {
  /** Always `undefined` on this variant (see {@link OverloadTyping}). */
  readonly privateStateId?: never;
  /** Always `undefined` on this variant (see {@link OverloadTyping}). */
  readonly initialPrivateState?: never;
};

/**
 * {@link deployContract} options with information needed to store private states;
 * only used if the contract being deployed has a private state.
 *
 * Both members together or neither; see {@link PrivateStatePairing}.
 */
export type Ledger9DeployContractOptionsWithPrivateState<C extends Contract.Any> = Ledger9DeployContractOptionsShared<C> & {
  /**
   * An identifier for the private state of the contract being deployed.
   */
  readonly privateStateId: PrivateStateId;
  /**
   * The private state to run the circuit against.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
};

/**
 * Configuration for {@link deployContract}.
 */
export type Ledger9DeployContractOptions<C extends Contract.Any> =
  | Ledger9DeployContractOptionsBase<C>
  | Ledger9DeployContractOptionsWithPrivateState<C>;

/**
 * Interface for a contract that has been deployed to the blockchain.
 */
export interface Ledger9DeployedContract<C extends Contract.Any> extends Ledger9FoundContract<C> {
  /**
   * Data resulting from the deployment transaction that created this contract. The information in a
   * {@link deployTxData} contains additional private information that does not
   * exist in {@link Ledger9FoundContract.deployTxData} because certain private data is only available to
   * the deployer of a contract.
   */
  readonly deployTxData: Ledger9FinalizedDeployTxData<C>;
}

/**
 * Narrows on the id's KEY. Only reached after `assertDeployPrivateStatePairing`, so the key names
 * the variant and the id is defined.
 */
const namesPrivateState = <C extends Contract.Any>(
  options: Ledger9DeployContractOptions<C>
): options is Ledger9DeployContractOptionsWithPrivateState<C> => 'privateStateId' in options;

const createDeployTxOptions = <C extends Contract.Any>(
  deployContractOptions: Ledger9DeployContractOptions<C>
): Ledger9DeployTxOptions<C> => {
  const signingKey = deployContractOptions.signingKey ?? sampleSigningKey();

  if (!namesPrivateState(deployContractOptions)) {
    return { ...deployContractOptions, signingKey };
  }
  const { privateStateId } = deployContractOptions;
  // Returned through a local rather than as a literal, which is what lets this be CHECKED instead
  // of asserted. The checker computes the spread fine; what it refuses is a FRESH literal typed
  // against `Ledger9DeployTxOptions<C>` while `C` keeps that union's `args` conditional deferred. The
  // local is not contextually typed, so the same object passes on its own inferred type.
  const deployTxOptions = {
    ...deployContractOptions,
    signingKey,
    privateStateId,
    initialPrivateState: deployContractOptions.initialPrivateState
  };
  return deployTxOptions;
};

const ledger8DeployFlow = async <C extends Contract.Any>(
  providers: Ledger9ContractProviders<C>,
  options: AnyLedger8DeployContractOptions
): Promise<AnyLedger8DeployedContract> => {
  const deployTxData = await deployLedger8Contract(providers, toLedger8DeployEntryOptions(options));
  const { contractAddress } = deployTxData.public;
  return {
    era: 'v8',
    compiledContract: options.compiledContract,
    contractAddress,
    deployTxData,
    // Built AFTER the chain has recorded the deployment, so a handle a caller receives names an
    // address the chain actually holds a contract at.
    callTx: createLedger8CircuitCallTxInterface(
      providers,
      options.compiledContract,
      contractAddress,
      'privateStateId' in options ? options.privateStateId : undefined
    ),
    circuitMaintenanceTx: createCircuitMaintenanceTxInterfaces(providers, options.compiledContract, contractAddress),
    contractMaintenanceTx: createContractMaintenanceTxInterface(providers, options.compiledContract, contractAddress)
  };
};

const ledger9DeployFlow = async <C extends Contract.Any>(
  providers: Ledger9ContractProviders<C>,
  options: Ledger9DeployContractOptions<C>
): Promise<Ledger9DeployedContract<C>> => {
  const deployTxData = await submitLedger9DeployTx(providers, createDeployTxOptions(options));
  return {
    era: 'v9',
    compiledContract: options.compiledContract,
    contractAddress: deployTxData.public.contractAddress,
    deployTxData,
    callTx: createCircuitCallTxInterface(
      providers,
      options.compiledContract,
      deployTxData.public.contractAddress,
      'privateStateId' in options ? options.privateStateId : undefined
    ),
    circuitMaintenanceTx: createCircuitMaintenanceTxInterfaces(
      providers,
      options.compiledContract,
      deployTxData.public.contractAddress
    ),
    contractMaintenanceTx: createContractMaintenanceTxInterface(
      providers,
      options.compiledContract,
      deployTxData.public.contractAddress
    )
  };
};

/**
 * What both {@link deployContract} option variants carry, and nothing either variant
 * decides. Identical to {@link Ledger10ContractConstructorOptionsWithArguments} except
 * the `signingKey` is now optional, since {@link deployContract} will generate a
 * fresh signing key in the event that `signingKey` is undefined.
 *
 * The two variants are siblings over this type; see {@link OverloadTyping}.
 */
export type Ledger10DeployContractOptionsShared<C extends Contract.Any> = Ledger10ContractConstructorOptionsWithArguments<C> & {
  /**
   * An optional mapping of {@link CoinPublicKey} to {@link EncPublicKey} that can be used to resolve encryption
   * keys for coins created in the contract constructor. This is useful in cases where the constructor creates
   * outputs to addresses that don't belong to the current user.
   */
  readonly additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>;

  /**
   * The signing key to add as the to-be-deployed contract's maintenance authority.
   * If undefined, a new signing key is sampled and used as the CMA then stored
   * in the private state provider under the newly deployed contract's address.
   * Otherwise, the passed signing key is added as the CMA. The second case is
   * useful when you want to use the same CMA for two different contracts.
   */
  readonly signingKey?: SigningKey;
};
/**
 * The {@link deployContract} options variant for a contract whose private state is stored
 * NOWHERE: the constructor runs against `undefined` and nothing is written.
 *
 * The other variant is {@link Ledger10DeployContractOptionsWithPrivateState}.
 */
export type Ledger10DeployContractOptionsBase<C extends Contract.Any> = Ledger10DeployContractOptionsShared<C> & {
  /** Always `undefined` on this variant (see {@link OverloadTyping}). */
  readonly privateStateId?: never;
  /** Always `undefined` on this variant (see {@link OverloadTyping}). */
  readonly initialPrivateState?: never;
};
/**
 * {@link deployContract} options with information needed to store private states;
 * only used if the contract being deployed has a private state.
 *
 * Both members together or neither; see {@link PrivateStatePairing}.
 */
export type Ledger10DeployContractOptionsWithPrivateState<C extends Contract.Any> = Ledger10DeployContractOptionsShared<C> & {
  /**
   * An identifier for the private state of the contract being deployed.
   */
  readonly privateStateId: PrivateStateId;
  /**
   * The private state to run the circuit against.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
};
/**
 * Configuration for {@link deployContract}.
 */
export type Ledger10DeployContractOptions<C extends Contract.Any> =
  | Ledger10DeployContractOptionsBase<C>
  | Ledger10DeployContractOptionsWithPrivateState<C>;
/**
 * Interface for a contract that has been deployed to the blockchain.
 */
export interface Ledger10DeployedContract<C extends Contract.Any> extends Ledger10FoundContract<C> {
  /**
   * Data resulting from the deployment transaction that created this contract. The information in a
   * {@link deployTxData} contains additional private information that does not
   * exist in {@link Ledger10FoundContract.deployTxData} because certain private data is only available to
   * the deployer of a contract.
   */
  readonly deployTxData: Ledger10FinalizedDeployTxData<C>;
}
const ledger10DeployFlow = async <C extends Contract.Any>(
  providers: Ledger10ContractProviders<C>,
  options: Ledger10DeployContractOptions<C>
): Promise<Ledger10DeployedContract<C>> => {
  const deployTxData = await submitLedger10DeployTx(providers, createDeployTxOptions(options));
  return {
    era: 'v10',
    compiledContract: options.compiledContract,
    contractAddress: deployTxData.public.contractAddress,
    deployTxData,
    callTx: createCircuitCallTxInterface(
      providers,
      options.compiledContract,
      deployTxData.public.contractAddress,
      'privateStateId' in options ? options.privateStateId : undefined
    ),
    circuitMaintenanceTx: createCircuitMaintenanceTxInterfaces(
      providers,
      options.compiledContract,
      deployTxData.public.contractAddress
    ),
    contractMaintenanceTx: createContractMaintenanceTxInterface(
      providers,
      options.compiledContract,
      deployTxData.public.contractAddress
    )
  };
};

// Overload order is load-bearing, and every overload keeps its own TSDoc: see OverloadTyping.
/**
 * The ledger 8 overload. Accepts a contract produced by the PREVIOUS Compact toolchain, passed as
 * the raw contract instance rather than inside a `CompiledContract` container.
 *
 * Works only before the fork: after it, a ledger 8 artifact is refused with `EraMismatchError`
 * (reason `'ledger8-deploy-on-ledger9-network'`). Recompile with the current toolchain to deploy;
 * the ledger 8 artifact keeps working for calls against contracts deployed before the fork.
 *
 * A verifier key is registered for every entry point the artifact declares. The maintenance
 * authority is one key at threshold 1: `options.signingKey`, or a freshly sampled key. After the
 * chain records the deployment it is stored against the address through
 * `providers.privateStateProvider` and reported at `deployTxData.private.signingKey`. That store is
 * the only copy besides the returned handle: the key is not on chain, so losing it means the
 * contract can never be maintained.
 *
 * @see {@link OverloadTyping}
 * @see {@link KeepStatePipeline}
 */
export async function deployContract<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  options: Ledger8DeployContractOptions<C>
): Promise<Ledger8DeployedContract<C>>;

/**
 * Deploys a contract that declares no private state, so no private state id is required.
 */
export async function deployContract<C extends Contract<undefined>>(
  providers: Ledger9ContractProviders<C, Contract.ProvableCircuitId<C>, unknown>,
  options: Ledger9DeployContractOptionsBase<C>
): Promise<Ledger9DeployedContract<C> | Ledger10DeployedContract<C>>;

/**
 * Deploys a contract that declares private state, naming where to store the initial state.
 */
export async function deployContract<C extends Contract.Any>(
  providers: Ledger9ContractProviders<C>,
  options: Ledger9DeployContractOptionsWithPrivateState<C>
): Promise<Ledger9DeployedContract<C> | Ledger10DeployedContract<C>>;

/**
 * Creates and submits a contract deployment transaction. This function is the entry point for the transaction
 * construction workflow and is used to create a {@link Ledger9DeployedContract} instance.
 *
 * @param providers The providers used to manage the transaction lifecycle.
 * @param options Configuration.
 *
 * @throws TxFailedError If the chain records the deployment with a non-success status, in either era.
 *         It carries the contract address, the signing key and the constructor's private state on
 *         `privateState`, unstored. The contract was not deployed, unless the message says it may
 *         have landed.
 * @throws EraMismatchError With the reasons of the artifact era read (`'unwrapped-ledger9-contract'`,
 *         `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`), before
 *         anything is built. Only the ZK config provider is asked; any other failure of it propagates unchanged.
 * @throws EraMismatchError With reason `'ledger8-deploy-on-ledger9-network'`,
 *         `'ledger8-deploy-on-ledger10-network'` or `'ledger9-deploy-on-ledger10-network'` for an
 *         artifact of an era older than the head: a deploy has no earlier history to preserve, so
 *         only a current-era artifact may deploy. Raised before the constructor runs or any verifier
 *         key is fetched. The reason names the PAIR, and `detail` carries both eras.
 * @throws EraMismatchError With reason `'ledger9-artifact-on-ledger8-network'`,
 *         `'ledger10-artifact-on-ledger8-network'` or `'ledger10-artifact-on-ledger9-network'` for an
 *         artifact newer than the head, after one network version read and before the constructor runs.
 * @throws Ledger8SigningKeyError With reason `'unusable'` if a ledger 8 deploy is given a `signingKey`
 *         that is not a `schnorr` key of 64 hex characters, before anything is composed.
 * @throws Ledger8UnconfirmedError With operation `'deploy'` if what the chain did with a submitted
 *         ledger 8 deployment cannot be confirmed (the record is unreadable, or from an era the head
 *         it composed on cannot have recorded). Carries the signing key; the failure is on `cause`.
 * @throws Ledger9UnconfirmedError With operation `'deploy'` if a submitted post-fork deployment cannot
 *         be confirmed (the `submitTx` call failed, or the record could not be read). Carries the signing key
 *         and the constructor's private state; nothing is stored. Raised by the ledger 9 AND the ledger 10
 *         pipelines — its `Ledger9` name predates ledger 10; `era` on the result says which ran.
 * @throws Ledger9NotStoredError With operation `'deploy'` if a confirmed post-fork deployment could not
 *         be stored locally. Carries the signing key and the private state. Raised by both post-fork
 *         pipelines, as above.
 * @throws IncompleteDeployContractPrivateStateConfig If `privateStateId` is present without
 *         `initialPrivateState`, or `initialPrivateState` holds a value without `privateStateId`.
 *         Both eras, before any provider is touched.
 * @throws InvalidArgumentError If `privateStateId` is present with an undefined value. Both eras,
 *         before any provider is touched and ahead of the pairing refusal.
 * @see {@link PrivateStatePairing}
 */
export async function deployContract<C extends Contract.Any>(
  providers: Ledger9ContractProviders<C>,
  options: Ledger9DeployContractOptions<C> | AnyLedger8DeployContractOptions
): Promise<Ledger9DeployedContract<C> | Ledger10DeployedContract<C> | AnyLedger8DeployedContract> {
  assertValidMidnightConfig(providers.config);
  assertDeployPrivateStatePairing(options);
  const request = await resolveEraRequest<AnyLedger8DeployContractOptions, Ledger9DeployContractOptions<C>>(
    options,
    providers.zkConfigProvider
  );
  switch (request.era) {
    case 'v8':
      return ledger8DeployFlow(providers, request.options);
    case 'v9':
      return ledger9DeployFlow(providers, request.options);
    case 'v10':
      return ledger10DeployFlow(providers, request.options);
    default:
      return assertNever(request, 'deployContract');
  }
}
