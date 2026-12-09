/*
 * This file is part of midnight-js.
 * Copyright (C) 2025-2026 Midnight Foundation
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
import { join } from 'node:path';

/** Every package under `packages/` must appear here, so a new one cannot ship unclassified. */
export const RUNTIME_TARGETS = {
  '@midnightntwrk/midnight-js': 'browser',
  '@midnightntwrk/midnight-js-bundled-contract-module-provider': 'browser',
  '@midnightntwrk/midnight-js-compact': 'node',
  '@midnightntwrk/midnight-js-contracts': 'browser',
  '@midnightntwrk/midnight-js-dapp-connector-proof-provider': 'browser',
  '@midnightntwrk/midnight-js-fetch-zk-config-provider': 'browser',
  '@midnightntwrk/midnight-js-http-client-proof-provider': 'browser',
  '@midnightntwrk/midnight-js-indexer-public-data-provider': 'browser',
  '@midnightntwrk/midnight-js-level-private-state-provider': 'browser',
  '@midnightntwrk/midnight-js-logger-provider': 'browser',
  '@midnightntwrk/midnight-js-node-zk-config-provider': 'node',
  '@midnightntwrk/midnight-js-protocol': 'browser',
  '@midnightntwrk/midnight-js-types': 'browser',
  '@midnightntwrk/midnight-js-utils': 'browser'
};

const readManifests = (packagesDir) =>
  readdirSync(packagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => JSON.parse(readFileSync(join(packagesDir, entry.name, 'package.json'), 'utf8')));

/**
 * The import specifiers of every JavaScript entry a browser package publishes,
 * e.g. `@midnightntwrk/midnight-js-protocol/v9`.
 */
export const browserEntries = (packagesDir, targets = RUNTIME_TARGETS) => {
  const manifests = readManifests(packagesDir);
  const onDisk = manifests.map((manifest) => manifest.name).sort();
  const classified = Object.keys(targets).sort();
  if (JSON.stringify(onDisk) !== JSON.stringify(classified)) {
    const unclassified = onDisk.filter((name) => !classified.includes(name));
    const missing = classified.filter((name) => !onDisk.includes(name));
    throw new Error(
      `RUNTIME_TARGETS in e2e-tests/browser/runtime-targets.mjs does not match packages/. ` +
        `Not classified: [${unclassified.join(', ')}]. Classified but absent: [${missing.join(', ')}].`
    );
  }
  const unknown = classified.filter((name) => !['browser', 'node'].includes(targets[name]));
  if (unknown.length > 0) {
    throw new Error(
      `RUNTIME_TARGETS values must be 'browser' or 'node'. Got another value for: [${unknown.join(', ')}].`
    );
  }
  return manifests
    .filter((manifest) => targets[manifest.name] === 'browser')
    .flatMap((manifest) => {
      const entries = Object.entries(manifest.exports)
        .filter(([, target]) => (typeof target === 'string' ? target : target.default).endsWith('.js'))
        .map(([subpath]) => manifest.name + subpath.slice(1));
      if (entries.length === 0) {
        throw new Error(`${manifest.name} is classified 'browser' but exports no JavaScript entry.`);
      }
      return entries;
    });
};
