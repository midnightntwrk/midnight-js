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

import { describe, expect, it } from 'vitest';

import * as contracts from '../contracts';
import type {
  ComposeOption,
  ComposeStage,
  CurrentLedgerEra,
  Ledger8Subpath,
  LedgerEra,
  MidnightJsErrorCategory,
  ProtocolVersionSource,
  ProtocolVersionUnknownReason,
  VersionedRecord,
  VersionResolutionPath
} from '../index';
import * as midnightJs from '../index';
import * as ledger9Protocol from '../protocol/v9';
import * as ledger10Protocol from '../protocol/v10';
import * as types from '../types';
import * as utils from '../utils';

// The barrel's published surface, asserted by strict equality below: a name
// added here without a matching export -- or exported without being listed --
// fails the test. That equality is what keeps a provider package, or any other
// unintended re-export, off the barrel.
//
// Runtime names only -- a type-only export never appears in `Object.keys`, so
// this list cannot gate one. The ten type-only exports are gated instead by
// the `import type` above: dropping any of them from the barrel makes that
// statement unresolvable, and `typecheck:tests:core` fails. The annotations
// further down assert assignability on top of that.
const EXPECTED_BARREL_EXPORTS = [
  'COMMON_ERROR_CODES',
  'ComposeFailedError',
  'ComposeOptionError',
  'ConfigurationError',
  'ContractExecutionError',
  'CURRENT_LEDGER_ERA',
  'EnvironmentUnsupportedError',
  'InvalidArgumentError',
  'InvariantViolationError',
  'LEDGER_ERAS',
  'Ledger8RuntimeMissingError',
  'Ledger9RuntimeMissingError',
  'MIDNIGHT_JS_ERROR_CATEGORIES',
  'MidnightJsError',
  'NO_CIRCUIT',
  'PROTOCOL_ERROR_CODES',
  'PayloadNotATransactionError',
  'StateDecodeFailedError',
  'StateInconsistentError',
  'UnknownLedgerEraError',
  'UnknownProtocolVersionError',
  'contracts',
  'latestNetworkLedgerVersion',
  'ledger10Protocol',
  'ledger9Protocol',
  'types',
  'utils',
  'versionOfRecord'
];

// Returns what `run` threw. Throws itself when `run` returns instead, so a
// test that stops throwing fails loudly rather than asserting on `undefined`.
const captureThrown = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error('expected the call to throw, but it returned normally');
};

// The async sibling of `captureThrown`. `latestNetworkLedgerVersion` is the barrel's
// only construct-path resolver, and it rejects rather than throws.
const captureRejected = async (run: () => Promise<unknown>): Promise<unknown> => {
  try {
    await run();
  } catch (error) {
    return error;
  }
  throw new Error('expected the call to reject, but it resolved normally');
};

const headSource = (protocolVersion: number): ProtocolVersionSource => ({
  queryLatestProtocolVersion: () => Promise.resolve(protocolVersion)
});

describe('barrel exports', () => {
  it('should export contracts namespace', () => {
    expect(midnightJs.contracts).toBeDefined();
    expect(typeof midnightJs.contracts).toBe('object');
  });

  it('should export types namespace', () => {
    expect(midnightJs.types).toBeDefined();
    expect(typeof midnightJs.types).toBe('object');
  });

  it('should export utils namespace', () => {
    expect(midnightJs.utils).toBeDefined();
    expect(typeof midnightJs.utils).toBe('object');
  });

  it('should export exactly the published surface, and nothing else', () => {
    expect(Object.keys(midnightJs).sort()).toEqual([...EXPECTED_BARREL_EXPORTS].sort());
  });
});

describe('ledger era vocabulary', () => {
  it('should export the closed set of ledger eras', () => {
    const eras: readonly LedgerEra[] = midnightJs.LEDGER_ERAS;
    expect(eras).toEqual(['v8', 'v9', 'v10']);
  });

  it('should export the current era, the value a current-era result carries in `era`', () => {
    const current: CurrentLedgerEra = midnightJs.CURRENT_LEDGER_ERA;
    expect(current).toBe('v10');
  });

  it('should resolve the era a record was written under', () => {
    const record: VersionedRecord = { protocolVersion: 1_000_000 };
    expect(midnightJs.versionOfRecord(record)).toBe('v8');
  });

  it('should resolve the era of the latest block', async () => {
    await expect(midnightJs.latestNetworkLedgerVersion(headSource(2_000_000))).resolves.toBe('v9');
  });
});

