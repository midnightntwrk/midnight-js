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

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type * as Protocol from '@midnightntwrk/midnight-js-protocol';
import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol';
import type * as Version from '@midnightntwrk/midnight-js-protocol/version';
import { describe, expect, it, vi } from 'vitest';

import { NetworkVersionStateMismatchError } from '../errors';
import { resolveContractStateEra } from '../internal/era';
import { contractStateRead } from './test-mocks';

const { NEWER_ERA, NEWER_ERA_HEAD } = vi.hoisted(() => ({ NEWER_ERA: 'v10', NEWER_ERA_HEAD: 3_000_000 }));
const LEDGER8_HEAD = 1_000_000;
const LEDGER9_HEAD = 2_000_000;

vi.mock('@midnightntwrk/midnight-js-protocol/version', async (importOriginal) => {
  const actual = await importOriginal<typeof Version>();
  const eras: readonly string[] = [...actual.LEDGER_ERAS, NEWER_ERA];
  return {
    ...actual,
    LEDGER_ERAS: Object.freeze(eras),
    isNewerEra: (left: string, right: string): boolean => eras.indexOf(left) > eras.indexOf(right)
  };
});

vi.mock('@midnightntwrk/midnight-js-protocol', async (importOriginal) => {
  const actual = await importOriginal<typeof Protocol>();
  return {
    ...actual,
    protocolVersionToLedger: (...args: Parameters<typeof actual.protocolVersionToLedger>): string =>
      args[0] === NEWER_ERA_HEAD ? NEWER_ERA : actual.protocolVersionToLedger(...args)
  };
});

const FIXTURES_DIR = resolve(fileURLToPath(new URL('../../../../', import.meta.url)), 'testkit-js/testkit-js/src/fixtures/hf');
const ledger9State = contractStateRead(
  Uint8Array.from(Buffer.from(readFileSync(resolve(FIXTURES_DIR, 'state-migrated-v9.hex'), 'utf8').trim(), 'hex')),
  LEDGER9_HEAD
);
const newerEra: string = NEWER_ERA;

describe('resolveContractStateEra with an era newer than ledger 9', () => {
  it('accepts a ledger 9 state under a newer head without re-reading the head', async () => {
    // Arrange
    const pdp = { queryLatestProtocolVersion: vi.fn<() => Promise<number>>() };

    // Act
    const stateEra = await resolveContractStateEra(newerEra as LedgerEra, ledger9State, pdp);

    // Assert
    expect(stateEra).toBe('v9');
    expect(pdp.queryLatestProtocolVersion).not.toHaveBeenCalled();
  });

  it('blames the stale operation head when the fresh head is newer than the state', async () => {
    // Arrange
    const pdp = { queryLatestProtocolVersion: vi.fn<() => Promise<number>>().mockResolvedValueOnce(NEWER_ERA_HEAD) };

    // Act
    const error = await resolveContractStateEra('v8', contractStateRead(ledger9State.contractState.serialize(), LEDGER8_HEAD), pdp).catch(
      (e: unknown) => e
    );

    // Assert
    expect(error).toBeInstanceOf(NetworkVersionStateMismatchError);
    expect((error as NetworkVersionStateMismatchError).message).not.toMatch(/returned 'v9'/);
    expect(pdp.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
  });
});
