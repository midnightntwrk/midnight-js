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

import type { LedgerEra } from './ledger-version';

export const LEDGER_STATE_KINDS = Object.freeze(['ContractState', 'LedgerParameters', 'ZswapChainState'] as const);

/**
 * A kind of value the ledger writes and the indexer serves as bytes.
 */
export type StateKind = (typeof LEDGER_STATE_KINDS)[number];

// The bracketed number is the format version of one kind, not the ledger era. Pinned by
// test/state-tags.test.ts; see docs/architecture/era-tagged-payload-decoders.md.
export const LEDGER_STATE_TAGS = Object.freeze({
  ContractState: Object.freeze({
    v8: 'midnight:contract-state[v6]',
    v9: 'midnight:contract-state[v8]',
    v10: 'midnight:contract-state[v9]'
  }),
  LedgerParameters: Object.freeze({
    v8: 'midnight:ledger-parameters[v5]',
    v9: 'midnight:ledger-parameters[v8]',
    v10: 'midnight:ledger-parameters[v8]'
  }),
  ZswapChainState: Object.freeze({
    v8: 'midnight:zswap-ledger-state[v5]',
    v9: 'midnight:zswap-ledger-state[v5]',
    v10: 'midnight:zswap-ledger-state[v5]'
  })
} as const satisfies Record<StateKind, Record<LedgerEra, string>>);

type Assert<T extends true> = T;
type Equals<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type TagOf<K extends StateKind, E extends LedgerEra> = (typeof LEDGER_STATE_TAGS)[K][E];
type ErasSharingATag<K extends StateKind> = {
  [A in LedgerEra]: { [B in Exclude<LedgerEra, A>]: TagOf<K, A> extends TagOf<K, B> ? A : never }[Exclude<
    LedgerEra,
    A
  >];
}[LedgerEra];
type _ContractStateTagsAreDistinct = Assert<[ErasSharingATag<'ContractState'>] extends [never] ? true : false>;

// Ledger 10 reuses ledger 9's ledger-parameters tag, and all three eras share the zswap one, so for
// those two kinds the tag cannot say which era wrote the bytes -- the caller's `protocolVersion`
// has to. Narrowed to the known collisions rather than deleted, so a NEW one still fails the build.
// See issue #1865 and docs/architecture/era-tagged-payload-decoders.md.
type _LedgerParametersTagsAreSharedByV9AndV10 = Assert<Equals<ErasSharingATag<'LedgerParameters'>, 'v9' | 'v10'>>;
type _ZswapChainStateTagsAreSharedByEveryEra = Assert<Equals<ErasSharingATag<'ZswapChainState'>, LedgerEra>>;
