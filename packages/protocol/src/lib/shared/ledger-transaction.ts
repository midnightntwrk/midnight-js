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

import type {
  Binding,
  FinalizedTransaction,
  PreBinding,
  PreProof,
  Proof,
  SignatureEnabled,
  Transaction as Ledger9TransactionAt,
  UnprovenTransaction
} from '@midnightntwrk/ledger-v9';
import type {
  Binding as Binding10,
  FinalizedTransaction as FinalizedTransaction10,
  PreBinding as PreBinding10,
  PreProof as PreProof10,
  Proof as Proof10,
  SignatureEnabled as SignatureEnabled10,
  Transaction as Ledger10TransactionAt,
  UnprovenTransaction as UnprovenTransaction10
} from '@midnightntwrk/ledger-v10';
import { Transaction as Ledger10Transaction } from '@midnightntwrk/ledger-v10';

import {
  InvalidArgumentError,
  PayloadNotATransactionError,
  TRANSACTION_TAG_PREFIX,
  UnknownLedgerEraError
} from '../../errors';
import type * as Ledger8 from '../../v8.js';
import { type Ledger8Protocol, loadedLedger8Protocol, loadLedger8Protocol } from '../v8/load';
import { type Ledger9Protocol, loadedLedger9Protocol, loadLedger9Protocol } from '../v9/load';
import { LEDGER_ERAS, type LedgerEra } from './ledger-version';
import { TRANSACTION_STAGES, type TransactionStage } from './transaction-tags';

export type { TransactionStage };

/** The ledger transaction class of each era at each {@link TransactionStage}. */
export interface LedgerTransactionTypes {
  v8: {
    Unproven: Ledger8.UnprovenTransaction;
    Unbound: Ledger8.Transaction<Ledger8.SignatureEnabled, Ledger8.Proof, Ledger8.PreBinding>;
    Finalized: Ledger8.FinalizedTransaction;
  };
  v9: {
    Unproven: UnprovenTransaction;
    Unbound: Ledger9TransactionAt<SignatureEnabled, Proof, PreBinding>;
    Finalized: FinalizedTransaction;
  };
  v10: {
    Unproven: UnprovenTransaction10;
    Unbound: Ledger10TransactionAt<SignatureEnabled10, Proof10, PreBinding10>;
    Finalized: FinalizedTransaction10;
  };
}

/**
 * Whether a value is a transaction of the ledger copy this framework loaded:
 * `'own'` when it is, `'foreign-instance'` when it is a transaction object of
 * another WASM instance of the same package, `'not-a-transaction'` when it is
 * not a transaction object at all (bytes, `undefined`, a plain object), and
 * `'ledger8-not-loaded'` / `'ledger9-not-loaded'` when that RETAINED era's ledger has not been
 * loaded yet, so no answer is possible. Only the current era can always answer.
 */
export type FrameworkInstanceCheck =
  | 'own'
  | 'foreign-instance'
  | 'not-a-transaction'
  | 'ledger8-not-loaded'
  | 'ledger9-not-loaded';

type Assert<T extends true> = T;
type _EveryEraHasTransactionTypes = Assert<
  [Exclude<LedgerEra, keyof LedgerTransactionTypes>] extends [never] ? true : false
>;
type _NoTransactionTypesOutsideTheEraSet = Assert<
  [Exclude<keyof LedgerTransactionTypes, LedgerEra>] extends [never] ? true : false
>;

type StageDecoders<E extends LedgerEra> = {
  readonly [S in TransactionStage]: (bytes: Uint8Array) => LedgerTransactionTypes[E][S];
};

const ledger9DecodersOf = ({ Transaction }: Ledger9Protocol): StageDecoders<'v9'> => ({
  Unproven: (bytes) =>
    Transaction.deserialize<SignatureEnabled, PreProof, PreBinding>('signature', 'pre-proof', 'pre-binding', bytes),
  Unbound: (bytes) => Transaction.deserialize<SignatureEnabled, Proof, PreBinding>('signature', 'proof', 'pre-binding', bytes),
  Finalized: (bytes) => Transaction.deserialize<SignatureEnabled, Proof, Binding>('signature', 'proof', 'binding', bytes)
});

