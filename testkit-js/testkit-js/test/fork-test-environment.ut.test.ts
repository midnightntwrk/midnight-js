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

import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import pino from 'pino';

import type { ProofServerContainer } from '../src/proof-server-container';
import type { EnvironmentConfiguration } from '../src/test-environment/environment-configuration';
import { ForkTestEnvironment } from '../src/test-environment/test-environments/fork-test-environment';
import { GENESIS_MINT_WALLET_SEEDS } from '../src/test-environment/test-environments/genesis-mint-wallet-seeds';
import { MidnightWalletProvider } from '../src/wallet/midnight-wallet-provider';

const silentLogger = pino({ level: 'silent' });

const injectedProofServer: ProofServerContainer = {
  stop: () => Promise.resolve(),
  getUrl: () => 'http://127.0.0.1:6300'
};

describe('[Unit tests] ForkTestEnvironment', () => {
  describe('before the stack is started', () => {
    it('should report that the chain has not forked', () => {
      const environment = new ForkTestEnvironment(silentLogger);

      expect(environment.hasForked).toBe(false);
    });

    it('should refuse to hand out a configuration instead of returning undefined fields', () => {
      const environment = new ForkTestEnvironment(silentLogger);

      expect(() => environment.getEnvironmentConfiguration()).toThrow('has not been started');
    });

    it.each([
      ['getPreForkProofServer', (env: ForkTestEnvironment) => env.getPreForkProofServer()],
      ['getPostForkProofServer', (env: ForkTestEnvironment) => env.getPostForkProofServer()]
    ])('should refuse to resolve a mapped port from %s', (_name, read) => {
      const environment = new ForkTestEnvironment(silentLogger);

      expect(() => read(environment)).toThrow('has not been started');
    });

    it('should refuse to read the chain', async () => {
      const environment = new ForkTestEnvironment(silentLogger);

      await expect(environment.specVersionAtFinalizedHead()).rejects.toThrow('has not been started');
    });

    it('should tear down without error, so a failed start does not fail the teardown too', async () => {
      const environment = new ForkTestEnvironment(silentLogger);

      await expect(environment.shutdown()).resolves.toBeUndefined();
    });

    it('should capture no logs, and leave no directory behind, when there is no stack to read', async () => {
      const environment = new ForkTestEnvironment(silentLogger);
      const directory = path.join(tmpdir(), `fork-capture-${randomUUID()}`);

      await expect(environment.captureContainerLogs(directory)).resolves.toEqual([]);
      // The DIRECTORY matters, not just the empty list: creating it would leave the CI upload step
      // warning about an empty artifact on every run that failed before the stack came up, which
      // reads as "the logs were lost" rather than "there were none to take".
      expect(existsSync(directory)).toBe(false);
    });
  });

  describe('start', () => {
    it('should reject an injected proof server before reaching Docker', async () => {
      const environment = new ForkTestEnvironment(silentLogger);

      await expect(environment.start(injectedProofServer)).rejects.toThrow('cannot take an injected one');
    });
  });

  describe('startMidnightWalletProviders', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should refuse on the ledger 8 to ledger 9 crossing, where a wallet has not been verified', async () => {
      const environment = new ForkTestEnvironment(silentLogger);

      await expect(environment.startMidnightWalletProviders()).rejects.toThrow(
        'Wallets are supported on the ledger 9 to ledger 10 crossing only'
      );
    });

    it('should refuse to start a wallet before the stack is started', async () => {
      const environment = new ForkTestEnvironment(silentLogger, 'v9-to-v10');

      await expect(environment.startMidnightWalletProviders()).rejects.toThrow('has not been started');
    });

    it('should refuse more wallets than the genesis block funds', async () => {
      const environment = new ForkTestEnvironment(silentLogger, 'v9-to-v10');

      await expect(environment.startMidnightWalletProviders(5)).rejects.toThrow(
        'Maximum supported number of wallets for this environment reached: 4'
      );
    });

    it.each([-1, 1.5, Number.NaN])('should refuse to start %s wallets', async (amount) => {
      const environment = new ForkTestEnvironment(silentLogger, 'v9-to-v10');

      await expect(environment.startMidnightWalletProviders(amount)).rejects.toThrow(
        `The number of wallets to start must be a whole number, zero or more, not ${amount}`
      );
    });

    it('should not hand out a genesis wallet twice after a refused call', async () => {
      // Arrange
      const environment = new ForkTestEnvironment(silentLogger, 'v9-to-v10');
      vi.spyOn(environment, 'getEnvironmentConfiguration').mockReturnValue({} as EnvironmentConfiguration);
      const seeds: string[] = [];
      vi.spyOn(MidnightWalletProvider, 'build').mockImplementation(async (_logger, _configuration, seed) => {
        seeds.push(seed ?? 'no seed');
        return { start: () => Promise.resolve(), stop: () => Promise.resolve() } as MidnightWalletProvider;
      });

      // Act
      await environment.getMidnightWalletProvider();
      await environment.startMidnightWalletProviders(-1).catch(() => undefined);
      await environment.getMidnightWalletProvider();

      // Assert
      expect(seeds).toEqual(GENESIS_MINT_WALLET_SEEDS.slice(0, 2));
    });

    it('should hand a different genesis wallet to each of two concurrent calls', async () => {
      // Arrange
      const environment = new ForkTestEnvironment(silentLogger, 'v9-to-v10');
      vi.spyOn(environment, 'getEnvironmentConfiguration').mockReturnValue({} as EnvironmentConfiguration);
      const seeds: string[] = [];
      vi.spyOn(MidnightWalletProvider, 'build').mockImplementation(async (_logger, _configuration, seed) => {
        seeds.push(seed ?? 'no seed');
        return { start: () => Promise.resolve(), stop: () => Promise.resolve() } as MidnightWalletProvider;
      });

      // Act
      await Promise.all([environment.getMidnightWalletProvider(), environment.getMidnightWalletProvider()]);
      await environment.getMidnightWalletProvider();

      // Assert
      expect(seeds).toEqual(GENESIS_MINT_WALLET_SEEDS.slice(0, 3));
    });
  });
});
