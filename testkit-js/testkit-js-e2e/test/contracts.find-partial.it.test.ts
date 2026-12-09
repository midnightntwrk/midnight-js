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
  findDeployedContract,
  submitRemoveVerifierKeyTx
} from '@midnightntwrk/midnight-js-contracts';
import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import type { ContractAddress } from '@midnightntwrk/midnight-js-protocol/v9';
import { SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import {
  createLogger,
  type EnvironmentConfiguration,
  getTestEnvironment,
  type MidnightWalletProvider,
  type TestEnvironment
} from '@midnightntwrk/testkit-js';
import path from 'path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

import * as api from '../src/counter-api';
import { CIRCUIT_ID_DECREMENT, CIRCUIT_ID_INCREMENT, CIRCUIT_ID_RESET, CompiledCounterContract } from '../src/counter-api';
import { type CounterCircuit, CounterPrivateStateId, type CounterProviders } from '../src/types/counter-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `contracts_find_partial_${new Date().toISOString()}.log`)
);

const findCounter = (
  providers: CounterProviders,
  contractAddress: ContractAddress,
  circuitIds?: readonly CounterCircuit[]
) =>
  findDeployedContract(providers, {
    compiledContract: CompiledCounterContract,
    contractAddress,
    privateStateId: CounterPrivateStateId,
    ...(circuitIds === undefined ? {} : { circuitIds })
  });

// A contract whose `reset` circuit has no verifier key on chain: the shape a dApp has when it deploys
// some circuits first and adds the rest later through maintenance updates. Built from a full deploy
// whose `reset` key is then removed, so the chain state is a real one rather than a mock.
//
// The tests share that contract and run in file order: the last one inserts the missing key.
describe('Contracts API findDeployedContract with circuitIds [partly deployed contract]', () => {
  let testEnvironment: TestEnvironment;
  let wallet: MidnightWalletProvider;
  let environmentConfiguration: EnvironmentConfiguration;
  let counterProviders: CounterProviders;
  let contractAddress: ContractAddress;

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    environmentConfiguration = await testEnvironment.start();
    api.setLogger(logger);
    wallet = await testEnvironment.getMidnightWalletProvider();
    ({ counterProviders, contractAddress } = await api.deployCounterContract(wallet, environmentConfiguration));
    const removal = await submitRemoveVerifierKeyTx(
      counterProviders,
      CompiledCounterContract,
      contractAddress,
      CIRCUIT_ID_RESET
    );
    expect(removal.public.status).toEqual(SucceedEntirely);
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

  test('without circuitIds, refuses the contract and names the circuit with no key', async () => {
    const error = await findCounter(counterProviders, contractAddress).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ContractTypeError);
    expect((error as ContractTypeError).circuitIds).toEqual([CIRCUIT_ID_RESET]);
  });

  test('naming only circuits that have keys, finds the contract and a named circuit lands [@slow]', async () => {
    const found = await findCounter(counterProviders, contractAddress, [CIRCUIT_ID_INCREMENT, CIRCUIT_ID_DECREMENT]);
    expect(found.contractAddress).toEqual(contractAddress);
    const roundBefore = await api.getCounterLedgerState(counterProviders, contractAddress);

    const finalized = await found.callTx.increment();

    expect(finalized.public.status).toEqual(SucceedEntirely);
    expect(await api.getCounterLedgerState(counterProviders, contractAddress)).toEqual((roundBefore ?? 0n) + 1n);
  });

  test('a circuit that was not named is refused before a proof is requested', async () => {
    const found = await findCounter(counterProviders, contractAddress, [CIRCUIT_ID_INCREMENT]);
    const proveTx = vi.spyOn(counterProviders.proofProvider, 'proveTx');

    // `decrement` has its key on chain and `decrement(0)` runs at any count, so without the
    // refusal this call would go on to prove. A circuit with no key would fail before proving anyway.
    const error = await found.callTx.decrement(0n).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(InvalidArgumentError);
    expect((error as Error).message).toContain(`Circuit '${CIRCUIT_ID_DECREMENT}' was not checked`);
    expect(proveTx).not.toHaveBeenCalled();
  });

  test('the missing key is added through the partial handle, after which the whole contract is found [@slow]', async () => {
    const partial = await findCounter(counterProviders, contractAddress, [CIRCUIT_ID_INCREMENT]);
    const resetVerifierKey = await counterProviders.zkConfigProvider.getVerifierKey(CIRCUIT_ID_RESET);

    const insertion = await partial.circuitMaintenanceTx.reset.insertVerifierKey(resetVerifierKey);
    expect(insertion.public.status).toEqual(SucceedEntirely);

    // The check ran when the handle was made, so the old handle still refuses `reset`.
    await expect(partial.callTx.reset()).rejects.toThrow(InvalidArgumentError);

    const whole = await findCounter(counterProviders, contractAddress);
    const finalized = await whole.callTx.reset();

    expect(finalized.public.status).toEqual(SucceedEntirely);
    expect(await api.getCounterLedgerState(counterProviders, contractAddress)).toEqual(0n);
  });
});
