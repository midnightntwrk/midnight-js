#!/usr/bin/env node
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
// The two dApp personas the split-topology milestone is about, and the
// declarations that make them different from each other.
//
// A ledger 8 dApp pins `@midnight-ntwrk/compact-runtime@0.16.0`, because the
// contract module its pre-fork toolchain emitted calls
// `checkRuntimeVersion('0.16.0')` and throws otherwise. The framework it installs
// resolves the current line for itself. Both have to be resolvable in one
// install, and each contract has to reach the instance ITS codegen imported --
// which the monorepo cannot show, because there is only ever one copy in the
// workspace tree.
//
// NOTE: the two eras stopped colliding on a package NAME when upstream split the
// runtime (ledger 9 is now `compact-runtime-v1`). A hoisted linker can satisfy
// two different names, so the install smoke no longer demonstrates that an
// isolated linker is REQUIRED -- only that the personas resolve correctly under
// one. What still needs isolation is module identity per wrapper, which is what
// `./runtime` and the fork-crossing entry assert.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const CONSUMER_E2E_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPOSITORY_ROOT = path.resolve(CONSUMER_E2E_DIR, '..', '..');
export const TARBALL_DIR = path.join(CONSUMER_E2E_DIR, '.tarballs');

/** Where each persona's contract module comes from, relative to the repository root. */
const LEDGER8_CONTRACT = 'testkit-js/testkit-js/src/fixtures/hf/counter-016/compiled';
const CURRENT_CONTRACT = 'testkit-js/testkit-js-e2e/src/contract/compiled/counter';

/** Where the e2e suite's compiled contracts live, relative to the repository root. */
const E2E_COMPILED = 'testkit-js/testkit-js-e2e/src/contract/compiled';

/**
 * The current-era contracts the fork matrix drives after the boundary.
 *
 * The ledger 8 toolchain (`compactc` 0.31.1) left exactly one COMMITTED fixture
 * in this repository, `counter-016`; ledger 8 twins of these are built on
 * demand instead -- see {@link LEDGER8_TWINS}. Each list has one key the other
 * lacks: `events` has no ledger 8 twin that can exist, and `private-counter` has
 * no current-era leg worth running.
 *
 * What this current-era set covers is the other half of the same question:
 * whether the framework's full contract surface works on a chain that carries
 * pre-fork history, which is where every consumer is on day one after the fork.
 */
export const MATRIX_CONTRACTS = [
  'simple',
  'unshielded',
  'shielded',
  'shielded-fallible',
  'fee-mint',
  'events',
  'block-time'
];

/**
 * The last compiler of the previous era, and the one `counter-016` was built
 * with. A constant in the same sense {@link LEDGER8_RUNTIME} is: 0.31.1 is what
 * the pre-fork toolchain was, and it does not move.
 */
export const LEDGER8_COMPILER = '0.31.1';

/** Where `build-ledger8-twins.mjs` puts what it compiles. Gitignored -- the set is about 262 MB. */
export const LEDGER8_TWIN_DIR = path.join(CONSUMER_E2E_DIR, '.retained');

/** One twin's artifact directory, which is also the ZK artifact root a provider is pointed at. */
export const ledger8TwinPath = (key) => path.join(LEDGER8_TWIN_DIR, key);

/**
 * The e2e contracts a LEDGER 8 twin can be built for, so that the fork crossing's actual
 * question -- deployed below the boundary, called above it -- can be asked of
 * something other than a counter.
 *
 * `events` is absent and cannot be added: contract events are a MIP-0002 feature
 * and `emit` is not a language-0.23 form, so `events.compact` fails to compile
 * against this toolchain with `unbound identifier emit`. Everything else builds
 * from the same unmodified source the current-era suite compiles.
 *
 * `private-counter` is LEDGER 8 ONLY, and it is the exact mirror of `events`: it
 * is the only contract in either matrix that declares a WITNESS, and its subject
 * is private state written below the boundary and read above it. A current-era
 * deploy happens after the fork and so has no pre-fork private state to carry --
 * it would be a witness contract working, which is not what this matrix is for.
 * {@link resolveContractSelection} narrows its shard to the ledger 8 half alone,
 * the same way it narrows `events` to the current half.
 */
export const LEDGER8_TWINS = [
  'simple',
  'unshielded',
  'shielded',
  'shielded-fallible',
  'fee-mint',
  'block-time',
  'private-counter'
];

/**
 * The Compact runtime each persona declares. These two numbers are the experiment:
 * the ledger 8 one is what the pre-fork toolchain's codegen asserts, the current
 * one is what this repo's own toolchain asserts.
 */
