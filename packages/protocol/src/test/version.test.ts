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

import { describe, expect, it, vi } from 'vitest';

import { PROTOCOL_ERROR_CODES, UnknownProtocolVersionError } from '../errors';
import { latestNetworkLedgerVersion, LEDGER_ERAS, protocolVersionToLedger, versionOfRecord } from '../version';

describe('protocolVersionToLedger', () => {
  it.each([
    [1_000_000, 'v8'],
    [1_999_000, 'v8'],
    [1_999_999, 'v8'], // last of node 1.x
    [2_000_000, 'v9'],
    [2_001_000, 'v9'],
    [2_999_999, 'v9'], // last of node 2.x — unseen-minor regression guard
    [3_000_000, 'v10'],
    [3_001_000, 'v10'],
    [3_999_999, 'v10'] // last of node 3.x — unseen-minor regression guard
  ])('maps %i to %s', (int, expected) => {
    expect(protocolVersionToLedger(int)).toBe(expected);
  });

  // Node majors below 1 are not mapped at all: midnight-js ships against
  // node 1.x, 2.x and 3.x only, so a 0.x protocolVersion is an unknown version
  // rather than a supported era. 4_000_000 is the first major ABOVE the mapped
  // range; it replaced 3_000_000 here when node 3.x became ledger 10, and the
  // next era to be bound has to move it on again.
  it.each([[22_000], [22_500], [22_999], [0], [999_999], [4_000_000], [5_000_000]])(
    'fails fast on unknown %i',
    (int) => {
      expect(() => protocolVersionToLedger(int)).toThrow(UnknownProtocolVersionError);
    }
  );

  it('defaults to the construct path and code when called without an explicit path', () => {
    expect(() => protocolVersionToLedger(4_000_000)).toThrowError(
      expect.objectContaining({ code: PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_CONSTRUCT })
    );
  });

  it('names the int in the message for an unknown version', () => {
    expect(() => protocolVersionToLedger(4_000_000)).toThrow(/4000000/);
  });

  // One per era rather than one assertion over the set: the message exists to
  // tell a caller which eras this build does serve, so a dropped era has to
  // fail on its own line.
  it('mentions v8 in the message for an unknown version', () => {
    expect(() => protocolVersionToLedger(4_000_000)).toThrow(/v8/);
  });

  it('mentions v9 in the message for an unknown version', () => {
    expect(() => protocolVersionToLedger(4_000_000)).toThrow(/v9/);
  });

  it('mentions v10 in the message for an unknown version', () => {
    expect(() => protocolVersionToLedger(4_000_000)).toThrow(/v10/);
  });

  describe('malformed input', () => {
    it.each([
      ['NaN', Number.NaN],
      ['a fractional number', 1.5],
      ['a negative number', -1]
    ])('reports reason "malformed" for %s, not the unknown-version text', (_name, input) => {
      try {
        protocolVersionToLedger(input);
        expect.fail('expected protocolVersionToLedger to throw UnknownProtocolVersionError');
      } catch (e) {
        expect(e).toBeInstanceOf(UnknownProtocolVersionError);
        const error = e as UnknownProtocolVersionError;
        expect(error.reason).toBe('malformed');
        expect(error.message).toMatch(/malformed/i);
        expect(error.message).not.toMatch(/upgrade midnight-js/);
      }
    });

    it('reports reason "unknown" for a well-formed but unsupported version', () => {
      try {
        protocolVersionToLedger(4_000_000);
        expect.fail('expected protocolVersionToLedger to throw UnknownProtocolVersionError');
      } catch (e) {
        expect(e).toBeInstanceOf(UnknownProtocolVersionError);
        const error = e as UnknownProtocolVersionError;
        expect(error.reason).toBe('unknown');
        expect(error.message).toMatch(/upgrade midnight-js/);
      }
    });
  });
});

describe('sourcing helpers', () => {
  describe('versionOfRecord', () => {
    it.each([
      [{ protocolVersion: 1_000_000 }, 'v8'],
      [{ protocolVersion: 2_000_000 }, 'v9']
    ])('resolves %j to %s', (record, expected) => {
      expect(versionOfRecord(record)).toBe(expected);
    });

    it('uses the read path code on failure', () => {
      try {
        versionOfRecord({ protocolVersion: 9_000_000 });
        expect.fail('expected versionOfRecord to throw UnknownProtocolVersionError');
      } catch (e) {
        expect(e).toBeInstanceOf(UnknownProtocolVersionError);
        expect((e as UnknownProtocolVersionError).code).toBe(PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_READ);
      }
    });
  });

  describe('latestNetworkLedgerVersion', () => {
    it('resolves to the mapped ledger era and queries the source exactly once', async () => {
      const source = { queryLatestProtocolVersion: vi.fn().mockResolvedValue(2_000_000) };

      await expect(latestNetworkLedgerVersion(source)).resolves.toBe('v9');

      expect(source.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
    });

    it('rejects with the construct-path code when the source reports an unknown version', async () => {
      const source = { queryLatestProtocolVersion: vi.fn().mockResolvedValue(9_000_000) };

      await expect(latestNetworkLedgerVersion(source)).rejects.toMatchObject({
        code: PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_CONSTRUCT
      });
    });

    it('propagates the source rejection unchanged', async () => {
      const sourceError = new Error('network unreachable');
      const source = { queryLatestProtocolVersion: vi.fn().mockRejectedValue(sourceError) };

      await expect(latestNetworkLedgerVersion(source)).rejects.toBe(sourceError);
    });
  });
});

describe('LEDGER_ERAS', () => {
  it('is exactly the closed three-version set', () => {
    expect([...LEDGER_ERAS].sort()).toEqual(['v10', 'v8', 'v9']);
  });
});
