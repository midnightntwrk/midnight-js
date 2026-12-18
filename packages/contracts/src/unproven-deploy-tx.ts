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

import { ContractExecutionError } from '@midnightntwrk/midnight-js-protocol/errors';
import type { EncPublicKey } from '@midnightntwrk/midnight-js-protocol/v9';
import { ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import type { CoinPublicKey,SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { EncPublicKey as EncPublicKey10 } from '@midnightntwrk/midnight-js-protocol/v10';
import { ContractExecutable as ContractExecutable10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-js';
import type { SigningKey as SigningKey10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import {
  exitResultOrError,
  LedgerTransaction,
  makeLedger9ContractExecutableRuntime,
  makeLedger10ContractExecutableRuntime,
  type MidnightConfig,
  type PrivateStateId,
  SerializedContractState,
  type ZKConfigProvider
} from '@midnightntwrk/midnight-js-types';
import { assertNever, assertValidMidnightConfig, parseCoinPublicKeyToHex } from '@midnightntwrk/midnight-js-utils';

import type { Ledger9ContractConstructorOptionsWithArguments, Ledger10ContractConstructorOptionsWithArguments } from './call-constructor';
import { type Ledger9ContractProviders, type Ledger10ContractProviders } from './contract-providers';
import { isEffectContractError } from './errors';
import { requireLedger8Contract, requireLedger9Contract, requireLedger10Contract, resolveEraRequest } from './internal/era';
import {
  assertLedger8TransactionProviders,
  buildLedger8DeployTx,
  buildLedger8DeployTxFromVerifierKeys,
  toLedger8DeployEntryOptions,
  toLedger8UnsubmittedDeployTxData
} from './internal/ledger8-entry';
import { createEncryptionPublicKeyResolver, createUnprovenLedgerDeployTx, zswapStateToNewCoins } from './internal/utils';
import { createUnprovenLedgerDeployTx as createUnprovenLedgerDeployTx10 } from './internal/utils/ledger10-utils';
import {
  createEncryptionPublicKeyResolver as createEncryptionPublicKeyResolver10,
  zswapStateToNewCoins as zswapStateToNewCoins10
} from './internal/utils/zswap10-utils';
import type {
  AnyLedger8UnprovenDeployTxOptions,
  AnyLedger8UnsubmittedDeployTxData,
  Ledger8CircuitId,
  Ledger8Contract,
  Ledger8ContractProviders,
  Ledger8UnprovenDeployTxOptions,
  Ledger8UnsubmittedDeployTxData
} from './ledger8-contract';
import type { Ledger9UnsubmittedDeployTxData, Ledger10UnsubmittedDeployTxData } from './tx-model';

/**
 * Base type for deploy transaction configuration.
 */
export type Ledger9DeployTxOptionsBase<C extends Contract.Any> = Ledger9ContractConstructorOptionsWithArguments<C> & {
  /**
   * An optional mapping of {@link CoinPublicKey} to {@link EncPublicKey} that can be used to resolve encryption
   * keys for coins created in the contract constructor. This is useful in cases where the constructor creates
   * outputs to addresses that don't belong to the current user.
   */
  readonly additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>;

  /**
   * The signing key to add as the to-be-deployed contract's maintenance authority.
   */
  readonly signingKey: SigningKey;
};

/**
 * Configuration for creating deploy transactions for contracts with private state. This
 * configuration used as a base type for the {@link Ledger9DeployTxOptionsWithPrivateStateId} configuration.
 * It is also used directly as parameter to {@link createUnprovenDeployTx} which doesn't need
 * to save private state (and therefore doesn't need a private state ID) but does need to supply an
 * initial private state to run the contract constructor against.
 */
export type Ledger9DeployTxOptionsWithPrivateState<C extends Contract.Any> = Ledger9DeployTxOptionsBase<C> & {
  /**
   * The private state to run the contract constructor against.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
};

/**
 * Configuration for creating deploy transactions for contracts with private state. This
 * configuration is used when a deployment transaction is created and an initial private
 * state needs to be stored, as is the case in {@link submitDeployTx}.
 */
export type Ledger9DeployTxOptionsWithPrivateStateId<C extends Contract.Any> = Ledger9DeployTxOptionsWithPrivateState<C> & {
  /**
   * The identifier for the private state of the contract.
   */
  readonly privateStateId: PrivateStateId;
};

/**
 * Configuration for creating unproven deploy transactions.
 */
export type Ledger9UnprovenDeployTxOptions<C extends Contract.Any> = Ledger9DeployTxOptionsBase<C> | Ledger9DeployTxOptionsWithPrivateState<C>;

export function createLedger9UnprovenDeployTxFromVerifierKeys<C extends Contract<undefined>>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger9DeployTxOptionsBase<C>,
  encryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<Ledger9UnsubmittedDeployTxData<C>>;

export function createLedger9UnprovenDeployTxFromVerifierKeys<C extends Contract.Any>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger9DeployTxOptionsWithPrivateState<C>,
  encryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<Ledger9UnsubmittedDeployTxData<C>>;

/**
 * Calls a contract constructor and creates an unbalanced, unproven, unsubmitted, deploy transaction
 * from the constructor results.
 *
 * @param zkConfigProvider Supplies the verifier keys for the contract being deployed.
 * @param coinPublicKey The Zswap coin public key of the current user.
 * @param options Configuration.
 * @param encryptionPublicKey The Zswap encryption public key of the current user.
 * @param config The network the transaction is built for and how long it stays valid, normally `providers.config`.
 * @returns Data produced by the contract constructor call and an unproven deployment transaction
 *          assembled from the contract constructor result.
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a ledger 8 contract, and
 *         `'ledger8-artifacts-in-ledger9-container'` for a ledger 9 container whose artifacts declare
 *         ledger 8, before anything else.
 * @throws ConfigurationError If `config` is missing; InvalidArgumentError if its `networkId` is
 *         not a non-empty string without surrounding whitespace, or `ttlSeconds` is not a positive
 *         whole number that fits a `Date` (see ADR 0016).
 *
 * @remarks
 * The returned {@link Ledger9UnsubmittedDeployTxData} is privacy-sensitive; see that type.
 */
export async function createLedger9UnprovenDeployTxFromVerifierKeys<C extends Contract.Any>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger9UnprovenDeployTxOptions<C>,
  encryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<Ledger9UnsubmittedDeployTxData<C>> {
  await requireLedger9Contract(options.compiledContract, zkConfigProvider, 'createLedger9UnprovenDeployTxFromVerifierKeys');
  assertValidMidnightConfig(config, 'config');
  const contractExec = ContractExecutable.make(options.compiledContract);
  const contractRuntime = makeLedger9ContractExecutableRuntime(zkConfigProvider, {
    coinPublicKey: coinPublicKey,
    signingKey: options.signingKey
  });
  const initialPrivateState = 'initialPrivateState' in options ? options.initialPrivateState : undefined;
  const args = ('args' in options ? options.args : []) as Contract.InitializeParameters<C>;
  const exitResult = await contractRuntime.runPromiseExit(contractExec.initialize(initialPrivateState, ...args));
  try {
    const {
      public: { contractState },
      private: {
        privateState,
        signingKey,
        zswapLocalState
      }
    } = exitResultOrError(exitResult);
    const resolver = createEncryptionPublicKeyResolver(
      config.networkId,
      coinPublicKey,
      encryptionPublicKey,
      options.additionalCoinEncPublicKeyMappings
    );
    const [contractAddress, initialContractState, ledgerTx] = createUnprovenLedgerDeployTx(
      contractState,
      zswapLocalState,
      resolver,
      config
    );

    return {
      era: 'v9',
      public: {
        contractAddress,
        initialContractState: SerializedContractState.fromBytes('v9', initialContractState.serialize())
      },
      private: {
        // Compact.js returns the maintenance-authority key as a structured `SigningKey` ({ tag, value }),
        // which already carries its signature scheme, so it is threaded through unchanged.
        signingKey,
        initialPrivateState: privateState,
        initialZswapState: zswapLocalState,
        unprovenTx: LedgerTransaction.seal('v9', 'Unproven', ledgerTx),
        newCoins: zswapStateToNewCoins(coinPublicKey, zswapLocalState)
      }
    };
  } catch (error: unknown) {
    if (!isEffectContractError(error)) throw error;
    if (error._tag !== 'ContractRuntimeError' && error._tag !== 'ContractConfigurationError') throw error;
    if (error.cause.name !== 'CompactError') throw error;
    throw new ContractExecutionError(error.cause.message, { cause: error });
  }
}

/**
 * Providers needed to create an unproven deployment transactions, just the ZK artifact
 * provider and a wallet.
 */
export type Ledger9UnprovenDeployTxProviders<C extends Contract.Any> = Pick<
  Ledger9ContractProviders<C>,
  'zkConfigProvider' | 'walletProvider' | 'config'
>;

export async function createLedger9UnprovenDeployTx<C extends Contract<undefined>>(
  providers: Ledger9UnprovenDeployTxProviders<C>,
  options: Ledger9DeployTxOptionsBase<C>
): Promise<Ledger9UnsubmittedDeployTxData<C>>;

export async function createLedger9UnprovenDeployTx<C extends Contract.Any>(
  providers: Ledger9UnprovenDeployTxProviders<C>,
  options: Ledger9DeployTxOptionsWithPrivateState<C>
): Promise<Ledger9UnsubmittedDeployTxData<C>>;

/**
 * Calls a contract constructor and creates an unbalanced, unproven, unsubmitted, deploy transaction
 * from the constructor results.
 *
 * @param providers The providers to use to create the deploy transaction.
 * @param options Configuration.
 *
 * @returns A promise that contains all data produced by the constructor call and an unproven
 *          transaction assembled from the constructor result.
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a ledger 8 contract, and
 *         `'ledger8-artifacts-in-ledger9-container'` for a ledger 9 container whose artifacts declare
 *         ledger 8, before anything else.
 * @throws ConfigurationError If `providers.config` is missing; InvalidArgumentError if its `networkId` is
 *         not a non-empty string without surrounding whitespace, or `ttlSeconds` is not a positive
 *         whole number that fits a `Date` (see ADR 0016).
 *
 * @remarks
 * The returned {@link Ledger9UnsubmittedDeployTxData} is privacy-sensitive; see that type.
 */
export async function createLedger9UnprovenDeployTx<C extends Contract.Any>(
  providers: Ledger9UnprovenDeployTxProviders<C>,
  options: Ledger9UnprovenDeployTxOptions<C>
): Promise<Ledger9UnsubmittedDeployTxData<C>> {
  await requireLedger9Contract(options.compiledContract, providers.zkConfigProvider, 'createLedger9UnprovenDeployTx');
  assertValidMidnightConfig(providers.config);
  return createLedger9UnprovenDeployTxFromVerifierKeys(
    providers.zkConfigProvider,
    parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId),
    options,
    providers.walletProvider.getEncryptionPublicKey(),
    providers.config
  );
}

/**
 * Base type for deploy transaction configuration.
 */
export type Ledger10DeployTxOptionsBase<C extends Contract.Any> = Ledger10ContractConstructorOptionsWithArguments<C> & {
  /**
   * An optional mapping of {@link CoinPublicKey} to {@link EncPublicKey10} that can be used to resolve encryption
   * keys for coins created in the contract constructor. This is useful in cases where the constructor creates
   * outputs to addresses that don't belong to the current user.
   */
  readonly additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey10>;

  /**
   * The signing key to add as the to-be-deployed contract's maintenance authority.
   */
  readonly signingKey: SigningKey10;
};
/**
 * Configuration for creating deploy transactions for contracts with private state. This
 * configuration used as a base type for the {@link Ledger10DeployTxOptionsWithPrivateStateId} configuration.
 * It is also used directly as parameter to {@link createUnprovenDeployTx} which doesn't need
 * to save private state (and therefore doesn't need a private state ID) but does need to supply an
 * initial private state to run the contract constructor against.
 */
export type Ledger10DeployTxOptionsWithPrivateState<C extends Contract.Any> = Ledger10DeployTxOptionsBase<C> & {
  /**
   * The private state to run the contract constructor against.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
};
/**
 * Configuration for creating deploy transactions for contracts with private state. This
 * configuration is used when a deployment transaction is created and an initial private
 * state needs to be stored, as is the case in {@link submitDeployTx}.
 */
export type Ledger10DeployTxOptionsWithPrivateStateId<C extends Contract.Any> = Ledger10DeployTxOptionsWithPrivateState<C> & {
  /**
   * The identifier for the private state of the contract.
   */
  readonly privateStateId: PrivateStateId;
};
/**
 * Configuration for creating unproven deploy transactions.
 */
export type Ledger10UnprovenDeployTxOptions<C extends Contract.Any> = Ledger10DeployTxOptionsBase<C> | Ledger10DeployTxOptionsWithPrivateState<C>;
export function createLedger10UnprovenDeployTxFromVerifierKeys<C extends Contract<undefined>>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger10DeployTxOptionsBase<C>,
  encryptionPublicKey: EncPublicKey10,
  config: MidnightConfig
): Promise<Ledger10UnsubmittedDeployTxData<C>>;
export function createLedger10UnprovenDeployTxFromVerifierKeys<C extends Contract.Any>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger10DeployTxOptionsWithPrivateState<C>,
  encryptionPublicKey: EncPublicKey10,
  config: MidnightConfig
): Promise<Ledger10UnsubmittedDeployTxData<C>>;
/**
 * Calls a contract constructor and creates an unbalanced, unproven, unsubmitted, deploy transaction
 * from the constructor results.
 *
 * @param zkConfigProvider Supplies the verifier keys for the contract being deployed.
 * @param coinPublicKey The Zswap coin public key of the current user.
 * @param options Configuration.
 * @param encryptionPublicKey The Zswap encryption public key of the current user.
 * @param config The network the transaction is built for and how long it stays valid, normally `providers.config`.
 * @returns Data produced by the contract constructor call and an unproven deployment transaction
 *          assembled from the contract constructor result.
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a ledger 8 contract, and
 *         `'ledger8-artifacts-in-ledger9-container'` for a ledger 10 container whose artifacts declare
 *         ledger 8, before anything else.
 * @throws ConfigurationError If `config` is missing; InvalidArgumentError if its `networkId` is
 *         not a non-empty string without surrounding whitespace, or `ttlSeconds` is not a positive
 *         whole number that fits a `Date` (see ADR 0016).
 *
 * @remarks
 * The returned {@link Ledger10UnsubmittedDeployTxData} is privacy-sensitive; see that type.
 */
export async function createLedger10UnprovenDeployTxFromVerifierKeys<C extends Contract.Any>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger10UnprovenDeployTxOptions<C>,
  encryptionPublicKey: EncPublicKey10,
  config: MidnightConfig
): Promise<Ledger10UnsubmittedDeployTxData<C>> {
  await requireLedger10Contract(options.compiledContract, zkConfigProvider, 'createLedger10UnprovenDeployTxFromVerifierKeys');
  assertValidMidnightConfig(config, 'config');
  const contractExec = ContractExecutable10.make(options.compiledContract);
  const contractRuntime = makeLedger10ContractExecutableRuntime(zkConfigProvider, {
    coinPublicKey: coinPublicKey,
    signingKey: options.signingKey
  });
  const initialPrivateState = 'initialPrivateState' in options ? options.initialPrivateState : undefined;
  const args = ('args' in options ? options.args : []) as Contract.InitializeParameters<C>;
  const exitResult = await contractRuntime.runPromiseExit(contractExec.initialize(initialPrivateState, ...args));
  try {
    const {
      public: { contractState },
      private: {
        privateState,
        signingKey,
        zswapLocalState
      }
    } = exitResultOrError(exitResult);
    const resolver = createEncryptionPublicKeyResolver10(
      config.networkId,
      coinPublicKey,
      encryptionPublicKey,
      options.additionalCoinEncPublicKeyMappings
    );
    const [contractAddress, initialContractState, ledgerTx] = createUnprovenLedgerDeployTx10(
      contractState,
      zswapLocalState,
      resolver,
      config
    );

    return {
      era: 'v10',
      public: {
        contractAddress,
        initialContractState: SerializedContractState.fromBytes('v10', initialContractState.serialize())
      },
      private: {
        // Compact.js returns the maintenance-authority key as a structured `SigningKey10` ({ tag, value }),
        // which already carries its signature scheme, so it is threaded through unchanged.
        signingKey,
        initialPrivateState: privateState,
        initialZswapState: zswapLocalState,
        unprovenTx: LedgerTransaction.seal('v10', 'Unproven', ledgerTx),
        newCoins: zswapStateToNewCoins10(coinPublicKey, zswapLocalState)
      }
    };
  } catch (error: unknown) {
    if (!isEffectContractError(error)) throw error;
    if (error._tag !== 'ContractRuntimeError' && error._tag !== 'ContractConfigurationError') throw error;
    if (error.cause.name !== 'CompactError') throw error;
    throw new ContractExecutionError(error.cause.message, { cause: error });
  }
}
/**
 * Providers needed to create an unproven deployment transactions, just the ZK artifact
 * provider and a wallet.
 */
export type Ledger10UnprovenDeployTxProviders<C extends Contract.Any> = Pick<
  Ledger10ContractProviders<C>,
  'zkConfigProvider' | 'walletProvider' | 'config'
>;
export async function createLedger10UnprovenDeployTx<C extends Contract<undefined>>(
  providers: Ledger10UnprovenDeployTxProviders<C>,
  options: Ledger10DeployTxOptionsBase<C>
): Promise<Ledger10UnsubmittedDeployTxData<C>>;
export async function createLedger10UnprovenDeployTx<C extends Contract.Any>(
  providers: Ledger10UnprovenDeployTxProviders<C>,
  options: Ledger10DeployTxOptionsWithPrivateState<C>
): Promise<Ledger10UnsubmittedDeployTxData<C>>;
/**
 * Calls a contract constructor and creates an unbalanced, unproven, unsubmitted, deploy transaction
 * from the constructor results.
 *
 * @param providers The providers to use to create the deploy transaction.
 * @param options Configuration.
 *
 * @returns A promise that contains all data produced by the constructor call and an unproven
 *          transaction assembled from the constructor result.
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a ledger 8 contract, and
 *         `'ledger8-artifacts-in-ledger9-container'` for a ledger 10 container whose artifacts declare
 *         ledger 8, before anything else.
 * @throws ConfigurationError If `providers.config` is missing; InvalidArgumentError if its `networkId` is
 *         not a non-empty string without surrounding whitespace, or `ttlSeconds` is not a positive
 *         whole number that fits a `Date` (see ADR 0016).
 *
 * @remarks
 * The returned {@link Ledger10UnsubmittedDeployTxData} is privacy-sensitive; see that type.
 */
export async function createLedger10UnprovenDeployTx<C extends Contract.Any>(
  providers: Ledger10UnprovenDeployTxProviders<C>,
  options: Ledger10UnprovenDeployTxOptions<C>
): Promise<Ledger10UnsubmittedDeployTxData<C>> {
  await requireLedger10Contract(options.compiledContract, providers.zkConfigProvider, 'createLedger10UnprovenDeployTx');
  assertValidMidnightConfig(providers.config);
  return createLedger10UnprovenDeployTxFromVerifierKeys(
    providers.zkConfigProvider,
    parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId),
    options,
    providers.walletProvider.getEncryptionPublicKey(),
    providers.config
  );
}

export function createLedger8UnprovenDeployTxFromVerifierKeys<C extends Ledger8Contract>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger8UnprovenDeployTxOptions<C>,
  encryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<Ledger8UnsubmittedDeployTxData<C>>;

/**
 * Runs the constructor of a ledger 8 contract and creates an unproven, unsubmitted deploy
 * transaction from what the caller holds. Reads neither the network head nor any contract state, and
 * stores nothing; the ZK config provider is still read for the contract's artifacts.
 *
 * The transaction is a ledger 8 one. After the fork a ledger 8 contract cannot be deployed:
 * `submitTx` then refuses the transaction before proving it.
 *
 * @param zkConfigProvider The source of the artifact era and of a verifier key per circuit.
 * @param coinPublicKey The deploying wallet's coin public key.
 * @param options Configuration.
 * @param encryptionPublicKey The deploying wallet's encryption key.
 * @param config Network and transaction settings, normally `providers.config`.
 *
 * @returns Everything the constructor produced and the unproven transaction.
 *
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a contract whose artifacts
 *         do not declare ledger 8, before anything else.
 * @throws Ledger8SigningKeyError with reason `'unusable'` If `signingKey` is not a `schnorr` key of
 *         64 hex characters.
 * @throws InvalidArgumentError If `config` is invalid.
 * @throws ConfigurationError If `config` is missing.
 * @throws ComposeFailedError If the constructor cannot run, or the verifier keys do not match the
 *         circuits the initial state declares.
 *
 * @remarks
 * The returned {@link Ledger8UnsubmittedDeployTxData} is privacy-sensitive: it carries the signing
 * key, which exists nowhere else when it was sampled. Store it once the deploy is final.
 */
export async function createLedger8UnprovenDeployTxFromVerifierKeys(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: AnyLedger8UnprovenDeployTxOptions,
  encryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<AnyLedger8UnsubmittedDeployTxData> {
  await requireLedger8Contract(options.compiledContract, zkConfigProvider, 'createLedger8UnprovenDeployTxFromVerifierKeys');
  return toLedger8UnsubmittedDeployTxData(
    await buildLedger8DeployTxFromVerifierKeys(
      zkConfigProvider,
      coinPublicKey,
      toLedger8DeployEntryOptions(options),
      encryptionPublicKey,
      config
    )
  );
}

export async function createLedger8UnprovenDeployTx<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  options: Ledger8UnprovenDeployTxOptions<C>
): Promise<Ledger8UnsubmittedDeployTxData<C>>;

/**
 * Runs the constructor of a ledger 8 contract and creates an unproven, unsubmitted deploy
 * transaction. Reads the network head once from the network, and stores nothing. Works only before
 * the fork.
 *
 * @param providers The providers used to read the artifact era, the head, the verifier keys, the
 *        wallet keys and the transaction providers' eras.
 * @param options Configuration.
 *
 * @returns Everything the constructor produced and the unproven transaction.
 *
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a contract whose artifacts
 *         do not declare ledger 8, before anything else, and with reason
 *         `'ledger8-deploy-on-ledger9-network'` after the fork, before any verifier key is fetched.
 * @throws Ledger8SigningKeyError with reason `'unusable'` If `signingKey` is not a `schnorr` key of
 *         64 hex characters. Raised before the head is read.
 * @throws InvalidArgumentError If `providers.config` is invalid.
 * @throws ConfigurationError If `providers.config` is missing.
 * @throws ProviderEraUnsupportedError If a transaction provider does not serve the network's ledger era.
 * @throws ComposeFailedError If the constructor cannot run, or the verifier keys do not match the
 *         circuits the initial state declares.
 *
 * @remarks
 * The returned {@link Ledger8UnsubmittedDeployTxData} is privacy-sensitive: it carries the signing
 * key, which exists nowhere else when it was sampled. Store it once the deploy is final.
 */
export async function createLedger8UnprovenDeployTx(
  providers: Ledger8ContractProviders<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>,
  options: AnyLedger8UnprovenDeployTxOptions
): Promise<AnyLedger8UnsubmittedDeployTxData> {
  await requireLedger8Contract(options.compiledContract, providers.zkConfigProvider, 'createLedger8UnprovenDeployTx');
  const { deploy } = await buildLedger8DeployTx(providers, toLedger8DeployEntryOptions(options));
  return toLedger8UnsubmittedDeployTxData(deploy);
}

export function createUnprovenDeployTxFromVerifierKeys<C extends Ledger8Contract>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger8UnprovenDeployTxOptions<C>,
  encryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<Ledger8UnsubmittedDeployTxData<C>>;

export function createUnprovenDeployTxFromVerifierKeys<C extends Contract<undefined>>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger9DeployTxOptionsBase<C>,
  encryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<Ledger9UnsubmittedDeployTxData<C> | Ledger10UnsubmittedDeployTxData<C>>;

export function createUnprovenDeployTxFromVerifierKeys<C extends Contract.Any>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger9DeployTxOptionsWithPrivateState<C>,
  encryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<Ledger9UnsubmittedDeployTxData<C> | Ledger10UnsubmittedDeployTxData<C>>;

/**
 * Creates an unproven deploy transaction from the verifier keys, for a contract of the era its
 * artifacts declare. A ledger 9 contract runs {@link createLedger9UnprovenDeployTxFromVerifierKeys}, a
 * ledger 8 contract {@link createLedger8UnprovenDeployTxFromVerifierKeys}; their documentation covers
 * the parameters and the privacy-sensitive result.
 *
 * @throws EraMismatchError with the reasons of the artifact era read: `'unwrapped-ledger9-contract'`,
 *         `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`. Any other failure
 *         of the ZK config provider propagates unchanged.
 */
export async function createUnprovenDeployTxFromVerifierKeys<C extends Contract.Any>(
  zkConfigProvider: ZKConfigProvider<string>,
  coinPublicKey: CoinPublicKey,
  options: Ledger9UnprovenDeployTxOptions<C> | AnyLedger8UnprovenDeployTxOptions,
  encryptionPublicKey: EncPublicKey,
  config: MidnightConfig
): Promise<Ledger9UnsubmittedDeployTxData<C> | Ledger10UnsubmittedDeployTxData<C> | AnyLedger8UnsubmittedDeployTxData> {
  const request = await resolveEraRequest<AnyLedger8UnprovenDeployTxOptions, Ledger9UnprovenDeployTxOptions<C>>(
    options,
    zkConfigProvider
  );
  switch (request.era) {
    case 'v9':
      return createLedger9UnprovenDeployTxFromVerifierKeys(zkConfigProvider, coinPublicKey, request.options, encryptionPublicKey, config);
    case 'v10':
      return createLedger10UnprovenDeployTxFromVerifierKeys(zkConfigProvider, coinPublicKey, request.options, encryptionPublicKey, config);
    case 'v8':
      return toLedger8UnsubmittedDeployTxData(
        await buildLedger8DeployTxFromVerifierKeys(
          zkConfigProvider,
          coinPublicKey,
          toLedger8DeployEntryOptions(request.options),
          encryptionPublicKey,
          config
        )
      );
    default:
      return assertNever(request, 'createUnprovenDeployTxFromVerifierKeys');
  }
}

export async function createUnprovenDeployTx<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  options: Ledger8UnprovenDeployTxOptions<C>
): Promise<Ledger8UnsubmittedDeployTxData<C>>;