export const LEDGER8_RUNTIME = '0.16.0';

/**
 * The npm package each era's runtime is published as.
 *
 * Upstream split the runtime in two: ledger 9 is `compact-runtime-v1` and ledger
 * 10 is `-v2`, both on line 0.23, so a version number no longer identifies an era
 * and the PACKAGE has to be carried beside it. The pre-fork name keeps its
 * original spelling because the ledger 8 codegen emits that specifier and those
 * artifacts are never recompiled.
 */
export const LEDGER8_RUNTIME_PACKAGE = '@midnight-ntwrk/compact-runtime';
export const CURRENT_RUNTIME_PACKAGE = '@midnightntwrk/compact-runtime-v1';

/**
 * Read from the repository's own pin rather than restated here.
 *
 * The current contract module is recompiled whenever the toolchain moves, and it
 * asserts its runtime version at import time -- so a hardcoded copy of this
 * number silently goes stale on every `compactc` bump and the persona then fails
 * for a reason that has nothing to do with what it is testing. The ledger 8 one
 * above is a genuine constant: 0.16.0 is fixed by the pre-fork toolchain.
 */
export const CURRENT_RUNTIME = (() => {
  const root = JSON.parse(readFileSync(path.join(REPOSITORY_ROOT, 'package.json'), 'utf8'));
  // `resolutions` is where this repo pins it, which is also what every workspace
  // actually resolves; `devDependencies` is checked as a fallback rather than
  // assumed absent.
  const pinned =
    root.resolutions?.[CURRENT_RUNTIME_PACKAGE] ?? root.devDependencies?.[CURRENT_RUNTIME_PACKAGE];
  if (typeof pinned !== 'string') {
    throw new Error(`The repository root does not pin ${CURRENT_RUNTIME_PACKAGE}`);
  }
  return pinned;
})();

/**
 * A dApp that holds contracts from BOTH eras at once -- the shape FR0 describes.
 *
 * It declares no Compact runtime of its own. Each contract instead arrives as its
 * own little package that declares the runtime its codegen demands, which is what
 * a real consumer's tree looks like once a ledger 8 contract is packaged rather
 * than pasted in. Under an isolated linker the two runtimes coexist; that is the
 * only arrangement in which one process can execute a pre-fork contract and a
 * current one, and therefore the only arrangement in which the fork crossing can be written.
 */
export const CONTRACT_PACKAGES = {
  ledger8: {
    name: '@midnight-ntwrk/fork-ledger8-baseline',
    runtime: LEDGER8_RUNTIME,
    runtimePackage: LEDGER8_RUNTIME_PACKAGE,
    source: LEDGER8_CONTRACT
  },
  current: {
    name: '@midnight-ntwrk/fork-current-baseline',
    runtime: CURRENT_RUNTIME,
    runtimePackage: CURRENT_RUNTIME_PACKAGE,
    source: CURRENT_CONTRACT
  },
  // Wrapped the same way as the two above rather than reached for through the
  // e2e workspace: the point of this tier is what an installed consumer can
  // resolve, and a package that came from the monorepo's own tree would answer a
  // different question.
  ...Object.fromEntries(
    MATRIX_CONTRACTS.map((key) => [
      key,
      {
        name: `@midnight-ntwrk/fork-current-${key}`,
        runtime: CURRENT_RUNTIME,
        runtimePackage: CURRENT_RUNTIME_PACKAGE,
        source: `${E2E_COMPILED}/${key}`
      }
    ])
  ),
  // The ledger 8 twins, keyed apart from their current-era namesakes because a
  // persona holds BOTH: `unshielded` and `ledger8-unshielded` are the same
  // source through two toolchains, and the whole point is that they resolve
  // different Compact runtimes in one install.
  ...Object.fromEntries(
    LEDGER8_TWINS.map((key) => [
      `ledger8-${key}`,
      {
        name: `@midnight-ntwrk/fork-ledger8-${key}`,
        runtime: LEDGER8_RUNTIME,
        runtimePackage: LEDGER8_RUNTIME_PACKAGE,
        source: path.relative(REPOSITORY_ROOT, ledger8TwinPath(key))
      }
    ])
  )
};

