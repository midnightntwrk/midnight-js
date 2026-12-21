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

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import * as transaction from '../transaction';

const PACKAGE_ROOT = resolve(__dirname, '../..');

// Subpaths that address a file shipped as-is rather than a build entry.
const NON_ENTRY_SUBPATHS = ['./package.json'];

const DIST_PREFIX = './dist/';

// Matches every module extension the build has ever emitted for one entry:
// `.js`, `.mjs`, `.cjs` and their declaration counterparts. Stripping it turns
// a target path into the entry name shared by all of a subpath's conditions.
const MODULE_EXTENSION = /\.(?:d\.)?[mc]?[jt]s$/;

const readExportsMap = (): Record<string, unknown> => {
  const manifest: unknown = JSON.parse(readFileSync(resolve(PACKAGE_ROOT, 'package.json'), 'utf8'));
  if (typeof manifest !== 'object' || manifest === null || !('exports' in manifest)) {
    throw new Error('packages/protocol/package.json declares no "exports" map');
  }
  const { exports } = manifest;
  if (typeof exports !== 'object' || exports === null || Array.isArray(exports)) {
    throw new Error('packages/protocol "exports" must be a map of subpaths');
  }
  return { ...exports };
};

const collectTargetPaths = (node: unknown): string[] => {
  if (typeof node === 'string') {
    return [node];
  }
  if (typeof node === 'object' && node !== null) {
    return Object.values(node).flatMap(collectTargetPaths);
  }
  throw new Error(`"exports" target must be a string or a condition map, got ${JSON.stringify(node)}`);
};

const entryNameOf = (targetPath: string): string => {
  if (!targetPath.startsWith(DIST_PREFIX)) {
    throw new Error(`"exports" target ${targetPath} does not point into ${DIST_PREFIX}`);
  }
  const fileName = targetPath.slice(DIST_PREFIX.length);
  const entryName = fileName.replace(MODULE_EXTENSION, '');
  if (entryName === fileName) {
    throw new Error(`"exports" target ${targetPath} has no recognised module extension`);
  }
  return entryName;
};

const entryNamesBySubpath = (): Map<string, string[]> =>
  new Map(
    Object.entries(readExportsMap())
      .filter(([subpath]) => !NON_ENTRY_SUBPATHS.includes(subpath))
      .map(([subpath, target]) => [subpath, [...new Set(collectTargetPaths(target).map(entryNameOf))]])
  );

// Each of these re-exports one upstream entry whole.
const LEDGER9_REEXPORTS: readonly (readonly [subpath: string, load: () => Promise<Record<string, unknown>>])[] = [
  ['./v9', () => import('@midnightntwrk/ledger-v9')],
  ['./v9/compact-runtime', () => import('@midnightntwrk/compact-runtime-v1')],
  ['./v9/compact-js/effect', () => import('@midnightntwrk/compact-js/v9/effect')],
  ['./v9/compact-js/effect/Contract', () => import('@midnightntwrk/compact-js/effect/Contract')],
  ['./v9/onchain-runtime', () => import('@midnightntwrk/onchain-runtime-v4')]
];

const LEDGER9_SUBPATHS: readonly string[] = [...LEDGER9_REEXPORTS.map(([subpath]) => subpath), './v9/compact-js'];

const REMOVED_SUBPATHS = [
  './ledger',
  './compact-runtime',
  './compact-js',
  './compact-js/effect',
  './compact-js/effect/Contract',
  './onchain-runtime',
  './engine'
];

