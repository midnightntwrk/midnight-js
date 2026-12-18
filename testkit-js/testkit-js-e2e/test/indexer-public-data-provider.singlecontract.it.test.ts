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

import type { Ledger9FinalizedDeployTxData } from '@midnightntwrk/midnight-js-contracts';
import { LEDGER_ERAS, versionOfRecord } from '@midnightntwrk/midnight-js-protocol';
import { LedgerParameters, ZswapChainState } from '@midnightntwrk/midnight-js-protocol/v9';
import { ContractState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { type Ledger9FinalizedTxData, type PublicDataProvider, SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import {
  atLedger9,
  createLogger,
  getTestEnvironment,
  initializeMidnightProviders,
  type TestEnvironment
} from '@midnightntwrk/testkit-js';
import fetch from 'cross-fetch';
import path from 'path';

import { UNDEPLOYED_CONTRACT_ADDRESS, VERY_SLOW_TEST_TIMEOUT } from '../src/constants';
import { CompiledCounter } from '../src/contract';
import * as api from '../src/counter-api';
import { CounterConfiguration } from '../src/counter-api';
import {
  type CounterContract,
  type CounterProviders,
  type DeployedCounterContract,
  privateStateZero
} from '../src/types/counter-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `indexer_${new Date().toISOString()}.log`)
);

const { ledger } = CompiledCounter;

describe('Indexer API', () => {
  let publicDataProvider: PublicDataProvider;
  let providers: CounterProviders;
  let deployedContract: DeployedCounterContract;
  // The ledger 9 variant, not the flat name: this suite asserts against a ledger 9 head, and
  // `atLedger9` below is what makes that true of the value rather than only of the type.
  let finalizedDeployTxData: Ledger9FinalizedDeployTxData<CounterContract>;
  let incrementedTxData: Ledger9FinalizedTxData;
  let testEnvironment: TestEnvironment;
  let indexerQueryUrl: string;

  beforeEach(() => {
    logger.info(`Running test=${expect.getState().currentTestName}`);
  });

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    const environmentConfiguration = await testEnvironment.start();
    indexerQueryUrl = environmentConfiguration.indexer;
    api.setLogger(logger);
    logger.info(`Private state: ${JSON.stringify(privateStateZero)}`);
    const wallet = await testEnvironment.getMidnightWalletProvider();
    providers = initializeMidnightProviders(wallet, environmentConfiguration, new CounterConfiguration());
    publicDataProvider = providers.publicDataProvider;
    deployedContract = await api.deploy(providers, privateStateZero);
    // Narrowed once: the deploy answers in the era the head was on, and this suite asserts v9.
    finalizedDeployTxData = atLedger9(deployedContract.deployTxData);
    incrementedTxData = await api.increment(deployedContract);
    await api.increment(deployedContract);
  }, VERY_SLOW_TEST_TIMEOUT);

  afterAll(async () => {
    await testEnvironment.shutdown();
  });

  test('queryDeployContractState - should return a contract state equivalent to the initial contract state produced during deployment construction', async () => {
    const deployState = await publicDataProvider.queryDeployContractState(finalizedDeployTxData.public.contractAddress);

    assert(deployState?.contractState.era === 'v9', `expected a v9 deploy state, got ${deployState?.contractState.era ?? 'null'}`);
    expect(deployState.contractState.deserialize({ v9: ContractState }).serialize()).toEqual(finalizedDeployTxData.public.initialContractState.serialize());
    expect(ledger(deployState.contractState.deserialize({ v9: ContractState }).data)).toEqual(ledger(finalizedDeployTxData.public.initialContractState.deserialize({ v9: ContractState }).data));
  });

  test('queryContractState - should return the current contract state of a deployed contract', async () => {
    const state = await publicDataProvider.queryContractState(finalizedDeployTxData.public.contractAddress);

    assert(state?.contractState.era === 'v9', `expected a v9 contract state, got ${state?.contractState.era ?? 'null'}`);
    expect(state.contractState.deserialize({ v9: ContractState }).operations()).toEqual(finalizedDeployTxData.public.initialContractState.deserialize({ v9: ContractState }).operations());
    expect(ledger(state.contractState.deserialize({ v9: ContractState }).data).round).toEqual(2n);
  });

  test('queryContractState - should return the current contract state of a deployed contract at defined block height', async () => {
    const state = await publicDataProvider.queryContractState(finalizedDeployTxData.public.contractAddress, {
      type: 'blockHeight',
      blockHeight: incrementedTxData.blockHeight
    });

    assert(state?.contractState.era === 'v9', `expected a v9 contract state, got ${state?.contractState.era ?? 'null'}`);
    expect(state.contractState.deserialize({ v9: ContractState }).operations()).toEqual(finalizedDeployTxData.public.initialContractState.deserialize({ v9: ContractState }).operations());
    expect(ledger(state.contractState.deserialize({ v9: ContractState }).data).round).toEqual(1n);
  });

  test('queryContractState - should return the current contract state of a deployed contract at defined block hash', async () => {
    const state = await publicDataProvider.queryContractState(finalizedDeployTxData.public.contractAddress, {
      type: 'blockHash',
      blockHash: incrementedTxData.blockHash
    });

    assert(state?.contractState.era === 'v9', `expected a v9 contract state, got ${state?.contractState.era ?? 'null'}`);
    expect(state.contractState.deserialize({ v9: ContractState }).operations()).toEqual(finalizedDeployTxData.public.initialContractState.deserialize({ v9: ContractState }).operations());
    expect(ledger(state.contractState.deserialize({ v9: ContractState }).data).round).toEqual(1n);
  });

  test('queryLatestProtocolVersion - should return exactly the protocolVersion the indexer reports on its head block', async () => {
    // Asked for straight from the indexer, bypassing the provider entirely, so
    // this compares against the real source field rather than against another
    // reading taken the same way.
    const response = await fetch(indexerQueryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'query { block { protocolVersion } }' })
    });
    const payload = (await response.json()) as { data: { block: { protocolVersion: number } } };

    const version = await publicDataProvider.queryLatestProtocolVersion();

    expect(version).toEqual(payload.data.block.protocolVersion);
    // Resolving throws on a protocol version this client does not know, so
    // this also pins that the indexer's integer is one this client supports.
    expect(LEDGER_ERAS).toContain(versionOfRecord({ protocolVersion: version }));
  });

  test('queryContractState - should return the exact state bytes the indexer serves, with the block ledger parameters, nothing decoded', async () => {
    const address = finalizedDeployTxData.public.contractAddress;

    const response = await fetch(indexerQueryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: `query { contract(address: "${address}") { state } }` })
    });
    const payload = (await response.json()) as { data: { contract: { state: string } } };

    const read = await publicDataProvider.queryContractState(address);

    assert(read !== null, 'expected a contract state');
    expect(read.contractState.era).toBe('v9');
    expect(Buffer.from(read.contractState.serialize()).toString('hex')).toEqual(payload.data.contract.state);
    expect(read.ledgerParameters.era).toBe('v9');
    expect(read.ledgerParameters.deserialize({ v9: LedgerParameters })).toBeInstanceOf(LedgerParameters);
    expect(read.protocolVersion).toEqual(await publicDataProvider.queryLatestProtocolVersion());
  });

  test('queryContractState - should return null on no contract at contract address', async () => {
    await expect(publicDataProvider.queryContractState(UNDEPLOYED_CONTRACT_ADDRESS)).resolves.toBeNull();
  });

  test('queryZSwapAndContractState - should return the current ZSwap chain state and contract state of a deployed contract', async () => {
    const state = await publicDataProvider.queryZSwapAndContractState(finalizedDeployTxData.public.contractAddress);

    assert(state?.contractState.era === 'v9', `expected v9 public states, got ${state?.contractState.era ?? 'null'}`);
    expect(state.zswapChainState.deserialize({ v9: ZswapChainState }).firstFree).toEqual(ledger(finalizedDeployTxData.public.initialContractState.deserialize({ v9: ContractState }).data).round);
    expect(state.contractState.deserialize({ v9: ContractState }).operations()).toEqual(finalizedDeployTxData.public.initialContractState.deserialize({ v9: ContractState }).operations());
    expect(ledger(state.contractState.deserialize({ v9: ContractState }).data).round).toEqual(
      ledger(finalizedDeployTxData.public.initialContractState.deserialize({ v9: ContractState }).data).round + 2n
    );
  });

  test('queryZSwapAndContractState - should return null on no contract at contract address', async () => {
    await expect(publicDataProvider.queryZSwapAndContractState(UNDEPLOYED_CONTRACT_ADDRESS)).resolves.toBeNull();
  });

  test('watchForDeployTxData - should return the data of the transaction containing the deployment of the contract with the given address', async () => {
    const finalizedTxData = await publicDataProvider.watchForDeployTxData(finalizedDeployTxData.public.contractAddress);

    expect(finalizedTxData.status).toEqual(SucceedEntirely);
    expect(finalizedTxData.identifiers).toEqual(finalizedDeployTxData.public.identifiers);
    expect(finalizedTxData.txHash).toEqual(finalizedDeployTxData.public.txHash);
    expect(finalizedTxData.blockHash).toEqual(finalizedDeployTxData.public.blockHash);
    expect(finalizedTxData.blockHeight).toEqual(finalizedDeployTxData.public.blockHeight);
  });

  test('watchForTxData - should return the data of the transaction containing the contract call with the given transaction id', async () => {
    const finalizedTxData = await publicDataProvider.watchForTxData(incrementedTxData.txId);

    expect(finalizedTxData.status).toEqual(SucceedEntirely);
    expect(finalizedTxData.txId).toEqual(incrementedTxData.txId);
    expect(finalizedTxData.txHash).toEqual(incrementedTxData.txHash);
    expect(finalizedTxData.blockHash).toEqual(incrementedTxData.blockHash);
    expect(finalizedTxData.blockHeight).toEqual(incrementedTxData.blockHeight);

    expect(finalizedTxData.txId).not.toEqual(finalizedDeployTxData.public.txId);
    expect(finalizedTxData.txHash).not.toEqual(finalizedDeployTxData.public.txHash);
    expect(finalizedTxData.blockHash).not.toEqual(finalizedDeployTxData.public.blockHash);
    expect(finalizedTxData.blockHeight).not.toEqual(finalizedDeployTxData.public.blockHeight);
  });

  test('watchForContractState - should immediately return the current state of a deployed contract', async () => {
    const state = await publicDataProvider.watchForContractState(finalizedDeployTxData.public.contractAddress);

    assert(state?.contractState.era === 'v9', `expected a v9 contract state, got ${state?.contractState.era ?? 'null'}`);
    expect(state.contractState.deserialize({ v9: ContractState }).operations()).toEqual(finalizedDeployTxData.public.initialContractState.deserialize({ v9: ContractState }).operations());
    expect(ledger(state.contractState.deserialize({ v9: ContractState }).data).round).toEqual(2n);
  });
});