describe('ledger era failures', () => {
  it('should let a caller tell the read path from the construct path by code', async () => {
    const fromRead = captureThrown(() => midnightJs.versionOfRecord({ protocolVersion: 9_000_000 }));
    const fromConstruct = await captureRejected(() => midnightJs.latestNetworkLedgerVersion(headSource(9_000_000)));

    expect(
      midnightJs.utils.hasErrorCode(fromRead, midnightJs.PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_READ)
    ).toBe(true);
    expect(
      midnightJs.utils.hasErrorCode(fromConstruct, midnightJs.PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_CONSTRUCT)
    ).toBe(true);
    // Both negatives are load-bearing, not decoration. A renamed member is a
    // compile error, but two members that accidentally share one string are
    // not. Each member therefore appears once expected true and once expected
    // false, which a shared literal cannot satisfy at the same time.
    //
    // The same pairing used to guard a second case, `code` arriving as
    // `undefined` and degrading the call to "carries any registered code".
    // `hasErrorCode` now takes `C extends MidnightJsErrorCode`, so neither
    // public overload admits `undefined` and a TypeScript caller cannot reach
    // that branch at all.
    expect(
      midnightJs.utils.hasErrorCode(fromRead, midnightJs.PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_CONSTRUCT)
    ).toBe(false);
    expect(
      midnightJs.utils.hasErrorCode(fromConstruct, midnightJs.PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_READ)
    ).toBe(false);
  });

  it('should reject with the error class the barrel publishes, carrying the path and reason', async () => {
    const thrown = await captureRejected(() => midnightJs.latestNetworkLedgerVersion(headSource(1.5)));
    expect(thrown).toBeInstanceOf(midnightJs.UnknownProtocolVersionError);
    // Narrows without a cast, and only succeeds if the class the barrel
    // publishes is the same module instance the thrown error was built from.
    if (!(thrown instanceof midnightJs.UnknownProtocolVersionError)) {
      throw new Error(`expected an UnknownProtocolVersionError, got ${String(thrown)}`);
    }

    const path: VersionResolutionPath = thrown.path;
    const reason: ProtocolVersionUnknownReason = thrown.reason;
    expect(path).toBe('construct');
    expect(reason).toBe('malformed');
  });

  it('should propagate a version-source rejection unchanged', async () => {
    const cause = new Error('indexer unreachable');
    const thrown = await captureRejected(() =>
      midnightJs.latestNetworkLedgerVersion({ queryLatestProtocolVersion: () => Promise.reject(cause) })
    );

    expect(thrown).toBe(cause);
    expect(thrown).not.toBeInstanceOf(midnightJs.UnknownProtocolVersionError);
  });
});

describe('protocol error classes', () => {
  it('exposes a missing ledger 9 runtime with the failed subpath and original cause', () => {
    const cause = new Error('resolution failed');
    const error = new midnightJs.Ledger9RuntimeMissingError(cause);

    expect(error.code).toBe(midnightJs.PROTOCOL_ERROR_CODES.LEDGER9_RUNTIME_MISSING);
    expect(error.subpath).toBe('/v9');
    expect(error.cause).toBe(cause);
  });

  // These codes were already reachable through `utils.MIDNIGHT_JS_ERROR_CODES`
  // before the classes were published; what a barrel consumer could not do was
  // `instanceof` the class or read its payload without a cast. Both halves are
  // asserted here, so publishing a code whose class stays behind -- or a class
  // whose payload type stays behind -- fails.
  it('should pair each published error class with its published code', () => {
    expect(
      midnightJs.utils.hasErrorCode(
        new midnightJs.Ledger8RuntimeMissingError('/v8/engine', new Error('resolution failed')),
        midnightJs.PROTOCOL_ERROR_CODES.LEDGER8_RUNTIME_MISSING
      )
    ).toBe(true);
    expect(
      midnightJs.utils.hasErrorCode(
        new midnightJs.ComposeFailedError('v9', 'call-empty', 'increment'),
        midnightJs.PROTOCOL_ERROR_CODES.COMPOSE_FAILED
      )
    ).toBe(true);
    expect(
      midnightJs.utils.hasErrorCode(
        new midnightJs.ComposeOptionError('v8', 'ttl'),
        midnightJs.PROTOCOL_ERROR_CODES.COMPOSE_OPTION_INVALID
      )
    ).toBe(true);
    expect(
      midnightJs.utils.hasErrorCode(
        new midnightJs.StateDecodeFailedError('v8', new Error('truncated')),
        midnightJs.PROTOCOL_ERROR_CODES.STATE_DECODE_FAILED
      )
    ).toBe(true);
    expect(
      midnightJs.utils.hasErrorCode(
        new midnightJs.StateInconsistentError('v8', new Error('boom')),
        midnightJs.PROTOCOL_ERROR_CODES.STATE_INCONSISTENT
      )
    ).toBe(true);
    expect(
      midnightJs.utils.hasErrorCode(
        new midnightJs.UnknownLedgerEraError('v7'),
        midnightJs.PROTOCOL_ERROR_CODES.UNKNOWN_LEDGER_ERA
      )
    ).toBe(true);
    // Built through a static factory, not `new`: the constructor is private,
    // because this one is published to be caught rather than constructed.
    expect(
      midnightJs.utils.hasErrorCode(
        midnightJs.PayloadNotATransactionError.notBytes('not bytes'),
        midnightJs.PROTOCOL_ERROR_CODES.PAYLOAD_NOT_A_TRANSACTION
      )
    ).toBe(true);
  });

  it('should let a caller read each error payload without a cast', () => {
    const subpath: Ledger8Subpath = new midnightJs.Ledger8RuntimeMissingError('/v8', new Error('boom')).subpath;
    const stage: ComposeStage = new midnightJs.ComposeFailedError('v9', 'call-empty', 'increment').stage;
    const option: ComposeOption = new midnightJs.ComposeOptionError('v8', 'ttl').option;
    const decodedEra: LedgerEra = new midnightJs.StateDecodeFailedError('v8', new Error('boom')).version;
    const inconsistentEra: LedgerEra = new midnightJs.StateInconsistentError('v9', new Error('boom')).version;
    const requested: string | undefined = new midnightJs.UnknownLedgerEraError('v7').requestedVersion;

    expect([subpath, stage, option, decodedEra, inconsistentEra, requested]).toEqual([
      '/v8',
      'call-empty',
      'ttl',
      'v8',
      'v9',
      'v7'
    ]);
  });
});

