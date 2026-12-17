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

import { loadLedger8Protocol } from '@midnightntwrk/midnight-js-protocol';
import { ConfigurationError } from '@midnightntwrk/midnight-js-protocol/errors';
import { proveLedger8Transaction } from '@midnightntwrk/midnight-js-protocol/prove';
import { CostModel, type ProvingProvider, Transaction } from '@midnightntwrk/midnight-js-protocol/v9';
import { CostModel as CostModel10, Transaction as Transaction10 } from '@midnightntwrk/midnight-js-protocol/v10';
import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import {
  createProofProviderFromHandlers,
  type ProofProvider,
  type ProveTxConfig,
  type ZKConfigProvider,
  type ZKConfigRegistry
} from '@midnightntwrk/midnight-js-types';

import {
  DEFAULT_TIMEOUT,
  proofServerTransport,
  type ProvingProviderConfig,
  provingProviderOver} from './http-client-proving-provider';

/** Default proving configuration: `timeout` is {@link DEFAULT_TIMEOUT}. */
export const DEFAULT_CONFIG = {
  timeout: DEFAULT_TIMEOUT,
  zkConfig: undefined
};

// Per-call `proveTxConfig.timeout` > construction-time `config.timeout` > `DEFAULT_TIMEOUT`.
const resolveTimeout = (
  constructionConfig: ProvingProviderConfig | undefined,
  proveTxConfig: ProveTxConfig | undefined
): number => proveTxConfig?.timeout ?? constructionConfig?.timeout ?? DEFAULT_TIMEOUT;

/**
 * Options for {@link httpClientProofProvider}. The connection fields (`url`, `zkConfigProvider`)
 * are combined with the underlying {@link ProvingProviderConfig} into a single flat object.
 */
export interface HttpClientProofProviderOptions<K extends string> extends ProvingProviderConfig {
  /** The URL of the proof server. */
  readonly url: string;
  /** Provider for zero-knowledge configuration artifacts. */
  readonly zkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry;
}

/**
 * Creates a {@link ProofProvider} that proves a whole transaction circuit by circuit through the
 * proof server's `/check` and `/prove` endpoints (`/prove-tx` is not used).
 *
 * It serves every ledger era (`supportedEras` is `['v8', 'v9', 'v10']`): a handle comes back proven
 * in its own era, framed in that era's proof-server wire format. Its own refusals carry a
 * midnight-js `code`; a failure inside proof generation is raised by the ledger runtime and carries
 * none. Only `proveTx` is covered: a hand-wired v8 flow also needs wallet and midnight providers
 * that serve v8 (see `packages/types/docs/provider-era-declarations.md`).
 *
 * @param options Connection and proving configuration — see {@link HttpClientProofProviderOptions}
 * @returns A ProofProvider backed by {@link httpClientProvingProvider}
 * @throws TypeError If `url` is not a valid URL; raised here, at construction.
 * @throws InvalidProtocolSchemeError If `url` is not http or https; raised here, at construction.
 */
export function httpClientProofProvider<K extends string>(
  options: HttpClientProofProviderOptions<K>
): ProofProvider;
/**
 * @deprecated Use the {@link HttpClientProofProviderOptions} object form:
 * `httpClientProofProvider({ url, zkConfigProvider })`.
 *
 * @param url The URL of the proof server
 * @param zkConfigProvider Provider for zero-knowledge configuration artifacts
 * @param config Optional configuration for the underlying ProvingProvider
 * @returns A ProofProvider instance that uses ProvingProvider internally
 * @throws ConfigurationError If `zkConfigProvider` is missing.
 * @throws TypeError If `url` is not a valid URL.
 * @throws InvalidProtocolSchemeError If `url` is not http or https.
 */
export function httpClientProofProvider<K extends string>(
  url: string,
  zkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry,
  config?: ProvingProviderConfig
): ProofProvider;
export function httpClientProofProvider<K extends string>(
  optionsOrUrl: HttpClientProofProviderOptions<K> | string,
  zkConfigProvider?: ZKConfigProvider<K> | ZKConfigRegistry,
  config?: ProvingProviderConfig
): ProofProvider {
  let url: string;
  let resolvedZkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry;
  let resolvedConfig: ProvingProviderConfig | undefined;

  if (typeof optionsOrUrl === 'string') {
    if (zkConfigProvider === undefined) {
      throw new ConfigurationError('zkConfigProvider is required when calling the positional httpClientProofProvider overload');
    }
    url = optionsOrUrl;
    resolvedZkConfigProvider = zkConfigProvider;
    resolvedConfig = config;
  } else {
    const { url: optionsUrl, zkConfigProvider: optionsZkConfigProvider, ...rest } = optionsOrUrl;
    url = optionsUrl;
    resolvedZkConfigProvider = optionsZkConfigProvider;
    resolvedConfig = rest;
  }

  // Built once, so URL validation and the insecure-URL warning fire at wiring time, not per proveTx.
  const transport = proofServerTransport(url, resolvedZkConfigProvider, resolvedConfig);

  // Per era, NOT shared: the proof-server wire format is era-dependent (ADR 0014). Each wrapper
  // also applies one proveTx call's timeout to every check/prove underneath it.
  const provingProviderFor = (era: LedgerEra, proveTxConfig: ProveTxConfig | undefined): ProvingProvider => {
    const eraProvingProvider = provingProviderOver(transport, era);
    const perCallTimeout = resolveTimeout(resolvedConfig, proveTxConfig);
    return {
      check: (serializedPreimage, keyLocation) =>
        eraProvingProvider.check(serializedPreimage, keyLocation, perCallTimeout),
      prove: (serializedPreimage, keyLocation, overwriteBindingInput) =>
        eraProvingProvider.prove(serializedPreimage, keyLocation, overwriteBindingInput, perCallTimeout),
      lookupKey: (keyLocation) => eraProvingProvider.lookupKey(keyLocation)
    };
  };

  return createProofProviderFromHandlers({
    v8: async (tx, proveTxConfig) =>
      proveLedger8Transaction(tx.deserialize({ v8: (await loadLedger8Protocol()).Transaction }), provingProviderFor('v8', proveTxConfig)),
    v9: (tx, proveTxConfig) =>
      tx.deserialize({ v9: Transaction }).prove(provingProviderFor('v9', proveTxConfig), CostModel.initialCostModel()),
    v10: (tx, proveTxConfig) =>
      tx.deserialize({ v10: Transaction10 }).prove(provingProviderFor('v10', proveTxConfig), CostModel10.initialCostModel())
  });
};
