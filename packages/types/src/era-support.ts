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

import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';

import { ProviderEraUnsupportedError,type TransactionMethod } from './errors';

/** What every provider of a transaction method states about the eras it serves. */
export interface EraDeclaringProvider {
  readonly supportedEras: readonly LedgerEra[];
}

/**
 * The three providers one transaction passes through, in order. Any object carrying them fits,
 * not only a full `MidnightProviders` set.
 */
export interface TransactionProviders {
  readonly proofProvider: EraDeclaringProvider;
  readonly walletProvider: EraDeclaringProvider;
  readonly midnightProvider: EraDeclaringProvider;
}

// Pipeline order, so the first gap a caller would reach is the one reported (see ADR 0014).
const PROVIDERS_IN_PIPELINE_ORDER: readonly (readonly [keyof TransactionProviders, TransactionMethod])[] = Object.freeze([
  ['proofProvider', 'proveTx'],
  ['walletProvider', 'balanceTx'],
  ['midnightProvider', 'submitTx']
] as const);

// Anything but a list of strings (an older provider, a JS caller's bare string) declares nothing
// and so refuses; reading it as "everything" would let such a provider pass silently.
const declarationOf = (provider: EraDeclaringProvider): readonly string[] => {
  const declared: unknown = provider?.supportedEras;
  return Array.isArray(declared) ? declared.filter((era): era is string => typeof era === 'string') : [];
};

/**
 * Refuses an operation whose ledger era is not served by all three transaction providers.
 * Call it at the start of an operation: proving is the expensive step and comes first.
 *
 * A declaration is a claim only; a provider built from per-era handlers still refuses an era it
 * has no handler for when the handle arrives.
 *
 * @param era The ledger era this operation will run on.
 * @param providers The three providers the transaction will pass through.
 * @throws ProviderEraUnsupportedError naming the first method, in pipeline order,
 *         that does not declare `era`.
 * @see {@link ProviderEraDeclarations} for why the declaration is not trusted.
 */
export const assertProvidersSupportEra = (era: LedgerEra, providers: TransactionProviders): void => {
  for (const [key, methodName] of PROVIDERS_IN_PIPELINE_ORDER) {
    const declared = declarationOf(providers[key]);
    if (!declared.includes(era)) {
      throw new ProviderEraUnsupportedError(methodName, era, declared);
    }
  }
};