const sourceEntryNames = (): string[] =>
  readdirSync(resolve(PACKAGE_ROOT, 'src'), { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => entry.name.replace(/\.ts$/, ''));

describe('protocol export surface', () => {
  /**
   * @given the `exports` map of `@midnightntwrk/midnight-js-protocol`
   * @when every condition of a subpath is reduced to its entry name
   * @then all conditions of that subpath name the same entry
   */
  it('resolves each subpath to a single build entry', () => {
    const mismatched = [...entryNamesBySubpath()].filter(([, entryNames]) => entryNames.length !== 1);

    expect(mismatched).toEqual([]);
  });

  /**
   * @given the `exports` map and the top-level modules under `src`
   * @when both are reduced to entry names
   * @then the two sets are equal, so no source entry is unreachable and no
   *       subpath points at an entry the build cannot produce
   */
  it('exports exactly one subpath per top-level source module', () => {
    const exported = [...entryNamesBySubpath().values()].flat();

    expect([...new Set(exported)].sort()).toEqual(sourceEntryNames().sort());
  });

  it('publishes exactly the era-named ledger 9 subpaths', () => {
    const eraNamed = [...entryNamesBySubpath().keys()].filter((subpath) => subpath === './v9' || subpath.startsWith('./v9/'));

    expect(eraNamed.sort()).toEqual([...LEDGER9_SUBPATHS].sort());
  });

  it('publishes no subpath that leaves out the ledger it serves', () => {
    const subpaths = [...entryNamesBySubpath().keys()];

    expect(REMOVED_SUBPATHS.filter((removed) => subpaths.includes(removed))).toEqual([]);
  });

  it('serves the ledger 8 engine from ./v8/engine', () => {
    expect(entryNamesBySubpath().get('./v8/engine')).toEqual(['engine']);
  });

  it.each(LEDGER9_REEXPORTS)('serves exactly the ledger 9 package from %s', async (subpath, load) => {
    const entryName = entryNamesBySubpath().get(subpath)?.[0];
    expect(entryName).toBeTypeOf('string');
    const served: Record<string, unknown> = await import(`../${entryName}.ts`);
    const upstream = await load();

    expect(Object.keys(served).sort()).toEqual(Object.keys(upstream).sort());
    expect(Object.keys(served).filter((name) => served[name] !== upstream[name])).toEqual([]);
  });

  /**
   * @given the ./v9/compact-js/effect facade and compact-js's unsuffixed entry
   * @when the era-bound members of each are compared
   * @then the facade serves ledger 9 and is not the unsuffixed entry, which
   *       follows compact-js's current-era binding past the fork (issue #1832)
   */
  it('binds ./v9/compact-js/effect to ledger 9, not to the era compact-js currently defaults to', async () => {
    const served = await import('../v9-compact-js-effect');
    const unsuffixed = await import('@midnightntwrk/compact-js/effect');

    expect(served.Ledger.era.ledger).toBe(9);
    // Identity, not shape: both entries carry these three names, and today both
    // resolve them to ledger 9. Only the object identity tells them apart.
    const shared = (['Ledger', 'CompactRuntime', 'ContractExecutable'] as const).filter(
      (name) => served[name] === unsuffixed[name]
    );

    expect(shared).toEqual([]);
  });

  /**
   * @given the ./v9/compact-js/effect and ./v9/compact-runtime facades
   * @when the runtime the first one binds is compared with the second
   * @then they are the same ledger 9 runtime
   */
  it('pairs ./v9/compact-js/effect with the runtime ./v9/compact-runtime serves', async () => {
    const served = await import('../v9-compact-js-effect');
    const runtime = await import('../v9-compact-runtime');

    expect(served.Ledger.era.runtimePackage).toBe('@midnightntwrk/compact-runtime-v1');
    expect(served.CompactRuntime.ContractState).toBe(runtime.ContractState);
  });

  /**
   * @given the ./v9/compact-js facade, compact-js's unsuffixed entry and its ledger 9 entry
   * @when the members of the facade are compared with both
   * @then the facade keeps the names of the unsuffixed entry, and its one era-bound member is the
   *       ledger 9 one, not the one that follows compact-js's current era (issue #1832)
   */
  it('binds ./v9/compact-js to ledger 9 under the names of the unsuffixed entry', async () => {
    const served: Record<string, unknown> = await import('../v9-compact-js');
    const unsuffixed: Record<string, unknown> = await import('@midnightntwrk/compact-js');
    const pinned = await import('@midnightntwrk/compact-js/v9');

    expect(Object.keys(served).sort()).toEqual(Object.keys(unsuffixed).sort());
    expect(served.ContractExecutable).toBe(pinned.ContractExecutable);
    // Identity, as above: every other member binds no era, so both entries serve the same object.
    expect(Object.keys(served).filter((name) => served[name] !== unsuffixed[name])).toEqual(['ContractExecutable']);
  });

  /**
   * @given a Contract facade and the Contract namespace of the same era's pinned compact-js entry
   * @when their members are compared
   * @then they are the same objects, so the era-free module the facade re-exports is the one the
   *       pinned entry serves
   */
  it.each([
    ['./v9', () => import('../v9-compact-js-effect-contract'), () => import('@midnightntwrk/compact-js/v9/effect')],
    ['./v10', () => import('../v10-compact-js-effect-contract'), () => import('@midnightntwrk/compact-js/v10/effect')]
  ])('serves from %s/compact-js/effect/Contract the Contract module of the pinned entry', async (_era, load, loadPinned) => {
    const served: Record<string, unknown> = await load();
    const pinned: Record<string, unknown> = (await loadPinned()).Contract;

    expect(Object.keys(served).sort()).toEqual(Object.keys(pinned).sort());
    expect(Object.keys(served).filter((name) => served[name] !== pinned[name])).toEqual([]);
  });

  it('publishes exactly the deserializer, the instance check and the stage reader from ./transaction', () => {
    expect(Object.keys(transaction).sort()).toEqual([
      'deserializeTransactionAtStage',
      'isFrameworkLedgerTransaction',
      'transactionStageOf'
    ]);
  });
});
