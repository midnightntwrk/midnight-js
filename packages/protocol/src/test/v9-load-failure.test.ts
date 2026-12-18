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

import { afterEach, describe, expect, it, vi } from 'vitest';

import { Ledger9RuntimeMissingError, PROTOCOL_ERROR_CODES } from '../errors';

// Built from parts for the same reason v8-load-failure.test.ts does it: resolved from this file it
// names the same module `lib/v9/load.ts` imports, without the literal appearing here.
const LEDGER9_MODULE_SPECIFIER = ['..', 'v9.js'].join('/');

// Lives in its own file so the mocked, poisoned module registry cannot leak into the happy-path
// suites (vitest isolates module state per test file).
describe('loadLedger9Protocol failure path', () => {
  afterEach(() => {
    vi.doUnmock(LEDGER9_MODULE_SPECIFIER);
  });

  // A memoised rejection would make one bad install permanent for the life of the process: a
  // consumer that repaired its node_modules and retried would still be handed the original failure.
  it('wraps a failed import in Ledger9RuntimeMissingError and retries on the next call', async () => {
    vi.doMock(LEDGER9_MODULE_SPECIFIER, () => {
      throw new Error('simulated v9 load failure');
    });
    const { loadLedger9Protocol } = await import('../lib/v9/load');

    const first = loadLedger9Protocol();
    const error = await first.then(
      () => {
        throw new Error('expected loadLedger9Protocol to reject');
      },
      (rejection: unknown) => rejection
    );
    expect(error).toBeInstanceOf(Ledger9RuntimeMissingError);
    expect(error).toMatchObject({
      name: 'Ledger9RuntimeMissingError',
      code: PROTOCOL_ERROR_CODES.LEDGER9_RUNTIME_MISSING,
      subpath: '/v9'
    });
    // `cause` is non-enumerable on Error, so it needs a direct assertion.
    expect((error as Ledger9RuntimeMissingError).cause).toBeInstanceOf(Error);

    const second = loadLedger9Protocol();
    expect(second).not.toBe(first);
    await expect(second).rejects.toBeInstanceOf(Ledger9RuntimeMissingError);
  });
});
