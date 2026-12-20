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

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { CurrentLedgerEra, LedgerEra } from '../lib/shared/ledger-version';
import { readHexFixture } from './fixtures';

// This suite only makes sense against a real build: it inspects the rollup
// output to guarantee no lazily loaded era's ledger WASM is ever inlined or
// statically imported into the eagerly-loaded index bundle — each may load only
// through the dynamic import inside its era's loader.
const PKG_ROOT = resolve(__dirname, '..', '..');
const DIST_INDEX_PATH = 'dist/index.js';
const DIST_TRANSACTION_PATH = 'dist/transaction.js';

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type LazyLedgerEra = Exclude<LedgerEra, CurrentLedgerEra>;

// The eras whose ledger this build loads lazily: EVERY non-current era. Each reaches its ledger
// only through the dynamic import inside its own loader (`lib/v8/load.ts`, `lib/v9/load.ts`), so a
// consumer that touches only the current era pays for neither.
//
// `satisfies` keeps the list honest in the other direction: an era named here
// that becomes current no longer compiles.
const LAZY_LEDGER_ERAS = ['v8', 'v9'] as const satisfies readonly LazyLedgerEra[];

// What each lazily loaded era ships: the entry chunk its loader imports lazily, and
// the packages that carry its runtime. Keyed by `LAZY_LEDGER_ERAS`, so an era
// added there does not compile until it has a row. List both
// halves of an era's stack: v8's onchain-runtime-v3 carries its own
// multi-megabyte WASM, so a static link to it costs a v9-only consumer as much
// as one to ledger-v8.
const LAZY_ERA_ARTIFACTS = {
  v8: { chunk: 'v8', packages: ['ledger-v8', 'onchain-runtime-v3'] },
  v9: { chunk: 'v9', packages: ['ledger-v9', 'onchain-runtime-v4'] }
} as const satisfies Record<(typeof LAZY_LEDGER_ERAS)[number], { readonly chunk: string; readonly packages: readonly string[] }>;

// An entry chunk as rollup writes it into whichever eagerly-loaded chunk
// reaches the loader: the dynamic import of, for example, `../../v8.js` in
// src/lib/v8/load.ts comes out as an output-relative specifier, at whatever depth that chunk sits.
const chunkPattern = (chunk: string): string => `(?:\\.{1,2}/)+${escapeRegExp(chunk)}\\.js`;
// The `./v8/engine` entry chunk, named the same way and for the same reason: the
// dynamic import of `../../engine.js` in src/lib/v8/load-engine.ts comes
// out as an output-relative specifier too, at whatever depth the chunk that
// imports it sits.
const ENGINE_CHUNK_PATTERN = chunkPattern('engine');
const ENGINE_DIST_ARTIFACTS = ['dist/engine.js', 'dist/engine.d.ts'];

// Never skipped when dist/ is absent: a skip is reported as a pass, so the
// gate would silently stop guarding. Every orchestrated run has the build
// ahead of it — turbo's `test` task dependsOn `build` — so dist/ exists in CI
// and in `yarn test` at the repo root. A bare `vitest run` without a prior
// build fails instead, with a message saying how to fix it.
const readDistFile = (path: string): string => {
  const absolute = resolve(PKG_ROOT, path);
  if (!existsSync(absolute)) {
    throw new Error(
      `${path} is missing: this suite inspects the rollup output. Run "yarn build" first, or run "yarn turbo test", which builds before testing.`
    );
  }
  return readFileSync(absolute, 'utf8');
};

// Rollup hoists a module that several entries share into its own chunk, so the
// accessor's dynamic import can sit one static hop away from the index bundle
// rather than inside it — it does exactly that once more than one entry reaches
// loadLedger8Protocol. The invariant is about everything loading the package root pulls
// in EAGERLY, so every gate below is asserted over that whole static closure
// instead of over dist/index.js alone; otherwise a static link hidden in a
// shared chunk slips through, which is the very thing being gated.
//
// Matches both `… from './x.js'` (re-exports included) and the bare
// `import './x.js';` rollup emits for a chunk pulled in only for its side
// effects. Missing the bare form would silently truncate the walk, which is
// the same hole one level up. Dynamic `import('./x.js')` is deliberately NOT
// matched: it is what laziness looks like, not what breaks it.
const staticImportsOf = (content: string): string[] =>
  [...content.matchAll(/(?:from|^\s*import)\s*['"](\.[^'"]*)['"]/gm)].map(([, specifier]) => specifier);

