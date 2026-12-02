/*
 * This file is part of midnight-js.
 * Copyright (C) Midnight Foundation
 * SPDX-License-Identifier: Apache-2.0
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 * http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import {
  type CallTxOptionsWithPrivateStateId,
  type FinalizedDeployTxData,
  submitCallTx,
  withContractScopedTransaction
} from '@midnightntwrk/midnight-js-contracts';
import { type ContractAddress } from '@midnightntwrk/midnight-js-protocol/v9';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import type { EnvironmentConfiguration, MidnightWalletProvider, TestEnvironment } from '@midnightntwrk/testkit-js';
import { createLogger, getTestEnvironment, initializeMidnightProviders } from '@midnightntwrk/testkit-js';
import path from 'path';
import pino from 'pino';

import { CompiledDoubleCounterContract } from '../src/contract';
import * as api from '../src/double-counter-api';
import { CounterConfiguration } from '../src/double-counter-api';
import {
  CounterPrivateStateId,
  type CounterProviders,
  type DeployedCounterContract,
  type DoubleCounterContract,
  privateStateZero
} from '../src/types/double-counter-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `scoped_tx_contracts_${new Date().toISOString()}.log`)
);

describe('Scoped Transaction Contract Tests', () => {
  let providers: CounterProviders;
  let finalizedDeployTxData: FinalizedDeployTxData<DoubleCounterContract>;
  let deployedContract: DeployedCounterContract;
  let contractAddress: ContractAddress;
  let testEnvironment: TestEnvironment;
  let wallet: MidnightWalletProvider;
  let environmentConfiguration: EnvironmentConfiguration;
  let contractConfiguration: CounterConfiguration;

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
    finalizedDeployTxData = deployedContract.deployTxData;
    contractAddress = finalizedDeployTxData.public.contractAddress;
  });

  afterAll(async () => {
    await testEnvironment.shutdown();
  });

  test('should submit scoped transaction that calls circuit in contract [@slow]', async () => {
    const counterValue1 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue1).toBeDefined();
    expect(counterValue1?.at(0)).toBeDefined();

    const privateState1 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);
    expect(privateState1).toBeDefined();

    const callTxOptions: CallTxOptionsWithPrivateStateId<DoubleCounterContract, 'increment1'> = {
      compiledContract: CompiledDoubleCounterContract,
      contractAddress,
      circuitId: 'increment1',
      privateStateId: CounterPrivateStateId,
      args: [1n] as [bigint]
    };
    const callTxData = await withContractScopedTransaction<DoubleCounterContract>(providers, async (txCtx) => {
      await submitCallTx(providers, callTxOptions, txCtx);
      await submitCallTx(providers, callTxOptions, txCtx);
    });
    expect(callTxData.private.nextPrivateState.privateCounter).toEqual(privateState1!.privateCounter + 2);

    const counterValue2 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue2).toBeDefined();
    const ticker1 = counterValue1?.at(0);
    expect(counterValue2!.at(0)!).toEqual(ticker1! + 2n);
    const ticker2 = counterValue1?.at(1);
    expect(counterValue2!.at(1)!).toEqual(ticker2!);

    const counterPS = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);
    expect(counterPS).toBeDefined();
    expect(counterPS!.privateCounter).toEqual(privateState1!.privateCounter + 2);
  });

  test('should submit scoped transaction that calls 2 different circuits in contract [@slow]', async () => {
    const counterValue1 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue1).toBeDefined();
    expect(counterValue1?.at(0)).toBeDefined();

    const privateState1 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);
    expect(privateState1).toBeDefined();

    const callTxOptions1: CallTxOptionsWithPrivateStateId<DoubleCounterContract, 'increment1'> = {
      compiledContract: CompiledDoubleCounterContract,
      contractAddress,
      circuitId: 'increment1',
      privateStateId: CounterPrivateStateId,
      args: [1n] as [bigint]
    } as CallTxOptionsWithPrivateStateId<DoubleCounterContract, 'increment1'>;
    const callTxOptions2: CallTxOptionsWithPrivateStateId<DoubleCounterContract, 'increment2'> = {
      compiledContract: CompiledDoubleCounterContract,
      contractAddress,
      circuitId: 'increment2',
      privateStateId: CounterPrivateStateId,
      args: [5n] as [bigint]
    };
    const callTxData = await withContractScopedTransaction<DoubleCounterContract>(providers, async (txCtx) => {
      await submitCallTx(providers, callTxOptions1, txCtx);
      await submitCallTx(providers, callTxOptions2, txCtx);
    });
    expect(callTxData.private.nextPrivateState.privateCounter).toEqual(privateState1!.privateCounter + 2);

    const counterValue2 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue2).toBeDefined();
    const ticker1 = counterValue1?.at(0);
    expect(counterValue2!.at(0)).toEqual(ticker1! + 1n);
    const ticker2 = counterValue1?.at(1);
    expect(counterValue2!.at(1)).toEqual(ticker2! + 5n);

    const counterPS = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);
    expect(counterPS).toBeDefined();
    expect(counterPS!.privateCounter).toEqual(privateState1!.privateCounter + 2);
  });

  test('should submit scoped transaction that calls 2 circuits in contract and DOES NOT preserve execution order [@slow]', async () => {
    const counterValue1 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue1).toBeDefined();
    expect(counterValue1?.at(0)).toBeDefined();

    const privateState1 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);
    expect(privateState1).toBeDefined();

    const callTxOptions1: CallTxOptionsWithPrivateStateId<DoubleCounterContract, 'increment2'> = {
      compiledContract: CompiledDoubleCounterContract,
      contractAddress,
      circuitId: 'increment2',
      privateStateId: CounterPrivateStateId,
      args: [1n] as [bigint]
    };
    // Annotated at the contract's whole circuit union, not at `'reset'` alone. The scope's
    // `Ledger9TransactionContext` is typed at that union, so `submitCallTx` resolves `args` at it too --
    // `[] | [amount_0: bigint]`, a required member. At the narrow `'reset'` the options carry no
    // `args` at all, and so are not assignable to it. `increment2` above needs no such widening:
    // it takes an argument, so its narrow type already has the member.
    const callTxOptions2: CallTxOptionsWithPrivateStateId<
      DoubleCounterContract,
      Contract.ProvableCircuitId<DoubleCounterContract>
    > = {
      compiledContract: CompiledDoubleCounterContract,
      contractAddress,
      circuitId: 'reset',
      privateStateId: CounterPrivateStateId,
      args: []
    };
    const callTxData = await withContractScopedTransaction<DoubleCounterContract>(providers, async (txCtx) => {
      await submitCallTx(providers, callTxOptions1, txCtx);
      await submitCallTx(providers, callTxOptions2, txCtx);
    });
    expect(callTxData.private.nextPrivateState.privateCounter).toEqual(privateState1!.privateCounter + 2);

    const counterValue2 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue2).toBeDefined();
    expect(counterValue2!.at(0)).toEqual(0n);
    // We don't know the order of execution, so the second ticker can be either reset to 0 or incremented by 1
    expect([0n, 1n]).toContain(counterValue2!.at(1));

    const counterPS = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);
    expect(counterPS).toBeDefined();
    expect(counterPS!.privateCounter).toEqual(privateState1!.privateCounter + 2);
  });

  test('should not submit scoped transaction when one circuit call fails [@slow]', async () => {
    const aboveMaxValue = 65535n + 1n;
    const counterValue1 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue1?.at(0)).toBeDefined();

    const privateState1 = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);
    expect(privateState1).toBeDefined();

    const callTxOptions: CallTxOptionsWithPrivateStateId<DoubleCounterContract, 'increment1'> = {
      compiledContract: CompiledDoubleCounterContract,
      contractAddress,
      circuitId: 'increment1',
      privateStateId: CounterPrivateStateId,
      args: [1n] as [bigint]
    };

    const invalidCallTxOptions: CallTxOptionsWithPrivateStateId<DoubleCounterContract, 'increment1'> = {
      compiledContract: CompiledDoubleCounterContract,
      contractAddress: contractAddress,
      circuitId: 'increment1',
      privateStateId: CounterPrivateStateId,
      args: [aboveMaxValue] as [bigint]
    };

    await expect(
      withContractScopedTransaction<DoubleCounterContract>(providers, async (txCtx) => {
        await submitCallTx(providers, callTxOptions, txCtx);
        await submitCallTx(providers, invalidCallTxOptions, txCtx);
      })
    ).rejects.toThrow(
      "type error: increment1 argument 1 (argument 2 as invoked from Typescript) at double-counter.compact line 8 char 1; expected value of type Uint<0..65536> but received 65536n"
    );

    const counterValue2 = await api.getCounterLedgerState(providers, contractAddress);
    expect(counterValue2).toBeDefined();
    const ticker1 = counterValue1?.at(0);
    expect(counterValue2!.at(0)).toEqual(ticker1);

    const counterPS = await api.getCounterPrivateState(providers, contractAddress, CounterPrivateStateId);
    expect(counterPS).toBeDefined();
    expect(counterPS!.privateCounter).toEqual(privateState1!.privateCounter);
  });

  test('writes a scoped transaction failure to a pino loggerProvider as one structured line', async () => {
    // Arrange
    const lines: Record<string, unknown>[] = [];
    const loggerProvider = pino({ level: 'error' }, { write: (line: string) => lines.push(JSON.parse(line)) });
    const failure = new Error('scope body failed');

    // Act
    const rejection = withContractScopedTransaction<DoubleCounterContract>(
      { ...providers, loggerProvider },
      async () => {
        throw failure;
      },
      { scopeName: 'pinoScope' }
    );

    // Assert
    await expect(rejection).rejects.toBe(failure);
    expect(lines).toEqual([
      expect.objectContaining({
        msg: expect.stringContaining("'pinoScope' failed while executing"),
        scopeName: 'pinoScope',
        phase: 'executing',
        err: expect.objectContaining({ message: 'scope body failed', stack: failure.stack })
      })
    ]);
    expect(lines[0]).not.toHaveProperty('0');
  });
});
