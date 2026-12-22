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

import type { ContractModuleProvider as ModuleProvider9 } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { ContractModuleProvider as ModuleProvider10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';

type ModuleProviderByEra = {
  v8: ModuleProvider9;
  v9: ModuleProvider9;
  v10: ModuleProvider10;
};

type ModuleConfig<M> = { readonly contractModuleProvider?: M } | { readonly moduleProvider?: M } | undefined;

/**
 * The caller pairs the modules with the artifact. Compact providers have no era tag, so
 * only narrow at the artifact dispatch boundary, without inspecting lazy modules (ADR 0033).
 */
export const providersForArtifact = <E extends LedgerEra, P extends ModuleConfig<ModuleProviderByEra[LedgerEra]>>(
  _era: E,
  providers: P
): Extract<P, ModuleConfig<ModuleProviderByEra[E]>> => providers as Extract<P, ModuleConfig<ModuleProviderByEra[E]>>;