/**
 * Narrows the fork matrices to a requested subset of contracts.
 *
 * The scenario is sharded one contract per CI job, and a shard that silently ran
 * the wrong set -- or nothing -- would report green for work it never did. So an
 * unknown key is refused by name rather than filtered away, and an empty
 * selection is refused too.
 *
 * EACH HALF IS AN INTERSECTION, not the whole request, and the two asymmetries
 * are real rather than defensive: `events` is a legitimate key with no ledger 8
 * twin that can exist, and `private-counter` is a legitimate key with no
 * current-era leg worth running. Asking for either must narrow the other half to
 * nothing without failing, so that a one-contract shard runs exactly the legs
 * that contract has.
 *
 * A key is known if EITHER matrix claims it. Validating against the current-era
 * list alone -- which is what this did while every ledger 8 twin was also a
 * current-era one -- would refuse `private-counter` as a typo.
 *
 * @param requested Contract keys, or `undefined` for the whole matrix.
 * @returns The current-era and ledger 8 keys this run covers.
 */
export const resolveContractSelection = (requested) => {
  if (requested === undefined) {
    return { current: [...MATRIX_CONTRACTS], ledger8: [...LEDGER8_TWINS] };
  }
  const keys = requested.filter((key) => key !== '');
  const known = [...new Set([...MATRIX_CONTRACTS, ...LEDGER8_TWINS])];
  const unknown = keys.filter((key) => !known.includes(key));
  if (unknown.length > 0) {
    throw new Error(`Not a fork-matrix contract: ${unknown.join(', ')}. Known: ${known.join(', ')}`);
  }
  if (keys.length === 0) {
    throw new Error('A fork-matrix contract selection cannot be empty; omit it to run the whole matrix');
  }
  return {
    current: keys.filter((key) => MATRIX_CONTRACTS.includes(key)),
    ledger8: keys.filter((key) => LEDGER8_TWINS.includes(key))
  };
};

/** The ledger 8 twins as persona contract keys. */
export const LEDGER8_MATRIX_CONTRACTS = LEDGER8_TWINS.map((key) => `ledger8-${key}`);

/** The `package.json` of one wrapped contract. */
export const contractPackageManifest = (contract) => ({
  name: contract.name,
  version: '0.0.0',
  private: true,
  type: 'module',
  // `./package.json` is exported deliberately: the smoke reads it to report which
  // Compact runtime this wrapper resolved, and a package that hides its manifest
  // cannot be interrogated that way.
  //
  // `./runtime` re-exports the very Compact runtime instance
  // this wrapper's codegen imports. A caller that has to hand the contract a
  // state value must mint it in THAT instance: `ledger()` checks its argument
  // with `instanceof`, and a handle from any other copy is refused. Resolving
  // the runtime from outside cannot answer which copy the wrapper got, so the
  // wrapper hands it over instead -- the same reason `protocol` takes its
  // ledger 8 values from one module rather than assembling them.
  exports: {
    '.': './contract/index.js',
    './contract/*': './contract/*',
    './runtime': './runtime.js',
    './package.json': './package.json'
  },
  dependencies: { [contract.runtimePackage]: contract.runtime }
});

/**
 * Native packages this repository pins so that exactly one physical copy of each
 * is installed, carried into every persona. Read rather than restated, so a bump
 * moves both together.
 */
export const PINNED_LEDGER8_RUNTIME = (() => {
  const root = JSON.parse(readFileSync(path.join(REPOSITORY_ROOT, 'package.json'), 'utf8'));
  const pinned = root.resolutions?.['@midnight-ntwrk/onchain-runtime-v3'];
  if (typeof pinned !== 'string') {
    throw new Error('The repository root does not pin @midnight-ntwrk/onchain-runtime-v3');
  }

  const protocol = JSON.parse(
    readFileSync(path.join(REPOSITORY_ROOT, 'packages', 'protocol', 'package.json'), 'utf8')
  ).dependencies;

  // ledger-v8 is dual-published, and the two names are two physical packages:
  // `protocol` pins the new scope, while wallet-sdk 2.0.0-beta.3 reaches for the
  // old one. Installing both means two WASM instances, and an object minted by
  // either is refused by the other's classes ("expected instance of
  // LedgerParameters"). Aliasing the old name onto the new package collapses them
  // into one -- the same device `protocol` uses for `compact-runtime-ledger8`.
  const ledger8 = protocol?.['@midnightntwrk/ledger-v8'];
  if (typeof ledger8 !== 'string') {
    throw new Error('packages/protocol does not pin @midnightntwrk/ledger-v8');
  }

  // One name, but still two copies without this. `compact-js` asks for ledger-v9
  // through a caret over a prerelease, and a persona installs into its own project
  // where this repository's `resolutions` do not reach -- so the caret takes
  // whichever rc was published last, next to the exact version the framework
  // tarballs carry. Two instances again, failing the same `instanceof` checks.
  const ledger9 = protocol?.['@midnightntwrk/ledger-v9'];
  if (typeof ledger9 !== 'string') {
    throw new Error('packages/protocol does not pin @midnightntwrk/ledger-v9');
  }

  return {
    '@midnight-ntwrk/onchain-runtime-v3': pinned,
    '@midnight-ntwrk/ledger-v8': `npm:@midnightntwrk/ledger-v8@${ledger8}`,
    '@midnightntwrk/ledger-v9': ledger9
  };
})();

