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

import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';

/**
 * The ledger 10 view of a provider set an era-routing function received.
 *
 * `contractModuleProvider` is the one member of the set typed by the era's own runtime: a
 * `compact-runtime-v1` module is not one the v2 executor can bind, and a router is declared with
 * the ledger 9 view of it. Supplying one for a ledger 10 contract is REFUSED rather than dropped —
 * a caller wires it to make a cross-contract call work, so dropping it would fail later as though
 * none had been configured.
 *
 * @param providers The provider set the router received.
 * @param entryPoint The routing function's name, named in the refusal.
 * @returns The same set, without `contractModuleProvider`.
 * @throws InvalidArgumentError if a `contractModuleProvider` is present.
 */
export const toLedger10CallProviders = <P extends { readonly contractModuleProvider?: unknown }>(
  providers: P,
  entryPoint: string
): Omit<P, 'contractModuleProvider'> => {
  const { contractModuleProvider, ...ledger10Providers } = providers;
  if (contractModuleProvider !== undefined) {
    throw new InvalidArgumentError(
      `${entryPoint} was given a contractModuleProvider for a ledger 10 contract. That provider is ` +
        'typed by the ledger 9 runtime, so it cannot resolve a ledger 10 callee module. Call ' +
        'createLedger10UnprovenCallTx directly, whose contractModuleProvider is typed for ledger 10.'
    );
  }
  return ledger10Providers;
};
