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
import * as ledger from '@midnightntwrk/midnight-js-protocol/v9';
import * as ledger10 from '@midnightntwrk/midnight-js-protocol/v10';
import { toHex } from '@midnightntwrk/midnight-js-utils';

import type { RegularTransaction } from '../gen/schema-types';

// Contract-state fixtures are minted here, at test time, from the two ledger
// runtimes themselves — never checked in as byte blobs. Minting keeps the
// fixtures honest (they are whatever the pinned runtimes actually produce)
// and keeps them tiny: a freshly constructed, empty `ContractState` is a few
// dozen bytes, so no large binary ever enters the unit-test run.
//
// The v8 runtime is reached through `loadLedger8Protocol()`, the only sanctioned path to
// it; nothing here depends on the v8 ledger package directly.

/** A newly constructed, empty contract state serialized by the v9 runtime. */
export const mintLedger9ContractStateBytes = (): Uint8Array => new ledger.ContractState().serialize();

/** A newly constructed, empty contract state serialized by the v8 runtime. */
export const mintLedger8ContractStateBytes = async (): Promise<Uint8Array> => {
  const v8 = await loadLedger8Protocol();
  return new v8.ContractState().serialize();
};

/** The v9 fixture in the indexer's wire encoding: lowercase hex, no prefix. */
export const mintLedger9ContractStateHex = (): string => toHex(mintLedger9ContractStateBytes());

/** The v8 fixture in the indexer's wire encoding: lowercase hex, no prefix. */
export const mintLedger8ContractStateHex = async (): Promise<string> => toHex(await mintLedger8ContractStateBytes());

/**
 * Ledger parameters as each runtime writes them.
 *
 * `initialParameters()` is the only parameter set constructible without a chain, and it is enough
 * for what these fixtures are for: the ENVELOPE. A running chain serves different CONTENT -- prices
 * adjust per block -- but the same envelope tag, which is the thing the era dating reads.
 */
export const mintLedger9LedgerParametersBytes = (): Uint8Array => ledger.LedgerParameters.initialParameters().serialize();

/** The v8-era twin of {@link mintLedger9LedgerParametersBytes}, reached through `loadLedger8Protocol()`. */
export const mintLedger8LedgerParametersBytes = async (): Promise<Uint8Array> => {
  const v8 = await loadLedger8Protocol();
  return v8.LedgerParameters.initialParameters().serialize();
};

/** The v9 parameter fixture in the indexer's wire encoding: lowercase hex, no prefix. */
export const mintLedger9LedgerParametersHex = (): string => toHex(mintLedger9LedgerParametersBytes());

/**
 * The ledger 10 parameter fixture. BYTE-IDENTICAL in its envelope to the v9 one: both eras write
 * `ledger-parameters[v8]` (#1865), which is exactly why the era of a parameter set comes from the
 * block that served it and not from these bytes.
 */
export const mintLedger10LedgerParametersBytes = (): Uint8Array => ledger10.LedgerParameters.initialParameters().serialize();

/** The v10 parameter fixture in the indexer's wire encoding: lowercase hex, no prefix. */
export const mintLedger10LedgerParametersHex = (): string => toHex(mintLedger10LedgerParametersBytes());

/** A newly constructed, empty contract state serialized by the v10 runtime. */
export const mintLedger10ContractStateBytes = (): Uint8Array => new ledger10.ContractState().serialize();

/** The v10 fixture in the indexer's wire encoding: lowercase hex, no prefix. */
export const mintLedger10ContractStateHex = (): string => toHex(mintLedger10ContractStateBytes());

/** The v8 parameter fixture in the indexer's wire encoding: lowercase hex, no prefix. */
export const mintLedger8LedgerParametersHex = async (): Promise<string> => toHex(await mintLedger8LedgerParametersBytes());

// A fixed timestamp, so the bytes a block update produces are the same on every run. The value is
// arbitrary; what matters is that both eras are handed the identical one.
const ZSWAP_BLOCK_TIME = new Date(1_000_000);
const ZSWAP_ROOT_RETENTION_SECONDS = 3_600n;

/**
 * A zswap chain state serialized by the v9 runtime, optionally carrying retained past roots.
 *
 * The populated variant exists because an EMPTY state is weak evidence for a claim about a wire
 * format: two eras could agree on nothing and still emit identical bytes for it.
 */
export const mintLedger9ZswapChainStateBytes = (populated = false): Uint8Array =>
  (populated
    ? new ledger.ZswapChainState().postBlockUpdate(ZSWAP_BLOCK_TIME, ZSWAP_ROOT_RETENTION_SECONDS)
    : new ledger.ZswapChainState()
  ).serialize();

/** The v8-era twin of {@link mintLedger9ZswapChainStateBytes}, reached through `loadLedger8Protocol()`. */
export const mintLedger8ZswapChainStateBytes = async (populated = false): Promise<Uint8Array> => {
  const v8 = await loadLedger8Protocol();
  return (
    populated
      ? new v8.ZswapChainState().postBlockUpdate(ZSWAP_BLOCK_TIME)
      : new v8.ZswapChainState()
  ).serialize();
};

