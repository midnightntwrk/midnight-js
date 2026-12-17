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

import { deployContract } from '@midnightntwrk/midnight-js-contracts';
import {
  dappConnectorProofProvider,
  dappConnectorWalletProviders,
} from '@midnightntwrk/midnight-js-dapp-connector-proof-provider';
import { indexerPublicDataProvider } from '@midnightntwrk/midnight-js-indexer-public-data-provider';
import { levelPrivateStateProvider } from '@midnightntwrk/midnight-js-level-private-state-provider';
import { NodeZkConfigProvider } from '@midnightntwrk/midnight-js-node-zk-config-provider';
import { CostModel } from '@midnightntwrk/midnight-js-protocol/v9';
import { type MidnightProvider, type PrivateStateId, type WalletProvider } from '@midnightntwrk/midnight-js-types';
import {
  atLedger9,
  createLogger,
  DAppConnectorWalletAdapter,
  type EnvironmentConfiguration,
  expectSuccessfulCallTx,
  expectSuccessfulDeployTx,
  getTestEnvironment,
  type MidnightWalletProvider,
  type TestEnvironment,
} from '@midnightntwrk/testkit-js';
import path from 'path';

import * as api from '../src/counter-api';
import type { SimpleCircuit, SimpleProviders } from '../src/types/simple-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `dapp_connector_proving_${new Date().toISOString()}.log`),
);

describe('DApp Connector Proving', () => {
  let testEnvironment: TestEnvironment;
  let environmentConfiguration: EnvironmentConfiguration;
  let wallet: MidnightWalletProvider;
  let walletAdapter: DAppConnectorWalletAdapter;

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    environmentConfiguration = await testEnvironment.start();
    api.setLogger(logger);
    wallet = await testEnvironment.getMidnightWalletProvider();
    walletAdapter = new DAppConnectorWalletAdapter(wallet, environmentConfiguration);
  });

  afterAll(async () => {
    await testEnvironment.shutdown();
  });

  beforeEach(() => {
    logger.info(`Running test=${expect.getState().currentTestName}`);
  });

  const deployAndCall = async (
    providersFromWallet: (
      zkConfigProvider: NodeZkConfigProvider<SimpleCircuit>,
    ) => Promise<{ proofProvider: SimpleProviders['proofProvider']; walletProvider: WalletProvider; midnightProvider: MidnightProvider }>,
  ): Promise<void> => {
    const contractConfiguration = new api.SimpleConfiguration();
    const zkConfigProvider = new NodeZkConfigProvider<SimpleCircuit>(contractConfiguration.zkConfigPath);
    const { proofProvider, walletProvider, midnightProvider } = await providersFromWallet(zkConfigProvider);

    const coinPublicKey = wallet.getCoinPublicKey();
    const accountId = Buffer.from(coinPublicKey).toString('hex');
    const storeSuffix = Date.now();

    const providers: SimpleProviders = {
      privateStateProvider: levelPrivateStateProvider<PrivateStateId, undefined>({
        privateStateStoreName: `dapp-connector-proving-test-${storeSuffix}`,
        signingKeyStoreName: `dapp-connector-proving-test-${storeSuffix}-signing-keys`,
        privateStoragePasswordProvider: () => 'Answer to the Ultimate Question of Life, the Universe, and Everything!',
        accountId,
      }),
      publicDataProvider: indexerPublicDataProvider(environmentConfiguration.indexer, environmentConfiguration.indexerWS),
      zkConfigProvider,
      proofProvider,
      walletProvider,
      midnightProvider,
      config: { networkId: environmentConfiguration.networkId, ttlSeconds: 3600 },
    };

    const deployedContract = await deployContract(providers, {
      compiledContract: api.CompiledSimpleContract,
    });
    await expectSuccessfulDeployTx(providers, atLedger9(deployedContract.deployTxData));

    const callTxData = await deployedContract.callTx.noop();
    await expectSuccessfulCallTx(providers, atLedger9(callTxData));
  };

  /**
   * @given A DAppConnectorWalletAdapter wrapping a started MidnightWalletProvider
   * @and A dappConnectorProofProvider created from the adapter's getProvingProvider
   * @when Deploying a simple contract (no private state) using wallet-delegated proving
   * @and Calling a circuit on the deployed contract
   * @then Deploy transaction should succeed and be confirmed on-chain
   * @and Call transaction should succeed and be confirmed on-chain
   * @and No proof server should be needed (proving happens locally via WASM)
   */
  test('should deploy and call contract using dapp-connector-proof-provider with wallet-delegated proving [@slow]', async () => {
    await deployAndCall(async (zkConfigProvider) => ({
      proofProvider: await dappConnectorProofProvider(walletAdapter, zkConfigProvider, { v9: CostModel.initialCostModel() }),
      walletProvider: wallet,
      midnightProvider: wallet,
    }));
  });

  /**
   * @given A DAppConnectorWalletAdapter wrapping a started MidnightWalletProvider
   * @and The proof, wallet and midnight providers all built from the adapter
   * @when Deploying a simple contract and calling a circuit on it
   * @then Both transactions are balanced through balanceUnsealedTransaction and submitted through submitTransaction
   * @and Both are confirmed on-chain
   */
  test('should deploy and call contract with every transaction provider built from the DApp Connector [@slow]', async () => {
    await deployAndCall(async (zkConfigProvider) => ({
      proofProvider: await dappConnectorProofProvider(walletAdapter, zkConfigProvider, { v9: CostModel.initialCostModel() }),
      ...(await dappConnectorWalletProviders(walletAdapter)),
    }));
  });
});
