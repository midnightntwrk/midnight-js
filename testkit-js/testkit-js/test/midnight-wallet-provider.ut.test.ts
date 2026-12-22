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

import { type Ledger8Protocol, loadLedger8Protocol } from '@midnightntwrk/midnight-js-protocol';
import type { LedgerTransactionTypes } from '@midnightntwrk/midnight-js-protocol/transaction';
import {
  CostModel,
  DustSecretKey,
  type ProvingProvider,
  Transaction,
  type TransactionId,
  ZswapSecretKeys
} from '@midnightntwrk/midnight-js-protocol/v9';
import { CostModel as CostModel10, Transaction as Transaction10 } from '@midnightntwrk/midnight-js-protocol/v10';
import {
  type FinalizedTx,
  InvalidTransactionHandleError,
  LedgerTransaction,
  type UnboundTx
} from '@midnightntwrk/midnight-js-types';
import { assertNever, hasErrorCode, PROVIDER_ERROR_CODES } from '@midnightntwrk/midnight-js-utils';
import {
  type BalancingRecipe,
  ProtocolVersion,
  type UnboundTransactionRecipe,
  type UnshieldedKeystore,
  type WalletFacade,
  WalletTransaction
} from '@midnightntwrk/wallet-sdk';
import * as walletSdkLedger8 from '@midnightntwrk/wallet-sdk/ledger/v8';
import * as walletSdkLedger9 from '@midnightntwrk/wallet-sdk/ledger/v9';
import * as walletSdkLedger10 from '@midnightntwrk/wallet-sdk/ledger/v10';
import { pino } from 'pino';
import * as Rx from 'rxjs';

import type { EnvironmentConfiguration } from '../src/test-environment/environment-configuration';
import { MidnightWalletProvider } from '../src/wallet/midnight-wallet-provider';
import { FORK_SCHEDULE } from '../src/wallet/wallet-configuration-mapper';
import { WalletSeeds } from '../src/wallet/wallet-seed';
import { loadWalletLedger8 } from '../src/wallet/wallet-transaction';

const LEDGER8_VERSION = ProtocolVersion.ProtocolVersion(1_000_000n);
const LEDGER9_VERSION = FORK_SCHEDULE.v9;
const LEDGER10_VERSION = FORK_SCHEDULE.v10;
const NETWORK_ID = 'undeployed';
// The wallet's finalized transaction is built for another network, so its bytes
// can never equal the caller's input.
const WALLET_NETWORK_ID = 'wallet-network';

const inertProvingProvider: ProvingProvider = {
  check: () => Promise.resolve([]),
  prove: () => Promise.resolve(new Uint8Array()),
  lookupKey: () => Promise.resolve(undefined)
};

const ledger9Unbound = (networkId = NETWORK_ID): Promise<LedgerTransactionTypes['v9']['Unbound']> =>
  Transaction.fromParts(networkId).prove(inertProvingProvider, CostModel.initialCostModel());

const ledger8Unbound = async (
  v8: Ledger8Protocol,
  networkId = NETWORK_ID
): Promise<LedgerTransactionTypes['v8']['Unbound']> =>
  v8.Transaction.fromParts(networkId).prove(inertProvingProvider, v8.CostModel.initialCostModel());

const ledger10Unbound = (networkId = NETWORK_ID): Promise<LedgerTransactionTypes['v10']['Unbound']> =>
  Transaction10.fromParts(networkId).prove(inertProvingProvider, CostModel10.initialCostModel());

interface EraFixture {
  readonly era: 'v8' | 'v9' | 'v10';
  readonly activeVersion: ProtocolVersion.ProtocolVersion;
  readonly unbound: () => Promise<UnboundTx>;
  readonly finalized: () => Promise<FinalizedTx>;
  readonly walletFinalizedBytes: () => Promise<Uint8Array>;
  readonly walletTransactionClass: () => Promise<unknown>;
  readonly walletCopy: string;
}