export async function createUnprovenDeployTx<C extends Contract<undefined>>(
  providers: Ledger9UnprovenDeployTxProviders<C>,
  options: Ledger9DeployTxOptionsBase<C>
): Promise<Ledger9UnsubmittedDeployTxData<C> | Ledger10UnsubmittedDeployTxData<C>>;

export async function createUnprovenDeployTx<C extends Contract.Any>(
  providers: Ledger9UnprovenDeployTxProviders<C>,
  options: Ledger9DeployTxOptionsWithPrivateState<C>
): Promise<Ledger9UnsubmittedDeployTxData<C> | Ledger10UnsubmittedDeployTxData<C>>;

/**
 * Creates an unproven deploy transaction for a contract of the era its artifacts declare. A ledger 9
 * contract runs {@link createLedger9UnprovenDeployTx}, a ledger 8 contract {@link createLedger8UnprovenDeployTx};
 * their documentation covers the parameters and the privacy-sensitive result.
 *
 * @throws InvalidArgumentError for a ledger 8 contract given without `publicDataProvider`,
 *         `proofProvider` or `midnightProvider`, before the network is read.
 *
 * @throws EraMismatchError with the reasons of the artifact era read: `'unwrapped-ledger9-contract'`,
 *         `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`. Any other failure
 *         of the ZK config provider propagates unchanged.
 */
export async function createUnprovenDeployTx<C extends Contract.Any>(
  providers: Ledger9UnprovenDeployTxProviders<C>,
  options: Ledger9UnprovenDeployTxOptions<C> | AnyLedger8UnprovenDeployTxOptions
): Promise<Ledger9UnsubmittedDeployTxData<C> | Ledger10UnsubmittedDeployTxData<C> | AnyLedger8UnsubmittedDeployTxData> {
  const request = await resolveEraRequest<AnyLedger8UnprovenDeployTxOptions, Ledger9UnprovenDeployTxOptions<C>>(
    options,
    providers.zkConfigProvider
  );
  switch (request.era) {
    case 'v9':
      return createLedger9UnprovenDeployTx(providers, request.options);
    case 'v10':
      return createLedger10UnprovenDeployTx(providers, request.options);
    case 'v8': {
      assertLedger8TransactionProviders(providers, 'createUnprovenDeployTx');
      const { deploy } = await buildLedger8DeployTx(providers, toLedger8DeployEntryOptions(request.options));
      return toLedger8UnsubmittedDeployTxData(deploy);
    }
    default:
      return assertNever(request, 'createUnprovenDeployTx');
  }
}
