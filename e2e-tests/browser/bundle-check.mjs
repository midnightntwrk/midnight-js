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

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const bundle = (input, logLevel) =>
  build({ configFile: join(here, 'vite.config.mjs'), logLevel, build: { rollupOptions: { input } } });

await bundle(join(here, 'bundle-entry.mjs'), 'error');

// The guard recognises Vite's stub by an internal id, so prove on every run that it still fires.
const canary = await bundle(join(here, 'node-builtin-canary.mjs'), 'silent').then(
  () => undefined,
  (error) => error
);
if (!String(canary?.message).includes('Node-only module "node:fs"')) {
  throw new Error('The Node-builtin guard did not reject node-builtin-canary.mjs', { cause: canary });
}
