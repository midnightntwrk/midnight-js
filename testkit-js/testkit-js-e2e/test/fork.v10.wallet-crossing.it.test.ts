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

import { findDeployedContract } from '@midnightntwrk/midnight-js-contracts';
import { versionOfRecord } from '@midnightntwrk/midnight-js-protocol';
import { ContractState as ContractState9 } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { ContractState as ContractState10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import { SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import { assertNever } from '@midnightntwrk/midnight-js-utils';
import {
  createLogger,
  ForkTestEnvironment,
  initializeMidnightProviders,
  type MidnightWalletProvider
} from '@midnightntwrk/testkit-js';
import path from 'path';

import { MINUTE } from '../src/constants';
import { CompiledCounter, CompiledCounterContract } from '../src/contract';
import { ledger as ledger10 } from '../src/contract/compiled-ledger10/counter/contract/index.js';
import { type CounterPrivateState } from '../src/contract/witnesses';
import * as api from '../src/counter-api';
import { CounterPrivateStateId, type CounterProviders } from '../src/types/counter-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `fork_v10_wallet_${new Date().toISOString()}.log`)
);

/** The stack, a funded wallet, a deploy and a call, all before the fork. */
const FORK_STARTUP_TIMEOUT = 20 * MINUTE;
/** `enactFork` waits for the wallet to cross, so its ceiling is 20 minutes; the call comes on top. */
const FORK_CROSSING_TIMEOUT = 25 * MINUTE;
const POST_FORK_CALL_TIMEOUT = 10 * MINUTE;

// The chain rewrites a contract's state in the head's era on the first call after the fork, so the
// reader follows the era the state is served in.
const counterOnChain = async (
  providers: CounterProviders,
  contractAddress: string
): Promise<{ readonly era: LedgerEra; readonly round: bigint }> => {
  const onChain = await providers.publicDataProvider.queryContractState(contractAddress);
  if (onChain === null) {
    throw new Error(`The indexer served no state for contract ${contractAddress}`);
  }
  const { contractState } = onChain;
  switch (contractState.era) {
    case 'v8':
      throw new Error('This chain never ran ledger 8, yet the contract state is dated v8');
    case 'v9':
      return { era: 'v9', round: CompiledCounter.ledger(contractState.deserialize({ v9: ContractState9 }).data).round };
    case 'v10':
      return { era: 'v10', round: ledger10(contractState.deserialize({ v10: ContractState10 }).data).round };
    default:
      return assertNever(contractState.era, 'counterOnChain');
  }
};

// A dApp's whole journey over the ledger 9 to ledger 10 fork: the contract is deployed and called on
// ledger 9, the chain forks, and the same ledger 9 artifacts are called again on a ledger 10 head.
describe('A wallet across the ledger 9 to ledger 10 fork', () => {
  let testEnvironment: ForkTestEnvironment;
  let wallet: MidnightWalletProvider;
  let contractAddress: string;
  let privateState: CounterPrivateState;

  // The providers a dApp builds once the chain is on ledger 10: the same contract, the new proof server.
  const attachAfterFork = async (attachingWallet: MidnightWalletProvider, storeName: string) => {
    const providers: CounterProviders = initializeMidnightProviders(
      attachingWallet,
      testEnvironment.getEnvironmentConfiguration(),
      new api.CounterConfiguration(`${storeName}-${Date.now()}`)
    );
    const contract = await findDeployedContract(providers, {
      contractAddress,
      compiledContract: CompiledCounterContract,
      privateStateId: CounterPrivateStateId,
      initialPrivateState: privateState
    });
    return { providers, contract };
  };

  beforeAll(async () => {
    api.setLogger(logger);
    testEnvironment = new ForkTestEnvironment(logger, 'v9-to-v10');
    const preFork = await testEnvironment.start();
    [wallet] = await testEnvironment.startMidnightWalletProviders();
    const deployed = await api.deployCounterContract(wallet, preFork);
    ({ contractAddress, privateState } = deployed);
    await api.increment(deployed.deployedCounterContract);
  }, FORK_STARTUP_TIMEOUT);

  afterAll(async () => {
    await testEnvironment?.shutdown();
  }, FORK_STARTUP_TIMEOUT);

  test(
    'calls a ledger 9 contract deployed before the fork, with the wallet that was running through it',
    async () => {
      // Arrange: the contract and its one call are on ledger 9.
      const preForkProviders: CounterProviders = initializeMidnightProviders(
        wallet,
        testEnvironment.getEnvironmentConfiguration(),
        new api.CounterConfiguration(`fork-v10-wallet-before-${Date.now()}`)
      );
      const before = await counterOnChain(preForkProviders, contractAddress);

      // Act: cross the fork, which waits for the wallet, then call with the same artifacts.
      await testEnvironment.enactFork();
      const { providers, contract } = await attachAfterFork(wallet, 'fork-v10-wallet-kept');
      const called = await contract.callTx.increment();
      const after = await counterOnChain(providers, contractAddress);

      // Assert
      expect(before).toEqual({ era: 'v9', round: 1n });
      expect(called.public.status).toBe(SucceedEntirely);
      expect(versionOfRecord(called.public)).toBe('v10');
      expect(after).toEqual({ era: 'v10', round: 2n });
    },
    FORK_CROSSING_TIMEOUT
  );

  test(
    'calls the same contract with a wallet started after the fork, which syncs the chain across it',
    async () => {
      // Arrange: a wallet with no history, on a chain that has already forked.
      expect(testEnvironment.hasForked).toBe(true);
      const [freshWallet] = await testEnvironment.startMidnightWalletProviders();
      const { providers, contract } = await attachAfterFork(freshWallet, 'fork-v10-wallet-fresh');
      const before = await counterOnChain(providers, contractAddress);

      // Act
      const called = await contract.callTx.increment();
      const after = await counterOnChain(providers, contractAddress);

      // Assert
      expect(called.public.status).toBe(SucceedEntirely);
      expect(versionOfRecord(called.public)).toBe('v10');
      expect(after).toEqual({ era: 'v10', round: before.round + 1n });
    },
    POST_FORK_CALL_TIMEOUT
  );
});
