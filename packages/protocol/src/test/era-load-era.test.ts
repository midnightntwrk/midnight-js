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


import * as ocrt3 from '@midnight-ntwrk/onchain-runtime-v3';
import * as ledgerV9 from '@midnightntwrk/ledger-v9';
import { describe, expect, it } from 'vitest';

import { PROTOCOL_ERROR_CODES, UnknownLedgerEraError } from '../errors';
import { extractEncodedStateValue, type RetainedContractStates } from '../lib/era/envelope';

// Injected rather than imported by the module under test: both retained eras are lazily loaded.
const RETAINED_STATES: RetainedContractStates = { v8: ocrt3.ContractState, v9: ledgerV9.ContractState };
import { loadLedgerEra } from '../lib/era/load-era';
import { readHexFixture } from './fixtures';



// One committed fixture per era, read through that era's own facade -- which is what makes the
// eras comparable at all. The v8 and v9 entries are the golden pair: the same contract before and
// after the migration. The v10 entry is that same contract's registry re-expressed for ledger 10,
// carrying the golden's own verifier keys; it is NOT a migration, because none is reproducible
// here. See the fixture tree's README and fixtures.json.
const STATE_FOR: Readonly<Record<'v8' | 'v9' | 'v10', string>> = {
  v8: 'state-v8.hex',
  v9: 'state-migrated-v9.hex',
  v10: 'state-reexpressed-v10.hex'
};

const stateFor = (version: 'v8' | 'v9' | 'v10'): Uint8Array => readHexFixture(STATE_FOR[version]);

describe('loadLedgerEra', () => {
  // Strict equality, not a per-method `typeof` sweep: a method leaked onto one
  // era's object, renamed, or silently dropped has to fail here — which a
  // one-directional check of the names we happen to remember cannot do. Both
  // eras are held to the SAME list, which is the whole point of the facade.
  it.each(['v8', 'v9', 'v10'] as const)('exposes exactly the documented %s surface, and nothing else', async (version) => {
    const era = await loadLedgerEra(version);

    expect(Object.keys(era).sort()).toEqual([
      'composeCallTx',
      'composeDeployTx',
      'decodeContractState',
      'extractState',
      'version'
    ]);
  });

  it.each(['v8', 'v9', 'v10'] as const)('binds %s to the era that was asked for', async (version) => {
    const era = await loadLedgerEra(version);

    expect(era.version).toBe(version);
  });

  it.each(['v8', 'v9', 'v10'] as const)('memoises the %s era across calls', async (version) => {
    const first = loadLedgerEra(version);
    const second = loadLedgerEra(version);

    expect(second).toBe(first);
    expect(await second).toBe(await first);
  });

  // One memo slot per era, not one shared slot: a shared slot would hand the
  // second caller whichever era happened to be asked for first, silently
  // decoding one era's bytes with the other era's runtime.
  // A memoised era is one object every caller in the process holds, so an
  // unfrozen one lets any consumer reassign a method for all the others. The
  // same reason LEDGER_ERAS and PROTOCOL_ERROR_CODES are frozen.
  it.each(['v8', 'v9', 'v10'] as const)('hands out a frozen era object on %s', async (version) => {
    const era = await loadLedgerEra(version);

    expect(Object.isFrozen(era)).toBe(true);
  });

  it('memoises every era apart from the others', async () => {
    const [v8, v9, v10] = await Promise.all([loadLedgerEra('v8'), loadLedgerEra('v9'), loadLedgerEra('v10')]);

    expect(new Set([v8, v9, v10]).size).toBe(3);
    expect([v8.version, v9.version, v10.version]).toEqual(['v8', 'v9', 'v10']);
  });

  it.each(['v8', 'v9', 'v10'] as const)('extracts the %s state to the same value the engine reads', async (version) => {
    const raw = stateFor(version);
    const era = await loadLedgerEra(version);

    expect(era.extractState(raw)).toEqual(extractEncodedStateValue(raw, version, RETAINED_STATES));
  });

  it.each(['v8', 'v9', 'v10'] as const)('decodes the %s state to its declared entry points', async (version) => {
    const era = await loadLedgerEra(version);
    const raw = stateFor(version);

    const pojo = era.decodeContractState(raw);

    expect(pojo.entryPoints.length).toBeGreaterThan(0);
    expect(pojo.state).toEqual(era.extractState(raw));
  });

  // The dispatch is a closed switch over LEDGER_ERAS, so a TypeScript
  // caller cannot reach this. It exists for the untyped JavaScript consumers
  // this package also serves, where an era string threaded from an indexer
  // response would otherwise fall through to a plausible-looking non-era.
  //
  // The prototype-member names are here because they are what a table-based
  // dispatch would resolve (envelope.ts has one, and defends itself with a
  // null-prototype table). A switch resolves none of them — they are covered so
  // that replacing this switch with a lookup cannot quietly reintroduce it.
  it.each(['v7', 'constructor', 'toString', '__proto__'])(
    'refuses the non-era %s rather than resolving it to anything',
    async (version) => {
      await expect(
        // @ts-expect-error - reaching the runtime guard that exists for untyped JS callers
        loadLedgerEra(version)
      ).rejects.toThrowError(expect.objectContaining({ code: PROTOCOL_ERROR_CODES.UNKNOWN_LEDGER_ERA }));
    }
  );

  it('carries the refused era in a field rather than rendering it in the message', async () => {
    const rejection = await loadLedgerEra(
      // @ts-expect-error - reaching the runtime guard that exists for untyped JS callers
      '__proto__'
    ).then(
      () => {
        throw new Error('expected loadLedgerEra to reject an unknown era');
      },
      (error: unknown) => error
    );

    expect(rejection).toBeInstanceOf(UnknownLedgerEraError);
    expect((rejection as UnknownLedgerEraError).requestedVersion).toBe('__proto__');
    expect((rejection as UnknownLedgerEraError).message).not.toContain('__proto__');
  });
});