/** The v9 zswap fixture in the indexer's wire encoding: lowercase hex, no prefix. */
export const mintLedger9ZswapChainStateHex = (populated = false): string => toHex(mintLedger9ZswapChainStateBytes(populated));

/**
 * A minimal, real v9 transaction in the indexer's wire encoding. Built from
 * the v9 runtime itself so it deserializes for real — no stubbing of the
 * transaction decoder is needed anywhere.
 */
export const mintLedger9TransactionHex = (): string => toHex(ledger.Transaction.fromParts('local-test').mockProve().bind().serialize());

/**
 * The v8-era twin of {@link mintLedger9TransactionHex}: a minimal, real finalized
 * transaction in the indexer's wire encoding, produced by the v8 runtime
 * itself and reached through `loadLedger8Protocol()`, the only sanctioned path to it.
 *
 * `mockProve()` already yields the `(SignatureEnabled, Proof, Binding)` shape a
 * finalized transaction has — no separate `bind()` on this era — so the bytes
 * carry the same `proof,pedersen-schnorr` tag a real finalized v8 transaction
 * does, and round-trip through `Transaction.deserialize('signature', 'proof',
 * 'binding', ...)`.
 */
export const mintLedger8TransactionHex = async (): Promise<string> => {
  const v8 = await loadLedger8Protocol();
  return toHex(v8.Transaction.fromParts('local-test').mockProve().serialize());
};

/** Protocol-version integer for a node release whose ledger runtime is v8. */
export const LEDGER8_ERA_PROTOCOL_VERSION = 1_000_000;

/** Protocol-version integer for a node release whose ledger runtime is v9. */
export const LEDGER9_ERA_PROTOCOL_VERSION = 2_000_000;

/** Protocol-version integer for a node release whose ledger runtime is v10. */
export const LEDGER10_ERA_PROTOCOL_VERSION = 3_000_000;

/**
 * A later v9-era protocol version. Paired with {@link LEDGER9_ERA_PROTOCOL_VERSION}
 * it lets a test tell which of two v9 readings a value came from.
 */
export const LEDGER9_ERA_LATER_PROTOCOL_VERSION = 2_003_000;

/** A protocol-version integer no release of this client can resolve. */
export const UNRESOLVABLE_PROTOCOL_VERSION = 0;

/**
 * A protocol-version integer of a node major newer than this client knows. Node
 * 4.x: it was 3.x until ledger 10 was bound, and the next era to be bound has to
 * move it on again — a version this client CAN place makes every test using it
 * assert the opposite of what it says.
 */
export const NEWER_NETWORK_PROTOCOL_VERSION = 4_000_000;

/** The regular-transaction row shape the read methods consume. */
export type RegularTransactionRow = RegularTransaction & { hash: string; identifiers: string[] };

/** The fields a test varies on a {@link RegularTransactionRow} fixture. */
export interface RegularTransactionFixture {
  readonly protocolVersion: number;
  readonly raw: string;
  readonly indexerId?: number;
  readonly txHash?: string;
  readonly identifiers?: readonly string[];
  readonly contractAddresses?: readonly string[];
  readonly blockHeight?: number;
  readonly blockHash?: string;
  readonly blockAuthor?: string | null;
  readonly blockTimestamp?: number;
  readonly estimatedFees?: string;
  readonly paidFees?: string;
}

/**
 * Builds one regular-transaction row as the indexer's generated types describe
 * it, from the handful of fields a read-path test actually varies.
 *
 * The generated `RegularTransaction` declares two dozen fields no read method
 * touches (dust indices, zswap offsets, merkle-tree roots), so a fixture cannot
 * be a structurally complete value. THIS is the one place that widens a partial
 * row to it — every test builds fixtures through here rather than casting its
 * own literal.
 */
export const regularTransactionRow = (fixture: RegularTransactionFixture): RegularTransactionRow =>
  ({
    id: fixture.indexerId ?? 1,
    protocolVersion: fixture.protocolVersion,
    raw: fixture.raw,
    hash: fixture.txHash ?? 'ab'.repeat(32),
    identifiers: [...(fixture.identifiers ?? ['test-tx-id'])],
    block: {
      height: fixture.blockHeight ?? 10,
      hash: fixture.blockHash ?? 'cd'.repeat(32),
      author: fixture.blockAuthor ?? null,
      timestamp: fixture.blockTimestamp ?? 0
    },
    contractActions: (fixture.contractAddresses ?? []).map((address) => ({ address })),
    unshieldedCreatedOutputs: [],
    unshieldedSpentOutputs: [],
    fees: { estimatedFees: fixture.estimatedFees ?? '1', paidFees: fixture.paidFees ?? '1' },
    transactionResult: { status: 'SUCCESS' as const, segments: null }
  }) as unknown as RegularTransactionRow;
