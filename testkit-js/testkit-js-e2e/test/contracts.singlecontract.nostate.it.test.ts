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

import {
  createUnprovenCallTx,
  createUnprovenCallTxFromInitialStates,
  createUnprovenDeployTx,
  deployContract,
  findDeployedContract,
  type Ledger9CallResult,
  type Ledger9UnsubmittedDeployTxData,
  submitCallTx,
  submitDeployTx,
  type UnsubmittedCallTxData} from '@midnightntwrk/midnight-js-contracts';
import { LedgerParameters, ZswapChainState } from '@midnightntwrk/midnight-js-protocol/v9';
import {
  type CoinPublicKey,
  ContractState,
  decodeZswapLocalState,
  emptyZswapLocalState,
  sampleSigningKey,
  type SigningKey
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { SerializedLedgerParameters, SerializedZswapChainState } from '@midnightntwrk/midnight-js-types';
import { parseCoinPublicKeyToHex } from '@midnightntwrk/midnight-js-utils';
import {
  atLedger9,
  createLogger,
  type EnvironmentConfiguration,
  expectFoundAndDeployedStatesEqual,
  expectFoundAndDeployedTxDataEqual,
  expectSuccessfulCallTx,
  expectSuccessfulDeployTx,
  getTestEnvironment,
  initializeMidnightProviders,
  type MidnightWalletProvider,
  type TestEnvironment} from '@midnightntwrk/testkit-js';
import path from 'path';

import { CompiledSimple } from '../src/contract';
import * as api from '../src/counter-api';
import type { SimpleContract, SimpleProviders } from '../src/types/simple-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `contracts_nostate_${new Date().toISOString()}.log`)
);

const { ledger } = CompiledSimple;

const expectSimpleContractCallResult = (
  coinPublicKey: CoinPublicKey,
  round: bigint,
  callResult: Ledger9CallResult<SimpleContract, 'noop'>
): void => {
  expect(ledger(callResult.public.nextContractState).round).toEqual(round);
  expect(callResult.private.nextZswapLocalState).toEqual(
    decodeZswapLocalState(emptyZswapLocalState(coinPublicKey))
  );
  expect(callResult.private.nextPrivateState).toBeUndefined();
  expect(callResult.private.privateTranscriptOutputs).toEqual([]);
};

const expectSimpleContractCallTxData = (
  coinPublicKey: CoinPublicKey,
  round: bigint,
  unprovenCallTxData: UnsubmittedCallTxData<SimpleContract, 'noop'>
): void => {
  expectSimpleContractCallResult(coinPublicKey, round, atLedger9(unprovenCallTxData));
  expect(unprovenCallTxData.private.newCoins).toEqual([]);
  expect(unprovenCallTxData.private.unprovenTx).toBeTruthy();
  expect(unprovenCallTxData.private.input).toBeTruthy();
  expect(unprovenCallTxData.private.output).toBeTruthy();
};

const expectSimpleContractDeployTxData = (
  signingKey: SigningKey,
  coinPublicKey: CoinPublicKey,
  round: bigint,
  deployTxResult: Ledger9UnsubmittedDeployTxData<SimpleContract>
): void => {
  expect(ledger(deployTxResult.public.initialContractState.deserialize({ v9: ContractState }).data).round).toEqual(round);
  expect(deployTxResult.private.initialPrivateState).toBeUndefined();
  expect(deployTxResult.private.initialZswapState).toEqual(
    decodeZswapLocalState(emptyZswapLocalState(coinPublicKey))
  );
  expect(deployTxResult.private.signingKey).toEqual(signingKey);
  expect(deployTxResult.private.newCoins).toEqual([]);
};