describe('error base', () => {
  it('should let a caller read the category of a general error without a cast', () => {
    const category: MidnightJsErrorCategory = midnightJs.MIDNIGHT_JS_ERROR_CATEGORIES.USAGE;

    expect(category).toBe('USAGE');
  });
});

describe('sub-path exports', () => {
  it('should export contracts sub-path with same members as namespace', () => {
    expect(contracts).toBeDefined();
    const namespaceKeys = Object.keys(midnightJs.contracts).sort();
    const subpathKeys = Object.keys(contracts).sort();
    expect(subpathKeys).toEqual(namespaceKeys);
  });

  it('should export types sub-path with same members as namespace', () => {
    expect(types).toBeDefined();
    const namespaceKeys = Object.keys(midnightJs.types).sort();
    const subpathKeys = Object.keys(types).sort();
    expect(subpathKeys).toEqual(namespaceKeys);
  });

  it('should export utils sub-path with same members as namespace', () => {
    expect(utils).toBeDefined();
    const namespaceKeys = Object.keys(midnightJs.utils).sort();
    const subpathKeys = Object.keys(utils).sort();
    expect(subpathKeys).toEqual(namespaceKeys);
  });

  it('should export the protocol/v9 sub-path with same members as the ledger9Protocol namespace', () => {
    expect(ledger9Protocol).toBeDefined();
    const namespaceKeys = Object.keys(midnightJs.ledger9Protocol).sort();
    const subpathKeys = Object.keys(ledger9Protocol).sort();
    expect(subpathKeys).toEqual(namespaceKeys);
  });

  // The names the protocol/v9 sub-path carries AT RUNTIME, asserted by strict
  // equality. `Contract` is deliberately absent: it is an interface merged
  // with a types-only namespace, so it has no runtime binding to re-export.
  // Listing it here is what fails when it is re-exported in value position --
  // which emits a name into `dist/protocol/v9.d.ts` that `dist/protocol/v9.js` does
  // not have, and breaks a consumer under any transpile-only pipeline.
  it('should carry only the protocol/v9 names that exist at runtime', () => {
    expect(Object.keys(ledger9Protocol).sort()).toEqual(['CompiledContract', 'ContractExecutable']);
  });

  it('should export the protocol/v10 sub-path with same members as the ledger10Protocol namespace', () => {
    expect(ledger10Protocol).toBeDefined();
    const namespaceKeys = Object.keys(midnightJs.ledger10Protocol).sort();
    const subpathKeys = Object.keys(ledger10Protocol).sort();
    expect(subpathKeys).toEqual(namespaceKeys);
  });

  it('should carry only the protocol/v10 names that exist at runtime', () => {
    expect(Object.keys(ledger10Protocol).sort()).toEqual(['CompiledContract', 'ContractExecutable']);
  });

  // The two eras' sub-paths carry the same NAMES, so only object identity says
  // which era each one is bound to. `ContractExecutable` is the era-bound half:
  // `/v10/compact-js` resolves to compact-js's era-pinned `/v10` entry while
  // `/v9` stays on the default entry, which compact-js still binds to ledger 9.
  // Pointing the v10 sub-path back at the default entry would compile, pass
  // every other test here, and silently hand a consumer a ledger 9 executable.
  //
  // `CompiledContract` is the era-FREE half and is the same object by design --
  // asserted so, so that a future compact-js splitting it per era is a failure
  // here rather than a surprise at a consumer.
  it('binds the two protocol sub-paths to different eras', () => {
    expect(Object.keys(ledger10Protocol).sort()).toEqual(Object.keys(ledger9Protocol).sort());
    expect(ledger10Protocol.ContractExecutable).not.toBe(ledger9Protocol.ContractExecutable);
    expect(ledger10Protocol.CompiledContract).toBe(ledger9Protocol.CompiledContract);
  });

  it('publishes exactly the documented sub-paths', () => {
    const subpaths = Object.keys(
      (JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8')) as { exports: Record<string, unknown> }).exports
    );

    expect(subpaths.sort()).toEqual([
      '.',
      './contracts',
      './package.json',
      './protocol/v10',
      './protocol/v9',
      './types',
      './utils'
    ]);
  });
});
