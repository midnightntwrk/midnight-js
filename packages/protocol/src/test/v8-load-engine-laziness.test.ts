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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Lives in its own file — a single doMock'd `'../lib/v8/load'`, reached only
// through a dynamic re-import of `../lib/v8/engine` — so this poisoned module
// registry cannot leak into the engine happy-path suites (same isolation
// precedent as v8-load-failure.test.ts).
//
// What this pins is the laziness contract stated on `Ledger8Engine`
// (`../lib/v8/engine.ts`): the engine must not reach the v8 ledger through THIS
// package's own loader.
//
// What this does NOT claim, and used to: that no v8 WASM is instantiated at all.
// compact-js's ledger-8 line brings ledger-v8 with it -- `Ledger` on
// `@midnightntwrk/compact-js/v8/effect` IS ledger-v8, and `lib/v8/executable.ts`
// decodes chain bytes through it -- so a ledger 8 execution does load that
// module now. The property still worth gating is that there is exactly ONE
// acquisition path: `loadLedger8Protocol` exists for the composition legs, and an engine
// method reaching for it would be a second one.
//
// The era facade has its own version of this property, and it is a DIFFERENT
// one: `era-load-era-v8-laziness.test.ts` gates `loadLedgerEra('v9')`, which is
// a separate call graph from this one. Neither test covers the other's claim.
//
// Asserted against `loadLedger8Protocol` itself rather than against the built bundle,
// because this is a property of the call graph, not of how rollup happened to
// chunk it.
describe('createLedger8Engine — v8 ledger module acquisition', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.doUnmock('../lib/v8/load');
    vi.doUnmock('../lib/v9/load');
  });

  it('only needs ledger 9 when wrapping a call for it and preserves its load error', async () => {
    const { Ledger9RuntimeMissingError } = await import('../errors');
    const failure = new Ledger9RuntimeMissingError(new Error('v9 unavailable'));
    const loadLedger9Protocol = vi.fn().mockRejectedValue(failure);
    vi.doMock('../lib/v9/load', () => ({ loadLedger9Protocol }));
    const { loadLedger8Engine } = await import('../lib/v8/load-engine');

    const engine = await loadLedger8Engine();

    expect(loadLedger9Protocol).not.toHaveBeenCalled();
    await expect(engine.wrapKeepStateCall({} as never)).rejects.toBe(failure);
    expect(loadLedger9Protocol).toHaveBeenCalledTimes(1);
  });

  it('never acquires the v8 ledger module through this package\'s own loader', async () => {
    const loadLedger8Protocol = vi.fn(() => Promise.reject(new Error('acquired the v8 ledger module')));
    vi.doMock('../lib/v8/load', () => ({ loadLedger8Protocol }));
    const { createLedger8Engine } = await import('../lib/v8/engine');

    const engine = await createLedger8Engine();

    expect(loadLedger8Protocol).not.toHaveBeenCalled();

    // Constructed but never used is a weaker claim than constructed and usable:
    // a method that reached for this package's v8 loader lazily would pass the
    // assertion above and fail here. So every method on the surface is driven far
    // enough to run its own body -- each refuses its arguments before any
    // execution -- which is all this gate needs: an `await loadLedger8Protocol()` added
    // inside any one fires before the refusal does.
    //
    // All four are driven, not a chosen subset. The two `reexpressOperationsForLedger*`
    // methods that used to stand in for "targets the current era, so it has no business
    // touching ledger 8" no longer live on this engine -- they are plain exports now, and
    // nothing about them was ever v8's (see protocol/src/index.ts).
    try {
      // Reaches `transcript.preContractState.encode()` in the method's own body and throws
      // there, which is past the point any lazy `await loadLedger8Protocol()` would sit.
      // Cast because the refusal IS the shape being wrong; a well-formed call would need
      // chain fixtures this gate has no use for (v8-load-engine.test.ts drives that path).
      await engine.wrapKeepStateCall({
        transcript: { circuitId: 'increment', privateTranscriptOutputs: [], publicTranscript: [] },
        contractAddress: '00'.repeat(32),
        ledgerParametersBytes: 'initial'
      } as never);
    } catch {
      // The refusal is expected; whether the loader fired is the assertion.
    }
    expect(loadLedger8Protocol).not.toHaveBeenCalled();

    await engine
      .executeCircuit({
        contract: { provableCircuits: {}, initialState: () => undefined },
        circuitId: 'increment',
        args: [],
        contractState: { state: { tag: 'null' }, balance: new Map(), entryPoints: [] },
        address: '00'.repeat(32),
        coinPk: '0'.repeat(64),
        privateState: {}
      })
      .catch(() => undefined);
    expect(loadLedger8Protocol).not.toHaveBeenCalled();

    await engine
      .executeConstructor({
        contract: { provableCircuits: {}, initialState: () => undefined },
        args: [],
        privateState: {},
        coinPk: '0'.repeat(64),
        signingKey: 'not-a-signing-key',
        verifierKeys: () => Promise.resolve(undefined)
      })
      .catch(() => undefined);
    expect(loadLedger8Protocol).not.toHaveBeenCalled();

    await engine
      .composeMaintenanceTx({
        contract: { provableCircuits: {}, initialState: () => undefined },
        contractAddress: '00'.repeat(32),
        contractStateBytes: new Uint8Array([1, 2, 3]),
        coinPublicKey: '0'.repeat(64),
        signingKey: '0'.repeat(64),
        networkId: 'test-network',
        ttl: new Date(Date.now() + 3_600_000),
        update: { kind: 'remove-verifier-key', circuitId: 'increment' }
      })
      .catch(() => undefined);
    expect(loadLedger8Protocol).not.toHaveBeenCalled();
  });

  // The assertion above is only as good as its premise: it covers the surface
  // that exists. A further method added later — one that DOES need the v8 module —
  // would leave the claim above true and the contract broken, so the surface
  // this file reasons about is pinned here rather than assumed.
  it('reasons about the whole engine surface', async () => {
    const loadLedger8Protocol = vi.fn(() => Promise.reject(new Error('acquired the v8 ledger module')));
    vi.doMock('../lib/v8/load', () => ({ loadLedger8Protocol }));
    const { createLedger8Engine } = await import('../lib/v8/engine');

    const engine = await createLedger8Engine();

    expect(Object.keys(engine).sort()).toEqual(
      [
        'composeMaintenanceTx',
        'executeCircuit',
        'executeConstructor',
        'wrapKeepStateCall'
      ].sort()
    );
  });
});
