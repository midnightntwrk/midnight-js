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

import { submitRemoveVerifierKeyTx, TxFailedError } from '@midnightntwrk/midnight-js-contracts';
import type { ContractAddress } from '@midnightntwrk/midnight-js-protocol/v9';
import { ContractState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { FailFallible } from '@midnightntwrk/midnight-js-types';
import {
  createLogger,
  type EnvironmentConfiguration,
  getTestEnvironment,
  initializeMidnightProviders,
  type MidnightWalletProvider,
  type TestEnvironment
} from '@midnightntwrk/testkit-js';
import path from 'path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

import * as api from '../src/counter-api';
import { CIRCUIT_ID_DECREMENT, CIRCUIT_ID_RESET, CompiledCounterContract, CounterConfiguration } from '../src/counter-api';
import type { CounterProviders } from '../src/types/counter-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `contracts_fail_fallible_${new Date().toISOString()}.log`)
);

const readContractState = async (providers: CounterProviders, contractAddress: ContractAddress) => {
  const read = await providers.publicDataProvider.queryContractState(contractAddress);
  if (read == null) {
    throw new Error(`No contract state at '${contractAddress}'`);
  }
  return read.contractState.deserialize({ v9: ContractState });
};

const signal = () => {
  let release!: () => void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { released, release };
};

// Unit tests cover the mapping of the indexer's status and the "was not applied" message. For a
// ledger 9 maintenance update, this is the only test that drives a FailFallible record through the
// throw. It also runs for real what the unit tests mock: that the ledger skips a maintenance update
// built against a counter that has since been used, and that the indexer reports it with a status
// midnight-js reads as FailFallible. The message rests on both.
//
// A maintenance update carries the authority counter it was built against. The node accepts it at
// submission and the ledger checks the counter only when it applies the update, in the fallible
// phase. So a removal built against counter 0 and submitted after another removal has used that
// counter is accepted and then recorded as FailFallible. Each removal pays its fee from its own
// wallet, so the second cannot fail on a spent fee coin instead.
describe('Contracts API maintenance update recorded as FailFallible', () => {
  let testEnvironment: TestEnvironment;
  let environmentConfiguration: EnvironmentConfiguration;
  let wallet1: MidnightWalletProvider;
  let wallet2: MidnightWalletProvider;

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    environmentConfiguration = await testEnvironment.start();
    api.setLogger(logger);
    [wallet1, wallet2] = await testEnvironment.startMidnightWalletProviders(2);
  });

  afterAll(async () => {
    await testEnvironment.shutdown();
  });

  beforeEach(() => {
    logger.info(`Running test=${expect.getState().currentTestName}`);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('an update built against a used counter is reported as not applied, and the chain still holds its key [@slow]', async () => {
    const { counterProviders, contractAddress } = await api.deployCounterContract(wallet1, environmentConfiguration);
    // Shares the store holding the signing key; pays from the second wallet.
    const stalePayer: CounterProviders = {
      ...initializeMidnightProviders(wallet2, environmentConfiguration, new CounterConfiguration(`fail-fallible-${Date.now()}`)),
      privateStateProvider: counterProviders.privateStateProvider
    };

    // Both removals read the chain before either is submitted, so both are built against counter 0.
    // The first is submitted once the second is ready to submit, and the second only after the first
    // has finalized.
    const staleReady = signal();
    const firstFinalized = signal();
    const submitFirst = wallet1.submitTx.bind(wallet1);
    const submitStale = wallet2.submitTx.bind(wallet2);
    vi.spyOn(wallet1, 'submitTx').mockImplementation(async (tx) => {
      await staleReady.released;
      return submitFirst(tx);
    });
    vi.spyOn(wallet2, 'submitTx').mockImplementation(async (tx) => {
      staleReady.release();
      await firstFinalized.released;
      return submitStale(tx);
    });

    const first = submitRemoveVerifierKeyTx(counterProviders, CompiledCounterContract, contractAddress, CIRCUIT_ID_RESET);
    const stale = submitRemoveVerifierKeyTx(stalePayer, CompiledCounterContract, contractAddress, CIRCUIT_ID_DECREMENT);
    // Neither waits on a removal that has already settled.
    void first.finally(firstFinalized.release).catch(() => undefined);
    void stale.finally(staleReady.release).catch(() => undefined);
    const [firstOutcome, staleOutcome] = await Promise.allSettled([first, stale]);

    if (firstOutcome.status === 'rejected') {
      throw firstOutcome.reason;
    }
    if (staleOutcome.status === 'fulfilled') {
      throw new Error(
        `The removal of '${CIRCUIT_ID_DECREMENT}' returned status '${staleOutcome.value.public.status}' ` +
          'instead of throwing TxFailedError: either midnight-js did not throw, or the removal was built ' +
          'after the first had landed'
      );
    }
    const failed: unknown = staleOutcome.reason;
    if (!(failed instanceof TxFailedError)) {
      throw new Error(`The removal of '${CIRCUIT_ID_DECREMENT}' failed with something other than TxFailedError`, {
        cause: failed
      });
    }
    expect(failed.operation).toBe('remove-verifier-key');
    expect(failed.record.status).toBe(FailFallible);
    expect(failed.record.blockHeight).toBeGreaterThan(firstOutcome.value.public.blockHeight);
    expect(failed.message).toContain(`the update for '${CIRCUIT_ID_DECREMENT}' was not applied`);

    const state = await readContractState(counterProviders, contractAddress);
    expect(state.maintenanceAuthority.counter).toBe(1n);
    expect(state.operation(CIRCUIT_ID_RESET)?.verifierKey).toBeUndefined();
    expect(state.operation(CIRCUIT_ID_DECREMENT)?.verifierKey).toBeDefined();
  });
});