export const PERSONAS = {
  ledger8: {
    runtime: LEDGER8_RUNTIME,
    runtimePackage: LEDGER8_RUNTIME_PACKAGE,
    contractSource: LEDGER8_CONTRACT,
    // Only what a ledger 8 dApp actually reaches for. Keeping this narrow is
    // deliberate: a persona that installed every package would not show which
    // ones a real consumer's resolution has to satisfy.
    framework: ['@midnightntwrk/midnight-js', '@midnightntwrk/midnight-js-protocol']
  },
  current: {
    runtime: CURRENT_RUNTIME,
    runtimePackage: CURRENT_RUNTIME_PACKAGE,
    contractSource: CURRENT_CONTRACT,
    framework: ['@midnightntwrk/midnight-js', '@midnightntwrk/midnight-js-protocol']
  },
  'fork-crossing': {
    // No runtime of its own: each wrapped contract brings the one its era needs.
    runtime: undefined,
    entry: 'fork-crossing-entry',
    contracts: ['ledger8', 'current'],
    framework: [
      '@midnightntwrk/midnight-js',
      '@midnightntwrk/midnight-js-protocol',
      '@midnightntwrk/midnight-js-contracts',
      '@midnightntwrk/midnight-js-indexer-public-data-provider',
      '@midnightntwrk/midnight-js-http-client-proof-provider',
      '@midnightntwrk/midnight-js-node-zk-config-provider',
      '@midnightntwrk/midnight-js-level-private-state-provider',
      // The dApp persona uses the testkit's wallet and provider wiring rather than
      // reimplementing them; a real dApp would bring its own wallet integration.
      '@midnightntwrk/testkit-js'
    ]
  }
};

export const readManifest = () => {
  const manifestPath = path.join(TARBALL_DIR, 'manifest.json');
  try {
    return JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch (error) {
    throw new Error(`No tarball manifest at ${manifestPath}; run \`node e2e-tests/consumer/pack-framework.mjs\` first`, {
      cause: error
    });
  }
};

/**
 * Builds a persona's `package.json`.
 *
 * Every framework package is pinned to its tarball, including the transitive ones
 * the persona does not name: a tarball's own dependency ranges point at registry
 * versions that are not published yet, so without pinning the whole set the
 * install reaches for versions that do not exist.
 */
export const personaManifest = (name, persona, manifest, packageManager, tarballDir, extraContracts = []) => {
  // Absolute, and pointing at the staged copy: the persona is installed outside
  // the repository, and pnpm encodes a tarball's path into a store filename, so
  // the path has to be both absolute and short.
  const tarballSpecifier = (packageName) => `file:${path.join(tarballDir, path.basename(manifest.packages[packageName]))}`;
  const everyFrameworkPackage = Object.keys(manifest.packages);

  const dependencies = {
    ...(persona.runtime === undefined ? {} : { [persona.runtimePackage]: persona.runtime }),
    ...Object.fromEntries(
      [...(persona.contracts ?? []), ...extraContracts].map((key) => [
        CONTRACT_PACKAGES[key].name,
        `file:./contracts/${key}`
      ])
    ),
    ...Object.fromEntries(persona.framework.map((packageName) => [packageName, tarballSpecifier(packageName)]))
  };

  const overrides = Object.fromEntries(
    everyFrameworkPackage.map((packageName) => [packageName, tarballSpecifier(packageName)])
  );

  // The ledger 8 runtime has to be pinned, not just installed. `compact-runtime@0.16`
  // asks for `onchain-runtime-v3@^3.0.0` while `protocol` pins one exact version, so
  // without this a resolver satisfies both with two different copies -- and objects
  // minted by one are rejected by the other's classes (`expected instance of`).
  // This repository pins it in `resolutions` for exactly that reason; a consumer
  // installing the framework alongside a ledger 8 contract has to do the same.
  for (const [name, version] of Object.entries(PINNED_LEDGER8_RUNTIME)) {
    overrides[name] = version;
  }

  return {
    name: `@midnight-ntwrk/consumer-e2e-persona-${name}`,
    version: '0.0.0',
    private: true,
    type: 'module',
    ...(packageManager === undefined ? {} : { packageManager }),
    dependencies,
    // Yarn reads these here; the pnpm linker copies them into `pnpm-workspace.yaml`.
    resolutions: overrides
  };
};