describe('Contracts API', () => {
  let providers: SimpleProviders;
  let testEnvironment: TestEnvironment;
  let environmentConfiguration: EnvironmentConfiguration;
  let wallet: MidnightWalletProvider;
  let contractConfiguration: api.SimpleConfiguration;

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    environmentConfiguration = await testEnvironment.start();
    contractConfiguration = new api.SimpleConfiguration();
    api.setLogger(logger);
    wallet = await testEnvironment.getMidnightWalletProvider();
    providers = initializeMidnightProviders(wallet, environmentConfiguration, contractConfiguration);
  });

  afterAll(async () => {
    await testEnvironment.shutdown();
  });

  beforeEach(() => {
    logger.info(`Running test=${expect.getState().currentTestName}`);
  });

  // /**
  //  * Test constructor and circuit execution for contracts with no private state.
  //  *
  //  * @given A simple contract with no private state
  //  * @and A coin public key from wallet provider
  //  * @when Executing constructor and noop circuit
  //  * @then Should correctly initialize contract state without private state
  //  * @and Should maintain proper ledger state and local state consistency
  //  */
  // test('should execute constructor and circuits of contracts with no private state', () => {
  //   const { coinPublicKey } = providers.walletProvider.zswapSecretKeys;
  //   const constructorResult = callContractConstructor({
  //     contract: api.simpleContractInstance,
  //     coinPublicKey
  //   });
  //   expect(ledger(constructorResult.nextContractState.data).round).toEqual(0n);
  //   expect(constructorResult.nextPrivateState).toBeUndefined();
  //   expect(constructorResult.nextZswapLocalState).toEqual(
  //     decodeZswapLocalState(emptyZswapLocalState(parseCoinPublicKeyToHex(coinPublicKey, providers.config.networkId)))
  //   );
  //   const callResult = call({
  //     contract: api.simpleContractInstance,
  //     coinPublicKey,
  //     circuitId: 'noop',
  //     contractAddress: sampleContractAddress(),
  //     initialContractState: constructorResult.nextContractState,
  //     initialZswapChainState: new ZswapChainState()
  //   });
  //   expectSimpleContractCallResult(coinPublicKey, 1n, callResult);
  // });

  /**
   * Test deploying and finding contracts with no private state.
   *
   * @given A simple contract instance with no private state
   * @and Providers configured for simple contract operations
   * @when Deploying contract and finding deployed instance
   * @and Executing noop circuit on found contract
   * @then Should successfully deploy contract without private state
   * @and Should find deployed contract with matching transaction data
   * @and Should execute circuit operations successfully
   * @and Should validate error handling for invalid private state configuration
   */
  test('should deploy and find contracts with no private state [@slow]', async () => {
    const deployedSimpleContract = await deployContract(providers, {
      compiledContract: api.CompiledSimpleContract
    });
    await expectSuccessfulDeployTx(providers, atLedger9(deployedSimpleContract.deployTxData));

    const foundSimpleContract = await findDeployedContract(providers, {
      compiledContract: api.CompiledSimpleContract,
      contractAddress: deployedSimpleContract.deployTxData.public.contractAddress
    });
    expectFoundAndDeployedTxDataEqual(atLedger9(deployedSimpleContract.deployTxData), atLedger9(foundSimpleContract.deployTxData));
    await expectFoundAndDeployedStatesEqual(
      providers,
      atLedger9(deployedSimpleContract.deployTxData),
      atLedger9(foundSimpleContract.deployTxData)
    );

    const finalizedCallTxData = await foundSimpleContract.callTx.noop();
    await expectSuccessfulCallTx(providers, atLedger9(finalizedCallTxData));
    expectSimpleContractCallTxData(
      parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId),
      1n,
      finalizedCallTxData
    );

    const expandedFindDeployedContractConfig = {
      compiledContract: api.CompiledSimpleContract,
      contractAddress: deployedSimpleContract.deployTxData.public.contractAddress,
      initialPrivateState: 'random'
    };
    await expect(findDeployedContract(providers, expandedFindDeployedContractConfig)).rejects.toThrow(
      "'initialPrivateState' was defined for contract find while 'privateStateId' was undefined"
    );
  });

  /**
   * Test creating unproven transactions for contracts with no private state.
   *
   * @given A simple contract with no private state and signing key
   * @and Providers configured for transaction creation
   * @when Creating unproven deploy and call transactions
   * @and Testing with and without private state provider
   * @then Should create valid unproven deploy transaction data
   * @and Should create valid unproven call transaction data
   * @and Should handle reduced providers correctly for stateless contracts
   * @and Should validate error for mismatched private state configuration
   */
  test('should create unproven call and deploy transactions for contract with no private state', async () => {
    const signingKey = sampleSigningKey();
    const coinPublicKey = parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId);
    const unprovenDeployTxResult = await createUnprovenDeployTx(providers, {
      compiledContract: api.CompiledSimpleContract,
      signingKey
    });
    expectSimpleContractDeployTxData(signingKey, coinPublicKey, 0n, atLedger9(unprovenDeployTxResult));

    const unprovenCallTxData0 = await createUnprovenCallTxFromInitialStates(
      providers.zkConfigProvider,
      {
        compiledContract: api.CompiledSimpleContract,
        circuitId: 'noop',
        contractAddress: unprovenDeployTxResult.public.contractAddress,
        coinPublicKey,
        initialContractState: unprovenDeployTxResult.public.initialContractState,
        initialZswapChainState: SerializedZswapChainState.fromBytes('v9', new ZswapChainState().serialize()),
        ledgerParameters: SerializedLedgerParameters.fromBytes('v9', LedgerParameters.initialParameters().serialize()),
        config: providers.config
      },
      providers.walletProvider.getEncryptionPublicKey()
    );
    expectSimpleContractCallTxData(coinPublicKey, 1n, unprovenCallTxData0);

    // Need to deploy fresh contract to test 'createUnprovenCallTx' independently

    const deployedSimpleContract = await deployContract(providers, {
      compiledContract: api.CompiledSimpleContract
    });
    await expectSuccessfulDeployTx(providers, atLedger9(deployedSimpleContract.deployTxData));

    // If there is no private state ID, we should be able to leave out the private state provider

    const { privateStateProvider: _, ...reducedProviders } = providers;
    const callTxOptions = {
      compiledContract: api.CompiledSimpleContract,
      circuitId: 'noop',
      contractAddress: deployedSimpleContract.deployTxData.public.contractAddress
    } as const;
    const unprovenCallTxData1 = await createUnprovenCallTx(reducedProviders, callTxOptions);
    expectSimpleContractCallTxData(
      parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId),
      1n,
      unprovenCallTxData1
    );

    // If there is a private state ID, we should not be able to leave out the private state provider
    const expandedCallTxOptions = { privateStateId: 'random', ...callTxOptions };
    await expect(createUnprovenCallTx(reducedProviders, expandedCallTxOptions)).rejects.toThrow(
      "'privateStateId' was defined for call transaction while 'privateStateProvider' was undefined"
    );
  });

  /**
   * Test submitting deploy and call transactions for contracts with no private state.
   *
   * @given A simple contract with no private state
   * @and Deploy and call transaction options
   * @when Submitting deploy transaction with signing key
   * @and Submitting call transaction with reduced providers
   * @then Should successfully submit deploy transaction
   * @and Should successfully submit call transaction without private state provider
   * @and Should validate error for mismatched private state configuration
   */
  test('should submit deploy and call transactions for contracts with no private state [@slow]', async () => {
    // Need to deploy fresh contract to test 'submitDeployTx' independently
    const deployTxOptions = {
      compiledContract: api.CompiledSimpleContract,
      signingKey: sampleSigningKey()
    };
    const deployTxData = atLedger9(await submitDeployTx(providers, deployTxOptions));
    await expectSuccessfulDeployTx(providers, deployTxData, deployTxOptions);

    // If there is no private state ID, we should be able to leave out the private state provider

    const { privateStateProvider: _, ...reducedProviders } = providers;
    const callTxOptions = {
      compiledContract: api.CompiledSimpleContract,
      contractAddress: deployTxData.public.contractAddress,
      circuitId: 'noop'
    } as const;
    const callTxData = atLedger9(await submitCallTx(reducedProviders, callTxOptions));
    await expectSuccessfulCallTx(providers, callTxData, callTxOptions);

    // If there is a private state ID, we should not be able to leave out the private state provider
    const expandedCallTxOptions = { privateStateId: 'random', ...callTxOptions };
    await expect(submitCallTx(reducedProviders, expandedCallTxOptions)).rejects.toThrow(
      "'privateStateId' was defined for call transaction while 'privateStateProvider' was undefined"
    );
  });
});