const eras: readonly EraFixture[] = [
  {
    era: 'v10',
    activeVersion: LEDGER10_VERSION,
    unbound: async () => LedgerTransaction.seal('v10', 'Unbound', await ledger10Unbound()),
    finalized: async () => LedgerTransaction.seal('v10', 'Finalized', (await ledger10Unbound()).bind()),
    walletFinalizedBytes: async () => (await ledger10Unbound(WALLET_NETWORK_ID)).bind().serialize(),
    walletTransactionClass: () => Promise.resolve(walletSdkLedger10.Transaction),
    walletCopy: 'a separate object decoded from the bytes (the v10 ledger module is shared today, so not a separate instance)'
  },
  {
    era: 'v9',
    activeVersion: LEDGER9_VERSION,
    unbound: async () => LedgerTransaction.seal('v9', 'Unbound', await ledger9Unbound()),
    finalized: async () => LedgerTransaction.seal('v9', 'Finalized', (await ledger9Unbound()).bind()),
    walletFinalizedBytes: async () => (await ledger9Unbound(WALLET_NETWORK_ID)).bind().serialize(),
    walletTransactionClass: () => Promise.resolve(walletSdkLedger9.Transaction),
    walletCopy: 'a separate object decoded from the bytes (the v9 ledger module is shared today, so not a separate instance)'
  },
  {
    era: 'v8',
    activeVersion: LEDGER8_VERSION,
    unbound: async () => LedgerTransaction.seal('v8', 'Unbound', await ledger8Unbound(await loadLedger8Protocol())),
    finalized: async () =>
      LedgerTransaction.seal('v8', 'Finalized', (await ledger8Unbound(await loadLedger8Protocol())).bind()),
    walletFinalizedBytes: async () =>
      (await ledger8Unbound(await loadLedger8Protocol(), WALLET_NETWORK_ID)).bind().serialize(),
    walletTransactionClass: () => Promise.resolve(walletSdkLedger8.Transaction),
    walletCopy: "an object of the wallet SDK's own v8 ledger instance"
  }
];

const walletAt = (activeProtocolVersion: ProtocolVersion.ProtocolVersion): Pick<WalletFacade, 'state'> =>
  ({ state: () => Rx.of({ activeProtocolVersion }) }) as Pick<WalletFacade, 'state'>;

type Signature = Awaited<ReturnType<UnshieldedKeystore['signDataAsync']>>;

const SIGNATURE = {} as Signature;
const TRANSACTION_ID = 'submitted-tx-id' as TransactionId;
const ONE_HOUR_MS = 60 * 60 * 1000;

interface BalancingWallet {
  readonly wallet: WalletFacade;
  readonly recipe: UnboundTransactionRecipe;
  readonly signedRecipe: BalancingRecipe;
}

const walletFinalizedOf = async (era: EraFixture['era'], bytes: Uint8Array) => {
  switch (era) {
    case 'v8':
      return (await loadWalletLedger8()).Transaction.deserialize('signature', 'proof', 'binding', bytes);
    case 'v9':
      return walletSdkLedger9.Transaction.deserialize('signature', 'proof', 'binding', bytes);
    case 'v10':
      return walletSdkLedger10.Transaction.deserialize('signature', 'proof', 'binding', bytes);
    default:
      return assertNever(era, 'walletFinalizedOf');
  }
};

// Balance, sign and finalize are stubbed; the recipes are opaque markers. The
// finalized stage is a real handle around a transaction of the wallet's own
// ledger copy, because the provider reads its bytes back.
const createBalancingWallet = async (fixture: EraFixture = eras[0]): Promise<BalancingWallet> => {
  const recipe = {} as UnboundTransactionRecipe;
  const signedRecipe = {} as BalancingRecipe;
  const walletFinalized = await walletFinalizedOf(fixture.era, await fixture.walletFinalizedBytes());
  const finalizedHandle = WalletTransaction.adopt('Finalized', walletFinalized, fixture.activeVersion);
  const stub: Partial<WalletFacade> = {
    balanceUnboundTransaction: vi.fn(async () => recipe),
    signRecipe: vi.fn(async () => signedRecipe),
    finalizeRecipe: vi.fn(async () => finalizedHandle),
    submitTransaction: vi.fn(async () => TRANSACTION_ID),
    state: walletAt(fixture.activeVersion).state
  };
  return { wallet: stub as WalletFacade, recipe, signedRecipe };
};

const createKeystoreStub = (): UnshieldedKeystore => {
  const stub: Partial<UnshieldedKeystore> = {
    signDataAsync: vi.fn(async () => SIGNATURE)
  };
  return stub as UnshieldedKeystore;
};

