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

import { isBuiltin } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';
import wasm from 'vite-plugin-wasm';

import { browserEntries } from './runtime-targets.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ENTRIES_ID = 'virtual:browser-entries';

/** Exposes every browser entry as `{ specifier: () => import(specifier) }`. */
const browserEntriesModule = () => ({
  name: 'browser-entries',
  resolveId: (id) => (id === ENTRIES_ID ? `\0${ENTRIES_ID}` : null),
  load(id) {
    if (id !== `\0${ENTRIES_ID}`) return null;
    const lines = browserEntries(join(here, '..', '..', 'packages')).map(
      (specifier) => `  ${JSON.stringify(specifier)}: () => import(${JSON.stringify(specifier)})`
    );
    return `export default {\n${lines.join(',\n')}\n};\n`;
  }
});

const KNOWN_UPSTREAM = [
  // utils -> @midnightntwrk/wallet-sdk-address-format -> @subsquid/scale-codec and
  // @subsquid/util-internal-hex do `require('assert')`.
  { builtin: 'assert', importer: '/node_modules/@subsquid/' }
];

/**
 * Vite replaces a Node builtin with an empty stub and only warns. Here that is an error.
 * A builtin name that resolves to an installed package (`buffer`) is not a stub and passes.
 */
const failOnNodeBuiltins = () => ({
  name: 'fail-on-node-builtins',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
    const builtin = source.replace(/^node:/, '');
    const known = KNOWN_UPSTREAM.some((entry) => entry.builtin === builtin && importer?.includes(entry.importer));
    if (resolved?.id === '__vite-browser-external' && isBuiltin(source) && !known) {
      this.error(`Node-only module "${source}" is reachable from a browser entry, imported by ${importer}`);
    }
    return resolved;
  }
});

export default defineConfig({
  root: here,
  plugins: [wasm(), browserEntriesModule(), failOnNodeBuiltins()],
  // The dev server cannot see through the virtual entry list. Without the real files it finds
  // dependencies mid-run, re-optimizes and reloads the page, which fails a test at random.
  optimizeDeps: { entries: ['*.browser-test.mjs', '../../packages/*/dist/**/*.js'] },
  build: {
    write: false,
    target: 'esnext',
    rollupOptions: { input: join(here, 'bundle-entry.mjs') }
  }
});
