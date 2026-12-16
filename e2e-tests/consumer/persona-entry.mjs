// This file is part of midnight-js.
// Copyright (C) 2025-2026 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// You may not use this file except in compliance with the License.
// You may obtain a copy of the License at
// http://www.apache.org/licenses/LICENSE-2.0
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//
// @ts-check
//
// Runs inside an installed persona, not in the monorepo. Everything it imports
// resolves the way a real consumer's install resolves it, which is the only
// place these assertions mean anything.
//
// Exits non-zero on the first failed expectation, and prints what it observed
// either way -- a smoke that only says "ok" is impossible to debug from CI logs.

import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';
import { realpathSync } from 'node:fs';

const require = createRequire(import.meta.url);
// `linker-smoke.mjs` passes four: <persona> <the persona's own runtime> <ledger 8
// runtime> <current runtime>. The ledger 8 one is in that list for
// `fork-crossing-entry.mjs`, which asserts against both eras; this entry needs
// only the framework's own, and the framework carries the CURRENT runtime for
// both personas -- that is the whole point of the ledger 8 persona, where the two
// are different majors in one install. Hence the hole: reading the fourth
// argument here compared the framework against 0.16.0 and failed every run.
const [, , personaName, expectedRuntime, , frameworkRuntime, personaRuntimePackage, currentRuntimePackage] =
  process.argv;

const failures = [];
const observed = {};

const check = (label, actual, expected) => {
  observed[label] = actual;
  if (actual !== expected) {
    failures.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
};

/** The version of a package as this persona resolves it, from a given resolution base. */
const versionOf = (specifier, fromSpecifier) => {
  const base =
    fromSpecifier === undefined
      ? require.resolve(`${specifier}/package.json`)
      : createRequire(require.resolve(fromSpecifier)).resolve(`${specifier}/package.json`);
  return require(base).version;
};

/**
 * Where a package physically lives, as resolved from `fromSpecifier`.
 *
 * Resolves the package's own entry rather than `<specifier>/package.json`: not
 * every package exports its manifest, and a missing export would otherwise read
 * as "not installed".
 */
const realPathOf = (specifier, fromSpecifier) => {
  const resolver = fromSpecifier === undefined ? require : createRequire(require.resolve(fromSpecifier));
  return realpathSync(path.dirname(resolver.resolve(specifier)));
};

// 1. The persona's own Compact runtime is the one its era's codegen demands. The
//    PACKAGE differs per era too since upstream split it, so it is passed in
//    rather than spelled here.
check('persona compact-runtime', versionOf(personaRuntimePackage), expectedRuntime);

// 2. The framework brings its own, which for the ledger 8 persona is a DIFFERENT
//    major living in the same install. A hoisted linker cannot satisfy both.
check(
  'framework compact-runtime',
  versionOf(currentRuntimePackage, '@midnightntwrk/midnight-js-protocol'),
  frameworkRuntime
);

// 3. The contract module asserts its own runtime version at import time, so a
//    successful import is the assertion. This is the line that fails loudly if
//    the two copies above collapsed into one.
try {
  // Relative to the PERSONA tree, which `personas.mjs` writes at run time --
  // nothing at this path exists in the repository, so `tsc` cannot resolve it
  // and a wildcard `declare module` cannot help either (ambient declarations
  // are matched on non-relative specifiers only). `@ts-expect-error` rather
  // than a suppression comment, so that if this ever DOES become resolvable
  // the stale exemption fails the lane instead of lingering.
  // @ts-expect-error -- written into the persona tree at run time; see above.
  await import('./contract/index.js');
  observed['contract module import'] = 'ok';
} catch (error) {
  failures.push(`contract module import: ${error instanceof Error ? error.message : String(error)}`);
}

// 4. Ledger 8's runtime is reached only through the framework's loader,
//    and must resolve to exactly one physical copy -- two would make objects
//    minted by one unusable by the other (wasm-bindgen: `expected instance of`).
if (personaName === 'ledger8') {
  try {
    const protocol = await import('@midnightntwrk/midnight-js-protocol');
    const ledger8 = await protocol.loadLedger8Protocol();
    observed['loadLedger8Protocol'] = typeof ledger8 === 'object' && ledger8 !== null ? 'ok' : String(ledger8);
    if (observed['loadLedger8Protocol'] !== 'ok') {
      failures.push(`loadLedger8Protocol returned ${observed['loadLedger8Protocol']}`);
    }
    // `protocol` is the one package that may resolve the ledger 8 runtime, and it
    // must see exactly one copy of it -- two would make objects minted by one
    // unusable by the other (wasm-bindgen: `expected instance of`). Unresolvable counts as
    // a failure, not as zero: an assertion that passes when it cannot look is
    // worse than no assertion.
    let ledger8RuntimePath;
    try {
      ledger8RuntimePath = realPathOf('@midnight-ntwrk/onchain-runtime-v3', '@midnightntwrk/midnight-js-protocol');
      observed['onchain-runtime-v3 via protocol'] = ledger8RuntimePath;
    } catch (error) {
      failures.push(
        `onchain-runtime-v3 is not resolvable from midnight-js-protocol, which owns it: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }

    // The AC6 structural claim, from the consumer's side: nothing outside
    // `protocol` resolves the ledger 8 runtime. Under an isolated linker a
    // package cannot reach an undeclared dependency, so this has to fail.
    let leaked = false;
    try {
      realPathOf('@midnight-ntwrk/onchain-runtime-v3');
      leaked = true;
    } catch {
      leaked = false;
    }
    observed['onchain-runtime-v3 reachable from the dApp'] = leaked;
    if (leaked) {
      failures.push('onchain-runtime-v3 is resolvable directly from the dApp; only protocol should reach it');
    }
  } catch (error) {
    failures.push(`ledger 8 load: ${error instanceof Error ? error.message : String(error)}`);
  }
}

process.stdout.write(`${JSON.stringify({ persona: personaName, observed, failures }, null, 2)}\n`);
process.exit(failures.length === 0 ? 0 : 1);
