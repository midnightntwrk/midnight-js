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

/**
 * Guards which protocol entry points the barrel's own module reaches for.
 *
 * The era vocabulary comes from protocol/version and protocol/errors. Keep
 * these exports independent of the protocol root, which loads ledger 10.
 * The top-level package separately exposes both ledger 9 and ledger 10
 * executables. Consumers that need only one can import its protocol subpath.
 *
 * The pre-fork ledger 8 runtime is a separate matter: it stays off the
 * eager path entirely, and the second assertion holds that.
 *
 * Modelled on `packages/protocol/src/test/dist-laziness.test.ts`, which guards
 * the same class of invariant for the v8 and engine chunks.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const PKG_ROOT = resolve(__dirname, '..', '..');
const DIST_INDEX_PATH = 'dist/index.js';

/** The protocol package ROOT. Its `version` and `errors` leaves are the sanctioned way in. */
const PROTOCOL_BARREL = '@midnightntwrk/midnight-js-protocol';

/** The subpaths carrying the ledger 8 runtime. Off the eager path in any form. */
const LEDGER8_SUBPATHS = [`${PROTOCOL_BARREL}/v8`, `${PROTOCOL_BARREL}/v8/engine`];

// Never skipped when dist/ is absent: a skip is reported as a pass, so the gate
// would silently stop guarding. Turbo's `test` task dependsOn `build`, so dist/
// exists in CI and in `yarn test`. A bare `vitest run` without a prior build
// fails instead, with a message saying how to fix it.
const readDistFile = (path: string): string => {
  const absolute = resolve(PKG_ROOT, path);
  if (!existsSync(absolute)) {
    throw new Error(
      `${path} is missing: this suite inspects the rollup output. Run "yarn build" first, or run "yarn turbo test", which builds before testing.`
    );
  }
  return readFileSync(absolute, 'utf8');
};

// Matches both `… from './x.js'` and the bare `import './x.js';` rollup emits
// for a side-effect-only chunk.
const relativeStaticImportsOf = (content: string): string[] =>
  [...content.matchAll(/(?:from|^\s*import)\s*['"](\.[^'"]*)['"]/gm)].map(([, specifier]) => specifier);

// Asserted over the whole static closure rather than dist/index.js alone: the
// barrel emits one flat chunk today, but if rollup ever splits it, a static
// link hidden in a shared chunk is exactly what would otherwise slip through.
const eagerClosureOf = (entry: string): string[] => {
  const seen = new Set<string>();
  const pending = [entry];

  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined || seen.has(current)) {
      continue;
    }
    seen.add(current);
    for (const specifier of relativeStaticImportsOf(readDistFile(current))) {
      pending.push(join(dirname(current), specifier));
    }
  }

  return [...seen];
};

const eagerContents = (entry: string): string => eagerClosureOf(entry).map((chunk) => readDistFile(chunk)).join('\n');

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

describe('dist laziness gate', () => {
  it('reaches protocol only through its leaf subpaths, never the root barrel', () => {
    const content = eagerContents(DIST_INDEX_PATH);

    // Anchored on the closing quote so the LEAF subpaths this package does
    // import -- `/version` and `/errors` -- do not match. Only the bare root,
    // the expensive one, is caught.
    expect(content).not.toMatch(
      new RegExp(`(?:from|^\\s*import)\\s*['"]${escapeRegExp(PROTOCOL_BARREL)}['"]`, 'm')
    );
  });

  it('does not name the ledger 8 runtime subpaths in any form', () => {
    const content = eagerContents(DIST_INDEX_PATH);

    // Deliberately a plain substring check rather than an import-shaped one:
    // a dynamic `import()` of these from the barrel would be just as wrong as
    // a static one, because the barrel has no era-dispatch job to do.
    for (const subpath of LEDGER8_SUBPATHS) {
      expect(content).not.toContain(subpath);
    }
  });

  it('imports /protocol/v10 without loading the ledger 9 runtime', () => {
    const hook = `
      export function load(url, context, next) {
        if (url.includes('/ledger-v9/') || url.includes('/onchain-runtime-v4/')) {
          throw new Error('Unexpected ledger 9 import: ' + url);
        }
        return next(url, context);
      }
    `;
    const script = `
      import { register } from 'node:module';
      register("data:text/javascript,${encodeURIComponent(hook)}");
      await import('@midnightntwrk/midnight-js/protocol/v10');
    `;
    execFileSync(process.execPath, ['--input-type=module', '--eval', script], { cwd: PKG_ROOT, stdio: 'pipe' });
  });

  it('maps each published protocol subpath to its own executable', async () => {
    const barrel = await import('@midnightntwrk/midnight-js');
    const v9 = await import('@midnightntwrk/midnight-js/protocol/v9');
    const v10 = await import('@midnightntwrk/midnight-js/protocol/v10');

    expect(v9.ContractExecutable).toBe(barrel.ledger9Protocol.ContractExecutable);
    expect(v10.ContractExecutable).toBe(barrel.ledger10Protocol.ContractExecutable);
    expect(v10.ContractExecutable).not.toBe(v9.ContractExecutable);
  });

  it('still exports the era vocabulary from the built package', async () => {
    // The static walk says the root barrel CAN stay unreferenced. This says
    // the names that needed it are genuinely still there, so the assertions
    // above are statements about shipped code rather than about a bundle that
    // quietly lost the vocabulary.
    const barrel = await import('@midnightntwrk/midnight-js');

    expect(typeof barrel.versionOfRecord).toBe('function');
    expect(typeof barrel.latestNetworkLedgerVersion).toBe('function');
    expect(barrel.LEDGER_ERAS).toEqual(['v8', 'v9', 'v10']);
    expect(typeof barrel.UnknownProtocolVersionError).toBe('function');
  });
});