const eagerClosureOf = (entry: string): string[] => {
  const seen = new Set<string>();
  const pending = [entry];

  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined || seen.has(current)) {
      continue;
    }
    seen.add(current);
    for (const specifier of staticImportsOf(readDistFile(current))) {
      pending.push(join(dirname(current), specifier));
    }
  }

  return [...seen];
};

const eagerContents = (entry: string): string => eagerClosureOf(entry).map((chunk) => readDistFile(chunk)).join('\n');

describe('dist laziness gate', () => {
  const olderRuntimes = LAZY_LEDGER_ERAS.flatMap((era) => [...LAZY_ERA_ARTIFACTS[era].packages]);

  it.each([
    { entry: DIST_INDEX_PATH, denied: olderRuntimes, loadEngine: false },
    { entry: DIST_TRANSACTION_PATH, denied: olderRuntimes, loadEngine: false },
    { entry: DIST_INDEX_PATH, denied: LAZY_ERA_ARTIFACTS.v9.packages, loadEngine: true }
  ])('keeps $denied out of $entry (loadEngine=$loadEngine)', ({ entry, denied, loadEngine }) => {
    const hook = `
      export function load(url, context, next) {
        const name = ${JSON.stringify(denied)}.find(pkg => url.includes('/' + pkg + '/'));
        if (name) throw new Error('Unexpected eager import of ' + name);
        return next(url, context);
      }
    `;
    const script = `
      import { register } from 'node:module';
      register("data:text/javascript,${encodeURIComponent(hook)}");
      const api = await import('./${entry}');
      if (${loadEngine}) await api.loadLedger8Engine();
    `;
    execFileSync(process.execPath, ['--input-type=module', '--eval', script], { cwd: PKG_ROOT, stdio: 'pipe' });
  });

  // The engine modules reference a lazily loaded runtime only through erased
  // `import type`s, which is what keeps this green.
  const lazyPackages = LAZY_LEDGER_ERAS.flatMap((era) =>
    LAZY_ERA_ARTIFACTS[era].packages.map((pkg) => [era, pkg] as const)
  );

  it.each(lazyPackages)('nothing loaded eagerly by the index bundle links the %s package %s statically', (_era, pkg) => {
    const content = eagerContents(DIST_INDEX_PATH);

    // The era facade is published through the root barrel, so `loadLedgerEra`
    // is part of this eager closure by construction. Anchoring on it here is
    // what ties the two halves together: the accessor a v9-only consumer calls
    // really is in the bundle being scanned, so the absence of a static link
    // below is a statement about the code that consumer runs, not about some
    // other chunk that happens to be clean.
    expect(content).toContain('loadLedgerEra');
    expect(content).not.toMatch(new RegExp(`(?:from|^\\s*import)\\s*['"][^'"]*${escapeRegExp(pkg)}['"]`, 'm'));
  });

  it.each(LAZY_LEDGER_ERAS)('the %s chunk is not part of what the index bundle loads eagerly', (era) => {
    expect(eagerClosureOf(DIST_INDEX_PATH)).not.toContain(join('dist', `${LAZY_ERA_ARTIFACTS[era].chunk}.js`));
  });

  it.each(LAZY_LEDGER_ERAS)('what the index bundle loads eagerly keeps the lazy dynamic import of the %s chunk', (era) => {
    const content = eagerContents(DIST_INDEX_PATH);

    expect(content).toMatch(new RegExp(`import\\(\\s*['"]${chunkPattern(LAZY_ERA_ARTIFACTS[era].chunk)}['"]\\s*\\)`));
  });

  it.each(LAZY_LEDGER_ERAS.flatMap((era) => ['js', 'd.ts'].map((ext) => `dist/${LAZY_ERA_ARTIFACTS[era].chunk}.${ext}`)))(
    '%s referenced by the exports map exists',
    (path) => {
      expect(existsSync(resolve(PKG_ROOT, path))).toBe(true);
    }
  );

  it('nothing loaded eagerly by the index bundle links the compact-runtime-ledger8 glue alias at all', () => {
    expect(eagerContents(DIST_INDEX_PATH)).not.toMatch(/['"]compact-runtime-ledger8['"]/);
  });

  it('the engine chunk is not part of what the index bundle loads eagerly', () => {
    expect(eagerClosureOf(DIST_INDEX_PATH)).not.toContain(join('dist', 'engine.js'));
  });

  it('what the index bundle loads eagerly keeps the lazy dynamic import of the engine chunk', () => {
    const content = eagerContents(DIST_INDEX_PATH);

    expect(content).toMatch(new RegExp(`import\\(\\s*['"]${ENGINE_CHUNK_PATTERN}['"]\\s*\\)`));
  });

  it.each(ENGINE_DIST_ARTIFACTS)('%s referenced by the ./engine exports map entry exists', (path) => {
    expect(existsSync(resolve(PKG_ROOT, path))).toBe(true);
  });

  // Every route to each lazily loaded era's chunk and the engine chunk, in one place.
  // The tests above show each chunk is absent from the eager closure and that a dynamic import of it
  // survives; this one closes the remaining gap — that no chunk in that closure
  // reaches any of them by a STATIC specifier under some other name. A static
  // `from './v8.js'` anywhere in the closure would defeat both of the others
  // while still leaving the dynamic import in place.
  it.each([
    ...LAZY_LEDGER_ERAS.map((era) => [era, chunkPattern(LAZY_ERA_ARTIFACTS[era].chunk)] as const),
    ['engine', ENGINE_CHUNK_PATTERN] as const
  ])('the %s chunk is reached from the eager closure only by dynamic import', (_name, pattern) => {
    const content = eagerContents(DIST_INDEX_PATH);

    expect(content).not.toMatch(new RegExp(`(?:from|^\\s*import)\\s*['"]${pattern}['"]`, 'm'));
    expect(content).toMatch(new RegExp(`import\\(\\s*['"]${pattern}['"]\\s*\\)`));
  });

  // The ./transaction entry is what every provider loads to read a transaction,
  // so it must reach a lazily loaded ledger only through that era's loader.
  it.each(LAZY_LEDGER_ERAS)('nothing loaded eagerly by the ./transaction entry links the %s ledger statically', (era) => {
    const { chunk, packages } = LAZY_ERA_ARTIFACTS[era];
    const content = eagerContents(DIST_TRANSACTION_PATH);

    expect(content).toContain('deserializeTransactionAtStage');
    for (const pkg of packages) {
      expect(content).not.toMatch(new RegExp(`(?:from|^\\s*import)\\s*['"][^'"]*${escapeRegExp(pkg)}['"]`, 'm'));
    }
    expect(eagerClosureOf(DIST_TRANSACTION_PATH)).not.toContain(join('dist', `${chunk}.js`));
    expect(content).not.toMatch(new RegExp(`(?:from|^\\s*import)\\s*['"]${chunkPattern(chunk)}['"]`, 'm'));
    expect(content).toMatch(new RegExp(`import\\(\\s*['"]${chunkPattern(chunk)}['"]\\s*\\)`));
  });

  // The static walk above says the v9 era CAN run without the ledger 8 chunks.
  // This says it DOES: the built package is driven through `loadLedgerEra('v9')`
  // and made to do real work, so a v9-only consumer's path is exercised rather
  // than only inspected.
  it('serves a working v9 era out of the built package', async () => {
    const { loadLedgerEra } = await import('@midnightntwrk/midnight-js-protocol');

    const era = await loadLedgerEra('v9');

    expect(era.version).toBe('v9');
    expect(Object.keys(era).sort()).toEqual([
      'composeCallTx',
      'composeDeployTx',
      'decodeContractState',
      'extractState',
      'version'
    ]);
    expect(era.decodeContractState(readHexFixture('state-migrated-v9.hex')).entryPoints.length).toBeGreaterThan(0);
  });
});
