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

import type { FinalizedTx, LedgerTransaction } from './ledger-transaction';
import type { FinalizedTxRecord, Ledger9FinalizedTxData, Ledger10FinalizedTxData } from './midnight-types';

/**
 * The v8 variant of {@link FinalizedTxRead}. Carries the same
 * finalized-transaction metadata as {@link Ledger9FinalizedTxData} — both variants extend
 * {@link FinalizedTxRecord} — and the transaction as a {@link FinalizedTx}
 * handle whose era is v8: `record.tx.era === record.era`.
 *
 * `era` is derived from the record's own `protocolVersion` by the provider
 * that builds it, so this shape is only produced for a record that resolves to
 * the v8 ledger runtime.
 *
 * A provider that decodes per era produces this variant for any record whose
 * `protocolVersion` places it in the v8 era. A consumer that narrows on
 * `era` therefore has to handle it: it is a value the read surface really
 * returns, not a placeholder.
 */
export interface Ledger8FinalizedTxData extends FinalizedTxRecord {
  readonly era: 'v8';
  /** The finalized transaction, as a v8 handle. */
  readonly tx: LedgerTransaction<'Finalized', 'v8'>;
}

/**
 * A finalized transaction record, discriminated by which ledger runtime
 * produced it. Every variant carries identical metadata and a {@link FinalizedTx}
 * handle of its own era, so narrowing on `era` narrows `tx.era` with it.
 * Read the transaction with your own ledger copy: `record.tx.deserialize({ v10: Transaction })`.
 *
 * The discriminant is only as trustworthy as the provider that produced it: this framework's
 * providers derive it from the record's `protocolVersion`, a third-party one need not (see
 * {@link VersionTaggedPayloads}).
 */
export type FinalizedTxRead = Ledger8FinalizedTxData | Ledger9FinalizedTxData | Ledger10FinalizedTxData;

// Compile-time check that the read variants and `LedgerEra` name the same eras. Keep the tuple:
// a bare `D extends never` distributes over `never`, yields `never`, and always passes.
type Assert<T extends true> = T;
type _EveryEraHasAReadVariant = Assert<
  [Exclude<LedgerEra, FinalizedTxRead['era']>] extends [never] ? true : false
>;
type _NoReadVariantOutsideTheEraSet = Assert<
  [Exclude<FinalizedTxRead['era'], LedgerEra>] extends [never] ? true : false
>;
