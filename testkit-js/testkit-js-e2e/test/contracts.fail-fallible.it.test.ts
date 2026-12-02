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
import { FailFallible, SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import {
  createLogger,
  type EnvironmentConfiguration,
  getTestEnvironment,
  initializeMidnightProviders,
  type MidnightWalletProvider,
  type TestEnvironment
} from '@midnightntwrk/testkit-js';
import path from 'path';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

import * as api from '../src/counter-api';
import { CIRCUIT_ID_DECREMENT, CIRCUIT_ID_RESET, CompiledCounterContract, CounterConfiguration } from '../src/counter-api';
import type { CounterProviders } from '../src/types/counter-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `contracts_fail_fallible_${new Date().toISOString()}.log`)
);

const MAX_RACE_ATTEMPTS = 3;

interface RaceResult {
  readonly contractAddress: ContractAddress;
  readonly providers: CounterProviders;
  readonly winner: { readonly circuitId: string; readonly blockHeight: number };
  readonly loser: { readonly circuitId: string; readonly error: TxFailedError };
}

const readContractState = async (providers: CounterProviders, contractAddress: ContractAddress) => {
  const read = await providers.publicDataProvider.queryContractState(contractAddress);
  if (read == null) {
    throw new Error(`No contract state at '${contractAddress}'`);
  }
  return read.contractState.deserialize({ v9: ContractState });
};

// A maintenance update carries the authority counter it was built against, and the ledger checks it
// only when it applies the update, in the fallible phase. Two removals started together are both
// built against the same counter; when they land in the same block, the second to apply fails that
// check and is recorded as FailFallible. Each pays its fee from its own wallet, so neither can fail
// on a spent fee coin instead.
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

  const raceTwoRemovals = async (): Promise<RaceResult | undefined> => {
    const { counterProviders, contractAddress } = await api.deployCounterContract(wallet1, environmentConfiguration);
    // Shares the store holding the signing key; pays from the second wallet.
    const secondPayer: CounterProviders = {
      ...initializeMidnightProviders(wallet2, environmentConfiguration, new CounterConfiguration(`fail-fallible-${Date.now()}`)),
      privateStateProvider: counterProviders.privateStateProvider
    };
    const circuits = [CIRCUIT_ID_RESET, CIRCUIT_ID_DECREMENT] as const;
    const outcomes = await Promise.allSettled([
      submitRemoveVerifierKeyTx(counterProviders, CompiledCounterContract, contractAddress, circuits[0]),
      submitRemoveVerifierKeyTx(secondPayer, CompiledCounterContract, contractAddress, circuits[1])
    ]);
    const won = outcomes.findIndex((o) => o.status === 'fulfilled');
    const lost = outcomes.findIndex((o) => o.status === 'rejected');
    const failedButReturned = outcomes.find(
      (o) => o.status === 'fulfilled' && o.value.public.status !== SucceedEntirely
    ) as PromiseFulfilledResult<Awaited<ReturnType<typeof submitRemoveVerifierKeyTx>>> | undefined;
    if (failedButReturned !== undefined) {
      throw new Error(
        `A removal recorded as '${failedButReturned.value.public.status}' was returned as a result instead of thrown as TxFailedError`
      );
    }
    if (won === -1 || lost === -1) {
      logger.warn(`Race did not split: ${outcomes.map((o) => o.status).join(', ')}`);
      return undefined;
    }
    const reason = (outcomes[lost] as PromiseRejectedResult).reason;
    if (!(reason instanceof TxFailedError)) {
      // The node can refuse the later update at submission instead, when the first has already
      // been applied by the time it is checked.
      logger.warn(`Race lost at submission rather than on chain: ${String(reason)}`);
      return undefined;
    }
    const winner = (outcomes[won] as PromiseFulfilledResult<Awaited<ReturnType<typeof submitRemoveVerifierKeyTx>>>).value;
    expect(winner.public.status).toEqual(SucceedEntirely);
    return {
      contractAddress,
      providers: counterProviders,
      winner: { circuitId: circuits[won], blockHeight: winner.public.blockHeight },
      loser: { circuitId: circuits[lost], error: reason }
    };
  };

  test('the losing update is reported as not applied, and the chain still holds its key [@slow]', async () => {
    let race: RaceResult | undefined;
    for (let attempt = 1; race === undefined && attempt <= MAX_RACE_ATTEMPTS; attempt++) {
      race = await raceTwoRemovals();
    }
    if (race === undefined) {
      throw new Error(
        `No FailFallible maintenance update in ${MAX_RACE_ATTEMPTS} attempts: the two removals never landed in the same block.`
      );
    }
    const { error } = race.loser;

    expect(error.operation).toBe('remove-verifier-key');
    expect(error.record.status).toBe(FailFallible);
    expect(error.record.blockHeight).toBe(race.winner.blockHeight);
    expect(error.message).toContain(`the update for '${race.loser.circuitId}' was not applied`);

    const state = await readContractState(race.providers, race.contractAddress);
    expect(state.maintenanceAuthority.counter).toBe(1n);
    expect(state.operation(race.winner.circuitId)?.verifierKey).toBeUndefined();
    expect(state.operation(race.loser.circuitId)?.verifierKey).toBeDefined();
  });
});
