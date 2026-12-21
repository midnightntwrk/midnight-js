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
  ContractTypeError,
  createCircuitCallTxInterface,
  createUnprovenCallTxFromInitialStates,
  createUnprovenDeployTx,
  deployContract,
  type FinalizedDeployTxData,
  findDeployedContract,
  submitCallTx,
  submitDeployTx} from '@midnightntwrk/midnight-js-contracts';
import { type ContractAddress, LedgerParameters, ZswapChainState } from '@midnightntwrk/midnight-js-protocol/v9';
import {
  ContractState,
  decodeZswapLocalState,
  emptyZswapLocalState,
  sampleSigningKey
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { SerializedLedgerParameters, SerializedZswapChainState, SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import { parseCoinPublicKeyToHex } from '@midnightntwrk/midnight-js-utils';
import type {
  EnvironmentConfiguration,
  MidnightWalletProvider,
  TestEnvironment} from '@midnightntwrk/testkit-js';
import {
  atLedger9,
  createLogger,
  expectFoundAndDeployedStatesEqual,
  expectFoundAndDeployedTxDataEqual,
  expectFoundAndDeployedTxPublicDataEqual,
  expectSuccessfulCallTx,
  expectSuccessfulDeployTx,
  getTestEnvironment,
  initializeMidnightProviders} from '@midnightntwrk/testkit-js';
import path from 'path';

import {
  INVALID_CONTRACT_ADDRESS_HEX_FORMAT,
  INVALID_CONTRACT_ADDRESS_TOO_LONG,
  SLOW_TEST_TIMEOUT,
  UNDEPLOYED_CONTRACT_ADDRESS
} from '../src/constants';
import {
  CompiledCounter,
} from '../src/contract';
import { CompiledCounterCloneContract,CompiledCounterContract, CompiledSimpleContract } from '../src/contract';
import { type CounterPrivateState, createInitialPrivateState, createPrivateState } from '../src/contract/witnesses';
import * as api from '../src/counter-api';
import {
  CIRCUIT_ID_INCREMENT,
  CounterCloneConfiguration,
  CounterConfiguration,
  SimpleConfiguration
} from '../src/counter-api';
import { type CounterCloneCircuit,CounterClonePrivateStateId } from '../src/types/counter-clone-types';
import {
  type CounterCircuit,
  type CounterContract,
  CounterPrivateStateId,
  type CounterProviders,
  type DeployedCounterContract,
  privateStateZero
} from '../src/types/counter-types';
import { type SimpleCircuit } from '../src/types/simple-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `contracts_${new Date().toISOString()}.log`)
);

const { ledger } = CompiledCounter;

describe('Contracts API', () => {
  const WAITING_PROMISE_TIMEOUT = 20_000;
  let providers: CounterProviders;
  let finalizedDeployTxData: FinalizedDeployTxData<CounterContract>;
  let deployedContract: DeployedCounterContract;
  let contractAddress: ContractAddress;
  let testEnvironment: TestEnvironment;
  let wallet: MidnightWalletProvider;
  let environmentConfiguration: EnvironmentConfiguration;
  let contractConfiguration: CounterConfiguration;

  const getConfigurationWithEmptyPrivateStore = () => {
    return new CounterConfiguration(`counter-private-store-${Date.now()}`);
  };

  beforeEach(() => {
    logger.info(`Running test=${expect.getState().currentTestName}`);
  });

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    environmentConfiguration = await testEnvironment.start();
    contractConfiguration = new CounterConfiguration();
    api.setLogger(logger);
    logger.info(`Private state: ${JSON.stringify(privateStateZero)}`);
    wallet = await testEnvironment.getMidnightWalletProvider();

    providers = initializeMidnightProviders(wallet, environmentConfiguration, contractConfiguration);
    deployedContract = await api.deploy(providers, privateStateZero);
    // Narrowed once, here: the deploy answers with the variant of the era the head was on, and
    // every assertion below is a ledger 9 one.
    finalizedDeployTxData = atLedger9(deployedContract.deployTxData);
    contractAddress = finalizedDeployTxData.public.contractAddress;
  });

  afterAll(async () => {
    await testEnvironment.shutdown();
  });


  /**
   * Test creating unproven call and deploy transactions for contract with private state.
   *
   * @given A contract with private state configuration
   * @and A signing key and initial private state
   * @when Creating unproven deploy and call transactions
   * @then Should properly set up transaction data with correct state initialization
   * @and Should maintain consistent state values and transaction structure
   */
  test('should create unproven call and deploy transactions for contract with private state', async () => {
    const signingKey = sampleSigningKey();
    const unprovenDeployTxResult = atLedger9(
      await createUnprovenDeployTx(providers, {
        compiledContract: CompiledCounterContract,
        signingKey,
        initialPrivateState: privateStateZero
      })
    );

    expect(ledger(unprovenDeployTxResult.public.initialContractState.deserialize({ v9: ContractState }).data).round).toEqual(0n);
    expect(unprovenDeployTxResult.private.initialPrivateState).toEqual(privateStateZero);
    expect(unprovenDeployTxResult.private.initialZswapState).toEqual(
      decodeZswapLocalState(
        emptyZswapLocalState(parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId))
      )
    );
    expect(unprovenDeployTxResult.private.signingKey).toEqual(signingKey);
    expect(unprovenDeployTxResult.private.newCoins).toEqual([]);

    const unprovenCallTxData = await createUnprovenCallTxFromInitialStates(
      providers.zkConfigProvider,
      {
        compiledContract: CompiledCounterContract,
        circuitId: 'increment',
        contractAddress: unprovenDeployTxResult.public.contractAddress,
        coinPublicKey: providers.walletProvider.getCoinPublicKey(),
        initialPrivateState: createPrivateState(1),
        initialContractState: unprovenDeployTxResult.public.initialContractState,
        initialZswapChainState: SerializedZswapChainState.fromBytes('v9', new ZswapChainState().serialize()),
        ledgerParameters: SerializedLedgerParameters.fromBytes('v9', LedgerParameters.initialParameters().serialize()),
        config: providers.config
      },
      providers.walletProvider.getEncryptionPublicKey()
    );

    expect(ledger(unprovenCallTxData.public.nextContractState).round).toEqual(1n);
    expect(unprovenCallTxData.private.newCoins).toEqual([]);
    expect(unprovenCallTxData.private.nextZswapLocalState).toEqual(
      decodeZswapLocalState(
        emptyZswapLocalState(parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId))
      )
    );
    expect(unprovenCallTxData.private.nextPrivateState).toEqual(createPrivateState(2));
  });

  /**
   * Test contract deployment on the blockchain.
   *
   * @given A counter contract instance and private state configuration
   * @and Valid deployment transaction options
   * @when Deploying contract to the blockchain
   * @then Should successfully deploy contract and return valid deployment data
   * @and Should validate deployment transaction completion
   */
  test('should deploy contract on the chain [@slow]', async () => {
    const deployTxOptions = {
      compiledContract: CompiledCounterContract,
      privateStateId: CounterPrivateStateId,
      initialPrivateState: privateStateZero
    };
    const deployedContractLocal = await deployContract(providers, deployTxOptions);
    await expectSuccessfulDeployTx(providers, atLedger9(deployedContractLocal.deployTxData), deployTxOptions);
  });

  /**
   * Test finding deployed contract by contract address.
   *
   * @given A deployed contract at a specific address
   * @and Valid contract configuration and private state ID
   * @when Finding the deployed contract with initial private state
   * @then Should return deployed contract with matching transaction data
   * @and Should maintain state consistency between found and deployed contract
   */
  test('should return deployed contract if it exists on specific address', async () => {
    const foundContract = await findDeployedContract(providers, {
      compiledContract: CompiledCounterContract,
      contractAddress,
      privateStateId: CounterPrivateStateId,
      initialPrivateState: privateStateZero
    });
    expectFoundAndDeployedTxDataEqual(atLedger9(finalizedDeployTxData), atLedger9(foundContract.deployTxData));
    await expectFoundAndDeployedStatesEqual(
      providers,
      atLedger9(finalizedDeployTxData),
      atLedger9(foundContract.deployTxData),
      CounterPrivateStateId,
      privateStateZero
    );
  });

  /**
   * Test finding deployed contract without initial private state.
   *
   * @given A deployed contract at a specific address
   * @and Valid contract configuration without initial private state
   * @when Finding the deployed contract
   * @then Should return deployed contract with matching transaction data
   * @and Should maintain state consistency without initial private state
   */
  test('should return deployed contract if it exists on specific address without initialPrivateState', async () => {
    const foundContract = await findDeployedContract(providers, {
      compiledContract: CompiledCounterContract,
      contractAddress,
      privateStateId: CounterPrivateStateId
    });
    expectFoundAndDeployedTxDataEqual(atLedger9(finalizedDeployTxData), atLedger9(foundContract.deployTxData));
    await expectFoundAndDeployedStatesEqual(
      providers,
      atLedger9(finalizedDeployTxData),
      atLedger9(foundContract.deployTxData),
      CounterPrivateStateId
    );
  });

  /**
   * Test error handling for invalid contract address format.
   *
   * @given An invalid contract address with wrong format
   * @and Valid contract configuration
   * @when Finding the deployed contract with invalid address
   * @then Should throw error with specific message about byte length
   */
  test('should throw error if contract address has wrong format - length', async () => {
    await expect(
      findDeployedContract(providers, {
        compiledContract: CompiledCounterContract,
        contractAddress: INVALID_CONTRACT_ADDRESS_TOO_LONG,
        privateStateId: CounterPrivateStateId
      })
    ).rejects.toThrow('Expected an input string with byte length of 32, got 33.');
  });

  /**
   * Test finding deployed contract with empty local private state store.
   *
   * @given A deployed contract and empty private state store
   * @and Initial private state configuration
   * @when Finding the deployed contract with empty local store
   * @then Should return deployed contract with matching transaction data
   * @and Should validate state consistency despite empty local store
   */
  test('should return deployed contract if it exists on specific address with initialPrivateState and empty local private state store', async () => {
    const providersLocal = initializeMidnightProviders<CounterCircuit, CounterPrivateState>(
      wallet,
      environmentConfiguration,
      getConfigurationWithEmptyPrivateStore()
    );

    const foundContract = await findDeployedContract(providersLocal, {
      compiledContract: CompiledCounterContract,
      contractAddress,
      privateStateId: CounterPrivateStateId,
      initialPrivateState: privateStateZero
    });
    expectFoundAndDeployedTxDataEqual(atLedger9(finalizedDeployTxData), atLedger9(foundContract.deployTxData));
    await expectFoundAndDeployedStatesEqual(
      providers,
      atLedger9(finalizedDeployTxData),
      atLedger9(foundContract.deployTxData),
      CounterPrivateStateId,
      privateStateZero
    );
  });

  /**
   * Test finding deployed contract with different initial private state.
   *
   * @given A deployed contract and different initial private state
   * @and Modified private state configuration
   * @when Finding the deployed contract with different initial state
   * @then Should return deployed contract with updated private state
   * @and Should maintain public data consistency while updating private data
   */
  test('should return deployed contract if it exists on specific address with different initialPrivateState', async () => {
    const privateStateLocal = createInitialPrivateState(5);
    const foundContract = await findDeployedContract(providers, {
      compiledContract: CompiledCounterContract,
      contractAddress,
      privateStateId: CounterPrivateStateId,
      initialPrivateState: privateStateLocal
    });
    expectFoundAndDeployedTxPublicDataEqual(atLedger9(finalizedDeployTxData), atLedger9(foundContract.deployTxData));
    expect(foundContract.deployTxData.private.initialPrivateState).toEqual(privateStateLocal);
    await expectFoundAndDeployedStatesEqual(
      providers,
      atLedger9(finalizedDeployTxData),
      atLedger9(foundContract.deployTxData),
      CounterPrivateStateId,
      privateStateLocal
    );
  });

  /**
   * Test indefinite waiting for contract deployment.
   *
   * @given An undeployed contract address
   * @and Valid contract configuration
   * @when Finding the deployed contract at undeployed address
   * @then Should wait indefinitely without timing out
   * @and Should not resolve within the waiting timeout period
   */
  test('should wait indefinitely until contract exists on specific address [@slow]', async () => {
    const contractPromise = findDeployedContract(providers, {
      compiledContract: CompiledCounterContract,
      contractAddress: UNDEPLOYED_CONTRACT_ADDRESS,
      privateStateId: CounterPrivateStateId
    });

    const timeoutPromise = new Promise((resolve) => {
      setTimeout(resolve, WAITING_PROMISE_TIMEOUT);
    });
    const result = await Promise.race([contractPromise, timeoutPromise]);
    expect(result).toBeUndefined();
  });

  /**
   * Test error handling for incompatible contract types with different circuit IDs.
   *
   * @given A deployed Counter contract at specific address
   * @and Simple contract configuration with different circuit IDs
   * @when Finding deployed contract with incompatible contract type
   * @then Should throw ContractTypeError for mismatched circuit IDs
   */
  test('should throw for incompatible contract types that differ by circuit ids', async () => {
    const providersLocal = initializeMidnightProviders<SimpleCircuit, unknown>(
      wallet,
      environmentConfiguration,
      new SimpleConfiguration()
    );

    // Use the address of the already deployed Counter contract to attempt a find on a Simple
    // contract. This should result in an error.
    await expect(
      findDeployedContract(providersLocal, {
        compiledContract: CompiledSimpleContract,
        contractAddress
      })
    ).rejects.toThrow(ContractTypeError);
  });

  /**
   * Test error handling for incompatible contract types with same shape but different verifier keys.
   *
   * @given A deployed Counter contract at specific address
   * @and CounterClone contract with same shape but different verifier keys
   * @when Finding deployed contract with same shape but different keys
   * @then Should throw ContractTypeError for mismatched verifier keys
   */
  test('should throw for incompatible contract types with same shape but different verifier keys', async () => {
    const providersLocal = initializeMidnightProviders<CounterCloneCircuit, CounterPrivateState>(
      wallet,
      environmentConfiguration,
      new CounterCloneConfiguration()
    );

    // Use the address of the already deployed Counter contract to attempt a find on a contract that
    // has the "same shape" in terms of circuits ids, but with different verifier keys. This should
    // result in an error.
    await expect(
      findDeployedContract(providersLocal, {
        compiledContract: CompiledCounterCloneContract,
        contractAddress,
        privateStateId: CounterClonePrivateStateId
      })
    ).rejects.toThrow(ContractTypeError);
  });

  /**
   * Test creating contract circuits interface for contract interactions.
   *
   * @given A deployed contract and circuits interface
   * @and Initial counter and private state values
   * @when Executing increment, decrement, and reset operations
   * @then Should properly update both ledger and private state values
   * @and Should return successful transaction status for all operations
   */
  test(
    'should return contract interface and execute circuit operations [@slow]',
    async () => {
      const contractCircuitsInterface = createCircuitCallTxInterface(
        providers,
        CompiledCounterContract,
        contractAddress,
        CounterPrivateStateId
      );
      const counterValue1 = await api.getCounterLedgerState(providers, contractAddress);
      const privateState1 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);

      const incrementSubmittedCallTx = await contractCircuitsInterface.increment();
      const counterValue2 = await api.getCounterLedgerState(providers, contractAddress);
      const privateState2 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);

      const increment2SubmittedCallTx = await contractCircuitsInterface.increment();
      const counterValue3 = await api.getCounterLedgerState(providers, contractAddress);
      const privateState3 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);

      const decrementSubmittedCallTx = await contractCircuitsInterface.decrement(1n);
      const counterValue4 = await api.getCounterLedgerState(providers, contractAddress);
      const privateState4 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);

      const resetSubmittedCallTx = await contractCircuitsInterface.reset();
      const counterValue5 = await api.getCounterLedgerState(providers, contractAddress);
      const privateState5 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);

      expect(counterValue1).not.toBeNull();
      if (counterValue1) {
        expect(counterValue2).toEqual(counterValue1 + 1n);
        expect(counterValue3).toEqual(counterValue1 + 2n);
        expect(counterValue4).toEqual(counterValue1 + 1n);
        expect(counterValue5).toEqual(0n);
      }
      expect(privateState1).not.toBeNull();
      expect(privateState1?.privateCounter).not.toBeUndefined();
      if (privateState1?.privateCounter) {
        const startValue = privateState1?.privateCounter;
        expect(privateState2?.privateCounter).toEqual(startValue + 1);
        expect(privateState3?.privateCounter).toEqual(startValue + 2);
        expect(privateState4?.privateCounter).toEqual(startValue + 3);
        expect(privateState5?.privateCounter).toEqual(startValue + 4);
      }
      expect(incrementSubmittedCallTx.public.status).toEqual(SucceedEntirely);
      expect(increment2SubmittedCallTx.public.status).toEqual(SucceedEntirely);
      expect(decrementSubmittedCallTx.public.status).toEqual(SucceedEntirely);
      expect(resetSubmittedCallTx.public.status).toEqual(SucceedEntirely);
    },
    SLOW_TEST_TIMEOUT
  );

  /**
   * Test error handling for undefined public state at wrong address.
   *
   * @given A contract circuits interface at undeployed address
   * @and Various circuit operations (increment, decrement, reset)
   * @when Executing circuits on non-existent contract
   * @then Should throw error about missing public state
   * @and Should fail for all circuit operations consistently
   */
  test('should throw error on undefined public state at wrong address', async () => {
    const contractCircuitsInterface = createCircuitCallTxInterface(
      providers,
      CompiledCounterContract,
      UNDEPLOYED_CONTRACT_ADDRESS,
      CounterPrivateStateId
    );

    await expect(contractCircuitsInterface.increment()).rejects.toThrow(
      `No public state found at contract address '${UNDEPLOYED_CONTRACT_ADDRESS}'`
    );
    await expect(contractCircuitsInterface.decrement(1n)).rejects.toThrow(
      `No public state found at contract address '${UNDEPLOYED_CONTRACT_ADDRESS}'`
    );
    await expect(contractCircuitsInterface.reset()).rejects.toThrow(
      `No public state found at contract address '${UNDEPLOYED_CONTRACT_ADDRESS}'`
    );
  });

  /**
   * Test submitting deploy transaction to blockchain.
   *
   * @given A signing key and deploy transaction options
   * @and Counter contract configuration with initial private state
   * @when Submitting deploy transaction to blockchain
   * @then Should successfully deploy and validate transaction
   * @and Should enable subsequent call transactions on deployed contract
   */
  test('should submit a deploy transaction [@slow]', async () => {
    const signingKey = sampleSigningKey();
    const deployTxOptions = {
      compiledContract: CompiledCounterContract,
      signingKey,
      privateStateId: CounterPrivateStateId,
      initialPrivateState: privateStateZero
    };
    const deployTxData = atLedger9(await submitDeployTx(providers, deployTxOptions));
    await expectSuccessfulDeployTx(providers, deployTxData, deployTxOptions);
    const callTxOptions = {
      compiledContract: CompiledCounterContract,
      contractAddress: deployTxData.public.contractAddress,
      circuitId: CIRCUIT_ID_INCREMENT,
      privateStateId: CounterPrivateStateId
    } as const;
    const callTxData = atLedger9(await submitCallTx(providers, callTxOptions));
    await expectSuccessfulCallTx(providers, callTxData, callTxOptions, createPrivateState(1));
  });

  /**
   * Test submitting call transaction that executes circuit in contract.
   *
   * @given A deployed contract with current state values
   * @and Valid call transaction options for increment circuit
   * @when Submitting call transaction to execute increment
   * @then Should successfully execute and update contract state
   * @and Should increment counter value by one and update private state
   */
  test('should submit transaction that calls circuit in contract [@slow]', async () => {
    const counterValue1 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue1).toBeDefined();

    const privateState1 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);
    expect(privateState1).toBeDefined();

    const callTxOptions = {
      compiledContract: CompiledCounterContract,
      contractAddress,
      circuitId: CIRCUIT_ID_INCREMENT,
      privateStateId: CounterPrivateStateId
    } as const;
    const callTxData = atLedger9(await submitCallTx(providers, callTxOptions));
    await expectSuccessfulCallTx(
      providers,
      callTxData,
      callTxOptions,
      createPrivateState(privateState1!.privateCounter + 1)
    );

    const counterValue2 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue2).toBeDefined();
    expect(counterValue2!).toEqual(counterValue1! + 1n);
  });

  /**
   * Test error handling when private state is undefined.
   *
   * @given Providers with empty private state store
   * @and Valid contract and call transaction configuration
   * @when Submitting call transaction without private state
   * @then Should throw error about missing private state
   * @and Should reference specific private state ID in error message
   */
  test('should throw error if private state is undefined', async () => {
    const providersLocal = initializeMidnightProviders<CounterCircuit, CounterPrivateState>(
      wallet,
      environmentConfiguration,
      getConfigurationWithEmptyPrivateStore()
    );

    await expect(
      submitCallTx(providersLocal, {
        compiledContract: CompiledCounterContract,
        circuitId: CIRCUIT_ID_INCREMENT,
        contractAddress,
        privateStateId: CounterPrivateStateId
      })
    ).rejects.toThrow(`No private state found at private state ID '${CounterPrivateStateId}'`);
  });

  /**
   * Test error handling when public state is undefined.
   *
   * @given Valid providers and call transaction configuration
   * @and Undeployed contract address without public state
   * @when Submitting call transaction to non-existent contract
   * @then Should throw error about missing public state
   * @and Should reference specific contract address in error message
   */
  test('should throw error if public state is undefined', async () => {
    await expect(
      submitCallTx(providers, {
        compiledContract: CompiledCounterContract,
        circuitId: CIRCUIT_ID_INCREMENT,
        contractAddress: UNDEPLOYED_CONTRACT_ADDRESS,
        privateStateId: CounterPrivateStateId
      })
    ).rejects.toThrow(`No public state found at contract address '${UNDEPLOYED_CONTRACT_ADDRESS}'`);
  });

  /**
   * Test error handling for invalid contract address format.
   *
   * @given Valid providers and call transaction configuration
   * @and Invalid contract address with wrong hex format
   * @when Submitting call transaction with malformed address
   * @then Should throw error about incomplete byte in input string
   * @and Should reference the invalid address in error message
   */
  test('should throw error if contract address has wrong format - not hex', async () => {
    await expect(
      submitCallTx(providers, {
        compiledContract: CompiledCounterContract,
        circuitId: CIRCUIT_ID_INCREMENT,
        contractAddress: INVALID_CONTRACT_ADDRESS_HEX_FORMAT,
        privateStateId: CounterPrivateStateId
      })
    ).rejects.toThrow(`The last byte of input string '${INVALID_CONTRACT_ADDRESS_HEX_FORMAT}' is incomplete.`);
  });

  /**
   * Test watching for contract state changes independently of chain state.
   *
   * @given A deployed contract with initial state
   * @and Contract state observation functionality
   * @when Incrementing contract and observing state changes
   * @then Should return latest observed state independent of chain state
   * @and Should maintain state consistency during observations
   */
  test('should return the latest observed state of a deployed contract and is independent of the chain state', async () => {
    await api.increment(deployedContract);
    const counterValue1 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue1).toBeDefined();

    const state = await providers.publicDataProvider.watchForContractState(
      deployedContract.deployTxData.public.contractAddress
    );
    const contractState = state.contractState.deserialize({ v9: ContractState });

    // increment modifies state on the ledger, but not the state previously returned
    await api.increment(deployedContract);

    expect(ledger(contractState.data).round).toEqual(counterValue1);
  });

  /**
   * Test indefinite waiting for state changes with timeout behavior.
   *
   * @given A deployed contract with current state
   * @and Contract state watching with timeout configuration
   * @when Waiting for state changes within timeout period
   * @then Should wait indefinitely until stopped and return last contract state
   * @and Should return valid ContractState instance when timeout occurs
   */
  test('should wait indefinitely until state change, if stopped returns last contract state [@slow]', async () => {
    const counterValue1 = await api.getCounterLedgerState(providers, contractAddress);
    const contractPromise = providers.publicDataProvider.watchForContractState(
      deployedContract.deployTxData.public.contractAddress
    );
    const timeoutPromise = new Promise((resolve) => {
      setTimeout(resolve, WAITING_PROMISE_TIMEOUT);
    });
    const result = await Promise.race([contractPromise.then((state) => state.contractState.deserialize({ v9: ContractState })), timeoutPromise]);

    expect(result).toBeInstanceOf(ContractState);
    expect(ledger((result as ContractState).data).round).toEqual(counterValue1);
  });
});
