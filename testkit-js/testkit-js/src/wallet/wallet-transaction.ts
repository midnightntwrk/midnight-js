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
import * as WalletLedger10 from '@midnightntwrk/wallet-sdk/ledger/v10';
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
  v10: () =>
    Promise.resolve({
      Unbound: (bytes: Uint8Array) => WalletLedger10.Transaction.deserialize('signature', 'proof', 'pre-binding', bytes),
      Finalized: (bytes: Uint8Array) => WalletLedger10.Transaction.deserialize('signature', 'proof', 'binding', bytes)
    })
});

const activeProtocolVersion = async (wallet: VersionedWallet): Promise<ProtocolVersion.ProtocolVersion> =>
  (await Rx.firstValueFrom(wallet.state())).activeProtocolVersion;

/**
 * The epoch the chain is in right now, which is the only one a wallet will
 * unwrap into.
 *
 * Derived from the wallet's own `activeProtocolVersion` rather than pinned to a
 * single era, and bounded by every fork in the schedule: a caller that hardcodes
 * an era, or knows only one boundary, is wrong on one side of another.
 */
const activeEpoch = async (wallet: VersionedWallet): Promise<ProtocolVersion.ProtocolVersion.Range> =>
  ProtocolVersion.epochIn(await activeProtocolVersion(wallet), FORK_SCHEDULE);

const eraOfVersion = (version: ProtocolVersion.ProtocolVersion): LedgerEra => {
  if (version >= FORK_SCHEDULE.v10) return 'v10';
  return version >= FORK_SCHEDULE.v9 ? 'v9' : 'v8';
};

type WalletPhase = Rx.ObservedValueOf<ReturnType<WalletFacade['state']>>['protocol'];

const describePhase = (phase: WalletPhase): string =>
  phase._tag === 'Settled'
    ? `settled on the ${eraOfVersion(phase.version)} ledger (protocol version ${phase.version})`
    : `crossing from protocol version ${phase.from} to ${phase.to}, waiting for: ${phase.behind.join(', ')}`;

/** Resolves once every part of the wallet is settled on the ledger `era`; rejects after `timeoutMs`. */
export const waitForWalletEra = async (wallet: VersionedWallet, era: LedgerEra, timeoutMs: number): Promise<void> => {
  let lastSeen = 'it reported no state';
  await Rx.firstValueFrom(
    wallet.state().pipe(
      Rx.map((state) => state.protocol),
      Rx.tap((phase) => {
        lastSeen = `it was last ${describePhase(phase)}`;
      }),
      Rx.filter((phase) => phase._tag === 'Settled' && eraOfVersion(phase.version) === era),
      Rx.timeout({
        first: timeoutMs,
        with: () =>
          Rx.throwError(
            () => new Error(`The wallet did not reach the ${era} ledger within ${timeoutMs}ms; ${lastSeen}.`)
          )
      })
    )
  );
};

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
