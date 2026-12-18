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
import { ProtocolVersion, type WalletFacade, WalletTransaction } from '@midnightntwrk/wallet-sdk';
// From the same copy `loadWalletLedger8()` loads at runtime.
import type * as LedgerV8 from '@midnightntwrk/wallet-sdk/ledger/v8';
import * as WalletLedger9 from '@midnightntwrk/wallet-sdk/ledger/v9';
import { Either } from 'effect';
import * as Rx from 'rxjs';

import { FORK_SCHEDULE } from './wallet-configuration-mapper';

let walletLedger8Module: Promise<typeof LedgerV8> | undefined;

/**
 * The wallet SDK's own copy of the v8 ledger, reached through its `./ledger/v8`
 * subpath.
 *
 * Everything this file builds is handed to the SDK, so it must be built with the
 * SDK's copy — `ledger-v8` is installed twice and the two copies' classes refuse
 * each other.
 *
 * Lazy, and a failed load is not memoised: the next call retries rather than
 * serving the first rejection forever.
 *
 * @see docs/architecture/ledger8-coverage.md
 */
export const loadWalletLedger8 = (): Promise<typeof LedgerV8> =>
  (walletLedger8Module ??= import('@midnightntwrk/wallet-sdk/ledger/v8').catch((error: unknown) => {
    walletLedger8Module = undefined;
    throw new Error("the wallet SDK's ledger 8 module ('@midnightntwrk/wallet-sdk/ledger/v8') could not be loaded", {
      cause: error
    });
  }));

type VersionedWallet = Pick<WalletFacade, 'state'>;

/** The stages a transaction is handed to the wallet at. */
type WalletStage = 'Unbound' | 'Finalized';

type Serializable = { readonly serialize: () => Uint8Array };

type WalletDecoders = Readonly<Record<WalletStage, (bytes: Uint8Array) => Serializable>>;

const walletDecoders: Readonly<Record<LedgerEra, () => Promise<WalletDecoders>>> = Object.freeze({
  v8: async () => {
    const { Transaction } = await loadWalletLedger8();
    return {
      Unbound: (bytes: Uint8Array) => Transaction.deserialize('signature', 'proof', 'pre-binding', bytes),
      Finalized: (bytes: Uint8Array) => Transaction.deserialize('signature', 'proof', 'binding', bytes)
    };
  },
  v9: () =>
    Promise.resolve({
      Unbound: (bytes: Uint8Array) => WalletLedger9.Transaction.deserialize('signature', 'proof', 'pre-binding', bytes),
      Finalized: (bytes: Uint8Array) => WalletLedger9.Transaction.deserialize('signature', 'proof', 'binding', bytes)
    }),
  // No `./ledger/v10` subpath exists on `@midnightntwrk/wallet-sdk@2.0.1`, which ships `./ledger/v8`
  // and `./ledger/v9` only. Everything this file builds is handed to the SDK and must be built with
  // the SDK's own ledger copy, so there is nothing to substitute: this refuses by name instead of
  // decoding a v10 transaction with the v9 copy, which would fail inside the wallet with an opaque
  // class-identity error. Replace this slot once the SDK ships a ledger 10 subpath.
  v10: () =>
    Promise.reject(
      new Error(
        "the wallet SDK installed here ('@midnightntwrk/wallet-sdk') has no ledger 10 module: it exports " +
          "'./ledger/v8' and './ledger/v9' only, so a ledger 10 transaction cannot be handed to the wallet. " +
          'Upgrade the wallet SDK to a version that ships a ledger 10 subpath.'
      )
    )
});

const activeProtocolVersion = async (wallet: VersionedWallet): Promise<ProtocolVersion.ProtocolVersion> =>
  (await Rx.firstValueFrom(wallet.state())).activeProtocolVersion;

/**
 * The epoch the chain is in right now, which is the only one a wallet will
 * unwrap into.
 *
 * Derived from the wallet's own `activeProtocolVersion` rather than pinned to a
 * single era: below the fork version that is the ledger 8 epoch, from it the
 * current one, and a caller that hardcodes either is wrong on one side of the
 * boundary.
 */
const activeEpoch = async (wallet: VersionedWallet): Promise<ProtocolVersion.ProtocolVersion.Range> =>
  ProtocolVersion.epochOf(await activeProtocolVersion(wallet), FORK_SCHEDULE.v9);

/**
 * Hands a transaction handle to the wallet SDK.
 *
 * The handle's bytes are decoded with the wallet SDK's own copy of the era's
 * ledger, then adopted at the chain's active protocol version.
 */
export const adoptInWallet = async <E extends LedgerEra, S extends WalletStage>(
  wallet: VersionedWallet,
  era: E,
  stage: S,
  tx: { serialize(): Uint8Array }
): Promise<WalletTransaction<S>> => {
  const decoders = await walletDecoders[era]();
  return WalletTransaction.adopt(stage, decoders[stage](tx.serialize()), await activeProtocolVersion(wallet));
};

/**
 * Reads the bytes of a finalized wallet SDK handle. The wallet provider factory
 * seals them in the era of the request and decodes them once.
 */
export const finalizedFromWallet = async (
  wallet: VersionedWallet,
  handle: WalletTransaction<'Finalized'>
): Promise<Uint8Array> => {
  const unwrapped = WalletTransaction.unwrapWithin<Serializable>(handle, await activeEpoch(wallet));
  if (Either.isLeft(unwrapped)) {
    throw unwrapped.left;
  }
  return unwrapped.right.serialize();
};
