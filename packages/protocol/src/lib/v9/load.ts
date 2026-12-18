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

import type * as V9 from '@midnightntwrk/ledger-v9';

import { Ledger9RuntimeMissingError } from '../../errors';

export type Ledger9Protocol = typeof V9;

let ledger9ModulePromise: Promise<Ledger9Protocol> | undefined;
let ledger9Module: Ledger9Protocol | undefined;

/**
 * The v9 ledger module if {@link loadLedger9Protocol} has resolved, synchronously.
 *
 * @returns The loaded module, or `undefined` before the first successful load.
 */
export const loadedLedger9Protocol = (): Ledger9Protocol | undefined => ledger9Module;

/**
 * The only sanctioned runtime path to the v9 ledger era.
 *
 * The v9 WASM loads on the first call and not before — ledger 9 is a RETAINED era since ledger 10
 * was bound, so a consumer that only ever touches the current era never pays for it.
 *
 * A failed load is not memoised: the rejection propagates as {@link Ledger9RuntimeMissingError} and
 * the next call retries the import.
 *
 * @returns The v9 ledger module, memoised after the first successful load.
 * @throws Ledger9RuntimeMissingError If the `./v9` chunk cannot be imported. The returned promise
 *   rejects with it, carrying the underlying failure on `cause`.
 * @see {@link ModuleGraphAndLazyLoading}
 * @see {@link EraBoundary}
 */
export const loadLedger9Protocol = (): Promise<Ledger9Protocol> =>
  (ledger9ModulePromise ??= import('../../v9.js').then(
    (module) => {
      ledger9Module = module;
      return module;
    },
    (error: unknown) => {
      ledger9ModulePromise = undefined;
      throw new Ledger9RuntimeMissingError(error);
    }
  ));
