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
  type IndexerPublicDataProvider,
  indexerPublicDataProvider
} from '@midnightntwrk/midnight-js-indexer-public-data-provider';
import { protocolVersionToLedger, versionOfRecord } from '@midnightntwrk/midnight-js-protocol';
import type { BlockHeightConfig, BlockInfo } from '@midnightntwrk/midnight-js-types';
import { createLogger, type EnvironmentConfiguration, ForkTestEnvironment } from '@midnightntwrk/testkit-js';
import path from 'path';

import { MINUTE } from '../src/constants';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `fork_v10_${new Date().toISOString()}.log`)
);

/** Indexer lag alone: the chain is already finalized past the applying block when `enactFork` returns. */
const INDEXER_CATCHUP_TIMEOUT = 2 * MINUTE;

/** See `fork.head-flip.it.test.ts` for why these are sized the way they are. */
const FORK_CROSSING_TIMEOUT = 18 * MINUTE;
const FORK_STARTUP_TIMEOUT = 20 * MINUTE;
const FAST_ASSERTION_TIMEOUT = 1 * MINUTE;

const waitForHeadVersion = async (
  provider: IndexerPublicDataProvider,
  expected: string,
  deadline: number
): Promise<number> => {
  let lastError: unknown;
  let lastEra: string | undefined;
  let lastProtocolVersion: number | undefined;
  for (;;) {
    try {
      lastProtocolVersion = await provider.queryLatestProtocolVersion();
      lastEra = protocolVersionToLedger(lastProtocolVersion);
      lastError = undefined;
      if (lastEra === expected) {
        return lastProtocolVersion;
      }
    } catch (error) {
      lastError = error;
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `Indexer never reported a '${expected}' head; it is still on '${lastEra ?? 'an unreadable version'}' ` +
          `(protocolVersion ${String(lastProtocolVersion)})${lastError === undefined ? '' : `, last error: ${String(lastError)}`}`
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
};

const requireBlock = async (
  provider: IndexerPublicDataProvider,
  config?: BlockHeightConfig
): Promise<BlockInfo> => {
  const block = await provider.queryBlock(config);
  if (block === null) {
    throw new Error(
      `The indexer served no block for ${config === undefined ? 'the head' : `height ${config.blockHeight}`}`
    );
  }
  return block;
};

const proofServerVersion = async (baseUrl: string): Promise<string> => {
  const response = await fetch(`${baseUrl}/version`);
  if (!response.ok) {
    throw new Error(`${baseUrl}/version -> HTTP ${response.status} ${response.statusText}`);
  }
  return response.text();
};

// The ledger 9 -> ledger 10 twin of `fork.head-flip.it.test.ts`. Kept as its own file rather than a
// second crossing inside that one: each file stands a whole chain up, and a shared file would make
// one crossing's failure take the other's evidence down with it.
describe('Fork-crossing environment, ledger 9 to ledger 10', () => {
  let testEnvironment: ForkTestEnvironment;
  let preForkConfiguration: EnvironmentConfiguration;
  let publicDataProvider: IndexerPublicDataProvider;

  beforeAll(async () => {
    testEnvironment = new ForkTestEnvironment(logger, 'v9-to-v10');
    preForkConfiguration = await testEnvironment.start();
    publicDataProvider = indexerPublicDataProvider({
      queryURL: preForkConfiguration.indexer,
      subscriptionURL: preForkConfiguration.indexerWS
    });
  }, FORK_STARTUP_TIMEOUT);

  afterAll(async () => {
    try {
      await publicDataProvider?.dispose();
    } finally {
      await testEnvironment?.shutdown();
    }
  }, FORK_STARTUP_TIMEOUT);

  test(
    'reports a ledger-9 head before the fork and a ledger-10 head after it through one unchanged provider, ' +
      'and dates each block by the era it was produced in',
    async () => {
      // Arrange: the chain starts on the runtime genesis carries, which is ledger 9 here.
      const preForkBlock = await requireBlock(publicDataProvider);
      const beforeVersion = await publicDataProvider.queryLatestProtocolVersion();
      expect(protocolVersionToLedger(beforeVersion)).toBe('v9');
      expect(testEnvironment.hasForked).toBe(false);
      expect(testEnvironment.getEnvironmentConfiguration().proofServer).toBe(testEnvironment.getPreForkProofServer());

      // Act: enact the fork through governance, then let the indexer catch up.
      const enactment = await testEnvironment.enactFork();
      const afterVersion = await waitForHeadVersion(publicDataProvider, 'v10', Date.now() + INDEXER_CATCHUP_TIMEOUT);

      // Assert: the same provider instance, never reconfigured, now dates the head in the new era.
      expect(protocolVersionToLedger(afterVersion)).toBe('v10');
      expect(afterVersion).toBeGreaterThan(beforeVersion);
      // Read back from the node, a source independent of both the wait above and the record
      // `enactFork` returned.
      expect(await testEnvironment.specVersionAtFinalizedHead()).toBe(enactment.newSpecVersion);
      expect(enactment.newSpecVersion).toBeGreaterThan(enactment.oldSpecVersion);
      expect(enactment.appliedAtBlockHeight).toBeGreaterThan(0);
      expect(testEnvironment.hasForked).toBe(true);
      expect(testEnvironment.getEnvironmentConfiguration().proofServer).toBe(testEnvironment.getPostForkProofServer());

      // Assert: a block is dated by its own era, not by where the head is.
      const reReadPreFork = await requireBlock(publicDataProvider, {
        type: 'blockHeight',
        blockHeight: preForkBlock.height
      });
      const postForkBlock = await requireBlock(publicDataProvider);
      expect(reReadPreFork.hash).toBe(preForkBlock.hash);
      expect(versionOfRecord(reReadPreFork)).toBe('v9');
      expect(versionOfRecord(postForkBlock)).toBe('v10');
      expect(postForkBlock.height).toBeGreaterThan(reReadPreFork.height);
    },
    FORK_CROSSING_TIMEOUT
  );

  test(
    'serves a reachable proof server on each side of the boundary',
    async () => {
      const preForkProofServer = testEnvironment.getPreForkProofServer();
      const postForkProofServer = testEnvironment.getPostForkProofServer();

      expect(preForkProofServer).not.toBe(postForkProofServer);
      await expect(proofServerVersion(preForkProofServer)).resolves.toMatch(/\S/);
      await expect(proofServerVersion(postForkProofServer)).resolves.toMatch(/\S/);
    },
    FAST_ASSERTION_TIMEOUT
  );
});
