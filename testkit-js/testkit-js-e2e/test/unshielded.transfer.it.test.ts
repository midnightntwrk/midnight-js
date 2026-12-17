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

import { deployContract, ProviderFailedError, submitCallTx } from '@midnightntwrk/midnight-js-contracts';
import { type ContractAddress, sampleSigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import {
  atLedger9,
  type ContractConfiguration,
  createLogger,
  type EnvironmentConfiguration,
  expectSuccessfulDeployTx,
  getTestEnvironment,
  initializeMidnightProviders,
  type MidnightWalletProvider,
  type TestEnvironment
} from '@midnightntwrk/testkit-js';
import path from 'path';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

import { CompiledUnshieldedContract } from '../src/contract';
import {
  type UnshieldedContractCircuit,
  type UnshieldedContractProviders
} from '../src/types/unshielded-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `unshielded_${new Date().toISOString()}.log`)
);

class UnshieldedConfiguration implements ContractConfiguration {
  constructor(private suffix = Date.now().toString()) {}

  get privateStateStoreName(): string {
    return `unshielded-private-store-${this.suffix}`;
  }

  get zkConfigPath(): string {
    return path.resolve(__dirname, '../dist/contract/compiled/unshielded');
  }
}

describe('Unshielded tokens', () => {
  const MINT_AMOUNT = 1_000_000n;
  const DOMAIN_SEPARATOR = new Uint8Array(32).fill(1);

  let testEnvironment: TestEnvironment;
  let wallet: MidnightWalletProvider;
  let environmentConfiguration: EnvironmentConfiguration;
  let providers: UnshieldedContractProviders;
  let contractAddress: ContractAddress;
  let contractConfiguration: UnshieldedConfiguration;
  let mintedTokensColor: Uint8Array;
  let unshieldedAddressBytes: Uint8Array;

  beforeEach(() => {
    logger.info(`Running test=${expect.getState().currentTestName}`);
  });

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    environmentConfiguration = await testEnvironment.start();
    wallet = await testEnvironment.getMidnightWalletProvider();
    unshieldedAddressBytes = new Uint8Array(
      Buffer.from((await wallet.wallet.unshielded.getAddress()).hexString, 'hex')
    );
    contractConfiguration = new UnshieldedConfiguration();

    providers = initializeMidnightProviders(wallet, environmentConfiguration, contractConfiguration);

    const deployTxOptions = {
      compiledContract: CompiledUnshieldedContract,
      signingKey: sampleSigningKey(),
      initialPrivateState: undefined
    };

    const deployedContract = await deployContract(providers, deployTxOptions);
    await expectSuccessfulDeployTx(providers, atLedger9(deployedContract.deployTxData), deployTxOptions);
    contractAddress = deployedContract.deployTxData.public.contractAddress;

    logger.info(`Deployed unshielded contract at address: ${contractAddress}`);
  });

  afterAll(async () => {
    await testEnvironment.shutdown();
  });

  describe('Custom color', () => {
    beforeAll(async () => {
      logger.info('Minting tokens');
      const mintTxData = await submitCallTx(providers, {
        compiledContract: CompiledUnshieldedContract,
        contractAddress,
        circuitId: 'mintUnshieldedToSelfTest' as UnshieldedContractCircuit,
        args: [DOMAIN_SEPARATOR, MINT_AMOUNT]
      });

      expect(mintTxData.public.status).toBe(SucceedEntirely);
      mintedTokensColor = mintTxData.private.result as Uint8Array;

      logger.info(`Minted initial tokens: ${JSON.stringify(mintTxData)}`);
    });

    test('should mint different tokens', async () => {
      const ANOTHER_DOMAIN_SEPARATOR = new Uint8Array(32).fill(2);

      const mintTxData = await submitCallTx(providers, {
        compiledContract: CompiledUnshieldedContract,
        contractAddress,
        circuitId: 'mintUnshieldedToSelfTest' as UnshieldedContractCircuit,
        args: [ANOTHER_DOMAIN_SEPARATOR, MINT_AMOUNT]
      });

      expect(mintTxData.public.status).toBe(SucceedEntirely);
      expect(mintTxData.public.unshielded).toBeDefined();
      expect(mintTxData.private.result).toBeInstanceOf(Uint8Array);
      expect(mintTxData.private.result).toHaveLength(32);

      const created = mintTxData.public.unshielded.created;
      const spent = mintTxData.public.unshielded.spent;
      expect(created.length).toEqual(0);
      expect(spent.length).toEqual(0);
    });

    test('should receive tokens - invalid', async () => {
      const rejection = submitCallTx(providers, {
        compiledContract: CompiledUnshieldedContract,
        contractAddress,
        circuitId: 'receiveUnshieldedTest' as UnshieldedContractCircuit,
        args: [DOMAIN_SEPARATOR, MINT_AMOUNT]
      });

      await expect(rejection).rejects.toBeInstanceOf(ProviderFailedError);
      await expect(rejection).rejects.toMatchObject({
        method: 'balanceTx',
        cause: { message: expect.stringMatching(/Wallet\.InsufficientFunds.*: Insufficient funds$/) }
      });
    });

    test('should send tokens to wallet', async () => {
      const txData = await submitCallTx(providers, {
        compiledContract: CompiledUnshieldedContract,
        contractAddress,
        circuitId: 'sendUnshieldedToUserTest' as UnshieldedContractCircuit,
        args: [mintedTokensColor, MINT_AMOUNT / 10n, { bytes: unshieldedAddressBytes }]
      });

      expect(txData.public.status).toBe(SucceedEntirely);
      expect(txData.public.unshielded).toBeDefined();

      const created = txData.public.unshielded.created;
      const spent = txData.public.unshielded.spent;
      expect(spent.length).toEqual(0);
      expect(created.length).toEqual(1);
    });

    test('should receive tokens from wallet', async () => {
      const sendAmount = MINT_AMOUNT / 10n;

      await submitCallTx(providers, {
        compiledContract: CompiledUnshieldedContract,
        contractAddress,
        circuitId: 'sendUnshieldedToUserTest' as UnshieldedContractCircuit,
        args: [mintedTokensColor, sendAmount, { bytes: unshieldedAddressBytes }]
      });

      const txData = await submitCallTx(providers, {
        compiledContract: CompiledUnshieldedContract,
        contractAddress,
        circuitId: 'receiveUnshieldedTest' as UnshieldedContractCircuit,
        args: [mintedTokensColor, sendAmount]
      });

      expect(txData.public.status).toBe(SucceedEntirely);
      expect(txData.public.unshielded).toBeDefined();

      const spent = txData.public.unshielded.spent;
      expect(spent.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Native color', () => {
    test('should transfer night from wallet to contract - receiveNightTokens', async () => {
      const txData = await submitCallTx(providers, {
        compiledContract: CompiledUnshieldedContract,
        contractAddress,
        circuitId: 'receiveNightTokens' as UnshieldedContractCircuit,
        args: [1_000n]
      });

      expect(txData.public.status).toBe(SucceedEntirely);
      expect(txData.public.unshielded).toBeDefined();

      const spent = txData.public.unshielded.spent;
      const created = txData.public.unshielded.created;
      expect(spent.length).toEqual(1);
      expect(created.length).toEqual(1);
    });

    test('should transfer night to wallet - sendNightTokensToUser', async () => {
      const receiveAmount = 2_000n;

      await submitCallTx(providers, {
        compiledContract: CompiledUnshieldedContract,
        contractAddress,
        circuitId: 'receiveNightTokens' as UnshieldedContractCircuit,
        args: [receiveAmount]
      });

      const txData = await submitCallTx(providers, {
        compiledContract: CompiledUnshieldedContract,
        contractAddress,
        circuitId: 'sendNightTokensToUser' as UnshieldedContractCircuit,
        args: [receiveAmount/2n, { bytes: unshieldedAddressBytes }]
      });

      expect(txData.public.status).toBe(SucceedEntirely);
      expect(txData.public.unshielded).toBeDefined();

      const spent = txData.public.unshielded.spent;
      const created = txData.public.unshielded.created;
      expect(spent.length).toEqual(0);
      expect(created.length).toEqual(1);
    });
  });
});
