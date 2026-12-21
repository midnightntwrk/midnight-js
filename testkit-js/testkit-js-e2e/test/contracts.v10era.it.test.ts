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

import path from 'node:path';

import { deployContract } from '@midnightntwrk/midnight-js-contracts';
import { versionOfRecord } from '@midnightntwrk/midnight-js-protocol';
import { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v10/compact-js';
import { ContractState, type WitnessContext } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import { SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import {
  type ContractConfiguration,
  createLogger,
  type EnvironmentConfiguration,
  getTestEnvironment,
  initializeMidnightProviders,
  type MidnightWalletProvider,
  type TestEnvironment
} from '@midnightntwrk/testkit-js';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { VERY_SLOW_TEST_TIMEOUT } from '../src/constants';
import {
  Contract as Ledger10CounterContract,
  type Ledger,
  ledger
} from '../src/contract/compiled-ledger10/counter/contract/index.js';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `contracts_v10era_${new Date().toISOString()}.log`)
);

/**
 * A ledger 10 contract deployed and called through the testkit wallet against a chain born on
 * ledger 10, driven by the `ledger10` image set the `.v10era.` filename selects.
 */
const ARTIFACT_PATH = path.resolve(__dirname, '../src/contract/compiled-ledger10/counter');
const PRIVATE_STATE_ID = 'counterPrivateState';

interface CounterPrivateState {
  readonly privateCounter: number;
}

const witnesses = {
  privateIncrement: ({
    privateState
  }: WitnessContext<Ledger, CounterPrivateState>): [CounterPrivateState, []] => [
    { privateCounter: privateState.privateCounter + 1 },
    []
  ]
};

const CompiledLedger10Counter = CompiledContract.make<Ledger10CounterContract<CounterPrivateState>>(
  'Counter',
  Ledger10CounterContract<CounterPrivateState>
).pipe(CompiledContract.withWitnesses(witnesses), CompiledContract.withCompiledFileAssets(ARTIFACT_PATH));

class Ledger10CounterConfiguration implements ContractConfiguration {
  readonly privateStateStoreName = `contracts-v10era-private-store-${Date.now()}`;

  readonly zkConfigPath = ARTIFACT_PATH;
}

describe('A ledger 10 contract on a ledger 10 network', () => {
  let testEnvironment: TestEnvironment;
  let environmentConfiguration: EnvironmentConfiguration;
  let wallet: MidnightWalletProvider;

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    environmentConfiguration = await testEnvironment.start();
    wallet = await testEnvironment.getMidnightWalletProvider();
  }, VERY_SLOW_TEST_TIMEOUT);

  afterAll(async () => {
    await testEnvironment?.shutdown();
  }, VERY_SLOW_TEST_TIMEOUT);

  test(
    'is deployed and called through the wallet, and the call lands as a ledger 10 record',
    async () => {
      // Arrange.
      const providers = initializeMidnightProviders<'increment' | 'decrement' | 'reset', CounterPrivateState>(
        wallet,
        environmentConfiguration,
        new Ledger10CounterConfiguration()
      );

      // Act.
      const deployed = await deployContract(providers, {
        compiledContract: CompiledLedger10Counter,
        privateStateId: PRIVATE_STATE_ID,
        initialPrivateState: { privateCounter: 0 }
      });
      const { contractAddress } = deployed.deployTxData.public;
      logger.info(`Deployed ledger 10 counter at address: ${contractAddress}`);
      const called = await deployed.callTx.increment();
      const onChain = await providers.publicDataProvider.queryContractState(contractAddress);

      // Assert.
      expect(deployed.era).toBe('v10');
      expect(versionOfRecord(deployed.deployTxData.public)).toBe('v10');
      expect(called.era).toBe('v10');
      expect(called.public.era).toBe('v10');
      expect(called.public.status).toBe(SucceedEntirely);
      expect(onChain?.contractState.era).toBe('v10');
      expect(ledger(onChain!.contractState.deserialize({ v10: ContractState }).data).round).toBe(1n);
    },
    VERY_SLOW_TEST_TIMEOUT
  );
});