const ledger10Decoders: StageDecoders<'v10'> = Object.freeze({
  Unproven: (bytes) =>
    Ledger10Transaction.deserialize<SignatureEnabled10, PreProof10, PreBinding10>(
      'signature',
      'pre-proof',
      'pre-binding',
      bytes
    ),
  Unbound: (bytes) =>
    Ledger10Transaction.deserialize<SignatureEnabled10, Proof10, PreBinding10>('signature', 'proof', 'pre-binding', bytes),
  Finalized: (bytes) =>
    Ledger10Transaction.deserialize<SignatureEnabled10, Proof10, Binding10>('signature', 'proof', 'binding', bytes)
});

const ledger8DecodersOf = ({ Transaction }: Ledger8Protocol): StageDecoders<'v8'> => ({
  Unproven: (bytes) =>
    Transaction.deserialize<Ledger8.SignatureEnabled, Ledger8.PreProof, Ledger8.PreBinding>(
      'signature',
      'pre-proof',
      'pre-binding',
      bytes
    ),
  Unbound: (bytes) =>
    Transaction.deserialize<Ledger8.SignatureEnabled, Ledger8.Proof, Ledger8.PreBinding>(
      'signature',
      'proof',
      'pre-binding',
      bytes
    ),
  Finalized: (bytes) =>
    Transaction.deserialize<Ledger8.SignatureEnabled, Ledger8.Proof, Ledger8.Binding>(
      'signature',
      'proof',
      'binding',
      bytes
    )
});

const decodersOf: { readonly [E in LedgerEra]: () => Promise<StageDecoders<E>> } = Object.freeze({
  v8: async () => ledger8DecodersOf(await loadLedger8Protocol()),
  v9: async () => ledger9DecodersOf(await loadLedger9Protocol()),
  v10: () => Promise.resolve(ledger10Decoders)
});

const TRANSACTION_TAG_PREFIX_BYTES = Uint8Array.from(TRANSACTION_TAG_PREFIX, (character) => character.charCodeAt(0));

const assertSerializedTransaction = (bytes: unknown): void => {
  if (!(bytes instanceof Uint8Array)) {
    throw PayloadNotATransactionError.notBytes(bytes);
  }
  const matchesPrefix =
    bytes.byteLength >= TRANSACTION_TAG_PREFIX_BYTES.length &&
    TRANSACTION_TAG_PREFIX_BYTES.every((byte, index) => bytes[index] === byte);
  if (!matchesPrefix) {
    throw PayloadNotATransactionError.wrongTag(bytes.byteLength);
  }
};

const isTransactionShaped = (value: unknown): value is { serialize(): Uint8Array } =>
  typeof value === 'object' && value !== null && typeof Reflect.get(value, 'serialize') === 'function';

const assertKnownEra = (era: string): void => {
  if (!LEDGER_ERAS.some((version) => version === era)) {
    throw new UnknownLedgerEraError(era);
  }
};

/**
 * Reads serialized bytes as a transaction of the given era at the given stage.
 * A v8 transaction is an object of the ledger copy {@link loadLedger8Protocol} loaded.
 *
 * @param era The ledger era that wrote the bytes.
 * @param stage The stage the bytes were serialized at.
 * @param bytes The serialized transaction.
 * @returns The live transaction object.
 * @throws PayloadNotATransactionError If `bytes` is not a serialized
 *   transaction of `era` at `stage`; a runtime refusal is on `cause`.
 * @throws UnknownLedgerEraError If `era` is not a ledger era.
 * @throws InvalidArgumentError If `stage` is not a transaction stage.
 * @throws Ledger8RuntimeMissingError If the v8 runtime cannot be loaded.
 */