const SEEDS = WalletSeeds.testWallet();

const createProvider = async (
  wallet: WalletFacade,
  unshieldedKeystore: UnshieldedKeystore = {} as UnshieldedKeystore
): Promise<MidnightWalletProvider> =>
  MidnightWalletProvider.withWallet(
    pino({ enabled: false }),
    {} as EnvironmentConfiguration,
    wallet,
    SEEDS,
    unshieldedKeystore
  );

const rejectionOf = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => undefined,
    (error: unknown) => error
  );

describe('MidnightWalletProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('the eras it declares', () => {
    // Set equality, not `toContain`: an era wrongly ADDED here is the failure that matters. It is
    // checked before an operation starts, so a declared era the wallet cannot balance admits the
    // call, lets it be proved at full cost, and only then fails.
    it('declares the three eras the installed wallet SDK ships, and only those', async () => {
      const provider = await createProvider((await createBalancingWallet()).wallet);

      expect([...provider.supportedEras].sort()).toEqual(['v10', 'v8', 'v9']);
    });
  });

  // `ledger-v8` is installed twice, under both npm scopes, and the two copies'
  // classes refuse each other.
  describe('the ledger the v8 transactions are handed to the wallet in', () => {
    it('is the module the wallet SDK publishes, so a revert to another copy fails here', async () => {
      const deserializer = await loadWalletLedger8();

      expect(deserializer.Transaction).toBe(walletSdkLedger8.Transaction);
    });
  });

  describe('a wallet that finalizes in another epoch than the chain is in', () => {
    // Every pair of neighbouring epochs, both ways: a boundary the provider does not know of
    // would let a transaction finalized for one ledger be sealed as another's.
    it.each([
      { finalizedAt: 'v9', chainAt: 'v8', chainVersion: LEDGER8_VERSION },
      { finalizedAt: 'v9', chainAt: 'v10', chainVersion: LEDGER10_VERSION },
      { finalizedAt: 'v10', chainAt: 'v9', chainVersion: LEDGER9_VERSION }
    ] as const)(
      'is refused when finalized for $finalizedAt on a $chainAt chain, and no handle is sealed',
      async ({ finalizedAt, chainVersion }) => {
        // Arrange
        const fixture = eras.find(({ era }) => era === finalizedAt)!;
        const { wallet } = await createBalancingWallet(fixture);
        const inAnotherEpoch = { ...wallet, state: walletAt(chainVersion).state } as WalletFacade;
        const provider = await createProvider(inAnotherEpoch);
        const unbound = await fixture.unbound();
        const fromBytes = vi.spyOn(LedgerTransaction, 'fromBytes');

        // Act
        const rejection = await rejectionOf(provider.balanceTx(unbound));

        // Assert
        expect(String(rejection)).toContain('ProtocolVersionMismatchError');
        expect(fromBytes).not.toHaveBeenCalled();
      }
    );
  });

  describe.each(eras)('balanceTx with a $era handle', (fixture) => {
    it(`hands the wallet ${fixture.walletCopy}, at the active version`, async () => {
      const { wallet } = await createBalancingWallet(fixture);
      const provider = await createProvider(wallet);
      const unbound = await fixture.unbound();
      const adopt = vi.spyOn(WalletTransaction, 'adopt');

      await provider.balanceTx(unbound);

      const [stage, adopted, version] = adopt.mock.calls[0];
      expect(stage).toBe('Unbound');
      expect(adopted).toBeInstanceOf(await fixture.walletTransactionClass());
      expect(adopted.serialize()).toEqual(unbound.serialize());
      expect(version).toBe(fixture.activeVersion);
      expect(vi.mocked(wallet.balanceUnboundTransaction).mock.calls[0][0]).toBe(adopt.mock.results[0].value);
    });

    it('returns a finalized handle of the same era with the bytes the wallet finalized', async () => {
      const { wallet, recipe, signedRecipe } = await createBalancingWallet(fixture);
      const provider = await createProvider(wallet);

      const unbound = await fixture.unbound();

      const balanced = await provider.balanceTx(unbound);

      expect(vi.mocked(wallet.signRecipe).mock.calls[0][0]).toBe(recipe);
      expect(vi.mocked(wallet.finalizeRecipe).mock.calls[0][0]).toBe(signedRecipe);
      expect(balanced.era).toBe(fixture.era);
      expect(balanced.stage).toBe('Finalized');
      expect(balanced.serialize()).toEqual(await fixture.walletFinalizedBytes());
      expect(balanced.serialize()).not.toEqual(unbound.serialize());
    });
  });

  describe('balanceTx', () => {
    it('signs the recipe through the unshielded keystore it was built with', async () => {
      const { wallet } = await createBalancingWallet();
      const keystore = createKeystoreStub();
      const provider = await createProvider(wallet, keystore);
      const payload = new Uint8Array([9, 9, 9]);

      await provider.balanceTx(await eras[0].unbound());

      const signSegment = vi.mocked(wallet.signRecipe).mock.calls[0][1];
      await expect(signSegment(payload)).resolves.toBe(SIGNATURE);
      expect(keystore.signDataAsync).toHaveBeenCalledWith(payload);
    });

    it('forwards the ttl the caller supplied', async () => {
      const { wallet } = await createBalancingWallet();
      const provider = await createProvider(wallet);
      const ttl = new Date(0);

      await provider.balanceTx(await eras[0].unbound(), ttl);

      expect(vi.mocked(wallet.balanceUnboundTransaction).mock.calls[0][1].ttl).toBe(ttl);
    });

    it('defaults the ttl to one hour ahead when the caller supplies none', async () => {
      const { wallet } = await createBalancingWallet();
      const provider = await createProvider(wallet);
      const before = Date.now();

      await provider.balanceTx(await eras[0].unbound());

      const { ttl } = vi.mocked(wallet.balanceUnboundTransaction).mock.calls[0][1];
      expect(ttl.getTime()).toBeGreaterThanOrEqual(before + ONE_HOUR_MS);
      expect(ttl.getTime()).toBeLessThanOrEqual(Date.now() + ONE_HOUR_MS);
    });
  });

  describe.each(eras)('submitTx with a $era handle', (fixture) => {
    it(`hands the wallet ${fixture.walletCopy} and returns its transaction id`, async () => {
      const { wallet } = await createBalancingWallet(fixture);
      const provider = await createProvider(wallet);
      const finalized = await fixture.finalized();
      const adopt = vi.spyOn(WalletTransaction, 'adopt');

      const submitted = await provider.submitTx(finalized);

      const [stage, adopted, version] = adopt.mock.calls[0];
      expect(stage).toBe('Finalized');
      expect(adopted).toBeInstanceOf(await fixture.walletTransactionClass());
      expect(adopted.serialize()).toEqual(finalized.serialize());
      expect(version).toBe(fixture.activeVersion);
      expect(vi.mocked(wallet.submitTransaction).mock.calls[0][0]).toBe(adopt.mock.results[0].value);
      expect(submitted).toBe(TRANSACTION_ID);
    });
  });

  describe('the secret keys it derives', () => {
    it('derives the shielded keys from the shielded seed and the dust key from the dust seed', async () => {
      const provider = await createProvider((await createBalancingWallet()).wallet);

      expect(provider.zswapSecretKeys.coinPublicKey).toBe(ZswapSecretKeys.fromSeed(SEEDS.shielded).coinPublicKey);
      expect(provider.zswapSecretKeys.coinPublicKey).not.toBe(ZswapSecretKeys.fromSeed(SEEDS.dust).coinPublicKey);
      expect(provider.dustSecretKey.publicKey).toBe(DustSecretKey.fromSeed(SEEDS.dust).publicKey);
      expect(provider.dustSecretKey.publicKey).not.toBe(DustSecretKey.fromSeed(SEEDS.shielded).publicKey);
    });
  });

  describe('the key readers', () => {
    it("project the shielded keys derived from the wallet's own seed", async () => {
      const provider = await createProvider((await createBalancingWallet()).wallet);
      const shielded = ZswapSecretKeys.fromSeed(SEEDS.shielded);

      expect(provider.getCoinPublicKey()).toBe(shielded.coinPublicKey);
      expect(provider.getEncryptionPublicKey()).toBe(shielded.encryptionPublicKey);
    });
  });

  // The likely migration failure: a consumer built against the old API passes
  // the version-tagged record or a bare transaction instead of a handle.
  describe('a value that is not a transaction handle', () => {
    it('is refused on balanceTx with the invalid-handle code, and nothing is balanced', async () => {
      const { wallet } = await createBalancingWallet();
      const provider = await createProvider(wallet);
      const frameworkTx = await ledger9Unbound();

      // @ts-expect-error the pre-handle version-tagged record is no longer accepted
      const rejection = await rejectionOf(provider.balanceTx({ version: 'v9', tx: frameworkTx }));

      expect(rejection).toBeInstanceOf(InvalidTransactionHandleError);
      expect(hasErrorCode(rejection, PROVIDER_ERROR_CODES.INVALID_TRANSACTION_HANDLE)).toBe(true);
      expect(rejection).toMatchObject({ method: 'balanceTx', reason: 'not-a-handle' });
      expect(wallet.balanceUnboundTransaction).not.toHaveBeenCalled();
    });

    it('is refused on submitTx with the invalid-handle code, and nothing is submitted', async () => {
      const { wallet } = await createBalancingWallet();
      const provider = await createProvider(wallet);
      const frameworkTx = (await ledger9Unbound()).bind();

      // @ts-expect-error a bare ledger transaction is not a handle
      const rejection = await rejectionOf(provider.submitTx(frameworkTx));

      expect(rejection).toBeInstanceOf(InvalidTransactionHandleError);
      expect(hasErrorCode(rejection, PROVIDER_ERROR_CODES.INVALID_TRANSACTION_HANDLE)).toBe(true);
      expect(rejection).toMatchObject({ method: 'submitTx', reason: 'not-a-handle' });
      expect(wallet.submitTransaction).not.toHaveBeenCalled();
    });

    it('is refused on balanceTx when the handle is at another stage, and nothing is balanced', async () => {
      const { wallet } = await createBalancingWallet();
      const provider = await createProvider(wallet);

      // @ts-expect-error a finalized handle where an unbound one is required
      const rejection = await rejectionOf(provider.balanceTx(await eras[0].finalized()));

      expect(rejection).toBeInstanceOf(InvalidTransactionHandleError);
      expect(rejection).toMatchObject({ method: 'balanceTx', reason: 'wrong-stage' });
      expect(wallet.balanceUnboundTransaction).not.toHaveBeenCalled();
    });
  });

  describe('waiting for the wallet to reach an era', () => {
    const settledAt = (version: ProtocolVersion.ProtocolVersion) => ({
      protocol: { _tag: 'Settled', version } as const
    });
    const crossingToLedger10 = {
      protocol: { _tag: 'Crossing', from: LEDGER9_VERSION, to: LEDGER10_VERSION, behind: ['unshielded'] } as const
    };
    const walletReporting = (...states: readonly object[]): WalletFacade =>
      ({ state: () => Rx.concat(Rx.from(states), Rx.NEVER) }) as unknown as WalletFacade;
    const SHORT_WAIT_MS = 30;

    it('resolves once every part of the wallet has crossed to the era', async () => {
      const provider = await createProvider(
        walletReporting(settledAt(LEDGER9_VERSION), crossingToLedger10, settledAt(LEDGER10_VERSION))
      );

      await expect(provider.waitForEra('v10', SHORT_WAIT_MS)).resolves.toBeUndefined();
    });

    it('keeps waiting while a part of the wallet is behind, and names that part when it gives up', async () => {
      const provider = await createProvider(walletReporting(settledAt(LEDGER9_VERSION), crossingToLedger10));

      const rejection = await rejectionOf(provider.waitForEra('v10', SHORT_WAIT_MS));

      expect(rejection).toBeInstanceOf(Error);
      expect(rejection).toHaveProperty('message', expect.stringMatching(/v10.*crossing.*unshielded/s));
    });

    it('does not take a wallet settled on another era for an arrival', async () => {
      const provider = await createProvider(walletReporting(settledAt(LEDGER9_VERSION)));

      const rejection = await rejectionOf(provider.waitForEra('v10', SHORT_WAIT_MS));

      expect(rejection).toHaveProperty('message', expect.stringMatching(/v10.*settled on the v9 ledger/s));
    });
  });
});
