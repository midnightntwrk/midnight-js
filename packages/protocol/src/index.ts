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

export * from './errors';
export * from './lib/era/load-era';
export { type Ledger8Protocol, loadLedger8Protocol } from './lib/v8/load';
export * from './lib/v8/load-engine';
export { type Ledger9Protocol, loadLedger9Protocol } from './lib/v9/load';
// Beside the facade rather than on an era's engine: both take era-neutral entry points and are
// named by the era they WRITE, so neither belongs to the era of the artifact that calls it. Adds no
// eager graph — each loads its own ledger lazily (see ModuleGraphAndLazyLoading).
export { rebuildLedger9ExecutableState, reexpressOperationsForLedger9 } from './lib/v9/operations';
export { reexpressOperationsForLedger10 } from './lib/v10/operations';
export * from './version';
export * as platform from '@midnightntwrk/platform-js';