export const deserializeTransactionAtStage = async <E extends LedgerEra, S extends TransactionStage>(
  era: E,
  stage: S,
  bytes: Uint8Array
): Promise<LedgerTransactionTypes[E][S]> => {
  assertKnownEra(era);
  if (!TRANSACTION_STAGES.some((known) => known === stage)) {
    throw new InvalidArgumentError(`Unknown transaction stage; expected one of ${TRANSACTION_STAGES.join(', ')}.`);
  }
  assertSerializedTransaction(bytes);
  const decoders = await decodersOf[era]();
  try {
    return decoders[stage](bytes);
  } catch (error: unknown) {
    throw PayloadNotATransactionError.undecodable(era, stage, bytes.byteLength, error);
  }
};

/**
 * Checks, synchronously, whether `value` is a transaction of the ledger copy
 * this framework loaded for `era`.
 *
 * A v8 value cannot be judged before {@link loadLedger8Protocol} has resolved,
 * because the framework's v8 class does not exist yet; the answer is then
 * `'ledger8-not-loaded'`.
 *
 * @param era The era the value claims to belong to.
 * @param value The value to check.
 * @returns See {@link FrameworkInstanceCheck}.
 * @throws UnknownLedgerEraError If `era` is not a ledger era.
 */
export const isFrameworkLedgerTransaction = (era: LedgerEra, value: unknown): FrameworkInstanceCheck => {
  assertKnownEra(era);
  if (!isTransactionShaped(value)) {
    return 'not-a-transaction';
  }
  switch (era) {
    case 'v10':
      return value instanceof Ledger10Transaction ? 'own' : 'foreign-instance';
    case 'v9': {
      const v9 = loadedLedger9Protocol();
      if (v9 === undefined) {
        return 'ledger9-not-loaded';
      }
      return value instanceof v9.Transaction ? 'own' : 'foreign-instance';
    }
    case 'v8': {
      const v8 = loadedLedger8Protocol();
      if (v8 === undefined) {
        return 'ledger8-not-loaded';
      }
      return value instanceof v8.Transaction ? 'own' : 'foreign-instance';
    }
  }
};

// Keyed by the proof and binding markers `TAG_MARKERS` captures, with any `[vN]`
// suffix stripped. Ledger 10 renamed the proof markers to `proof-preimage-marker`
// and `proof-marker` (upstream #877), which is a different stem, not a new
// suffix -- so its three stages need their own rows here.
const STAGE_OF_MARKERS: Readonly<Record<string, TransactionStage>> = Object.freeze({
  'proof-preimage,embedded-fr': 'Unproven',
  'proof,embedded-fr': 'Unbound',
  'proof,pedersen-schnorr': 'Finalized',
  'proof-preimage-marker,embedded-fr': 'Unproven',
  'proof-marker,embedded-fr': 'Unbound',
  'proof-marker,pedersen-schnorr': 'Finalized'
});

const TAG_MARKERS = /^midnight:transaction\[v\d+\]\([^,()]+,([a-z-]+)(?:\[v\d+\])?,([a-z-]+)(?:\[v\d+\])?\):/;

const TAG_READ_LENGTH = 128;

/**
 * Reads the stage a transaction object is at from the proof and binding
 * markers in its serialized tag.
 *
 * @param tx The transaction object, of either era.
 * @returns The stage, or `undefined` when the markers name no
 *   {@link TransactionStage} (for example a bound transaction with no proofs).
 */
export const transactionStageOf = (tx: { serialize(): Uint8Array }): TransactionStage | undefined => {
  const head = String.fromCharCode(...tx.serialize().subarray(0, TAG_READ_LENGTH));
  const markers = TAG_MARKERS.exec(head);
  return markers === null ? undefined : STAGE_OF_MARKERS[`${markers[1]},${markers[2]}`];
};
