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

import {
  type CoinPublicKey,
  DustSecretKey,
  type EncPublicKey,
  ZswapSecretKeys
} from '@midnightntwrk/midnight-js-protocol/v9';
import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import {
  createMidnightProviderFromHandlers,
  createWalletProviderFromHandlers,
  type FinalizedTx,
  type LedgerTransaction,
  type MidnightProvider,
  type UnboundTx,
  type WalletProvider
} from '@midnightntwrk/midnight-js-types';
import { ttlOneHour } from '@midnightntwrk/midnight-js-utils';
import { type UnshieldedKeystore, type WalletFacade, type WalletSeeds } from '@midnightntwrk/wallet-sdk';
import type { Logger } from 'pino';

import { type EnvironmentConfiguration } from '../index';
import { MINUTE } from '../utils';
import { FluentWalletBuilder } from './fluent-wallet-builder';
import { adoptInWallet, finalizedFromWallet, waitForWalletEra } from './wallet-transaction';
import { getInitialShieldedState, waitForFunds } from './wallet-utils';

const WALLET_ERA_TIMEOUT = 8 * MINUTE;

/**
 * Provider class that implements wallet functionality for the Midnight network.
 * Handles transaction balancing, submission, and wallet state management.
 */
export class MidnightWalletProvider implements MidnightProvider, WalletProvider {
  /** Every era, on both providers this class implements. */
  readonly supportedEras: readonly LedgerEra[];

  private readonly balancer: WalletProvider;
  private readonly submitter: MidnightProvider;

  logger: Logger;
  readonly env: EnvironmentConfiguration;
  readonly wallet: WalletFacade;
  readonly unshieldedKeystore: UnshieldedKeystore;
  readonly zswapSecretKeys: ZswapSecretKeys;
  readonly dustSecretKey: DustSecretKey;
  readonly seeds: WalletSeeds;

  private constructor(
    logger: Logger,
    environmentConfiguration: EnvironmentConfiguration,
    wallet: WalletFacade,
    seeds: WalletSeeds,
    unshieldedKeystore: UnshieldedKeystore
  ) {
    this.logger = logger;
    this.env = environmentConfiguration;
    this.wallet = wallet;
    this.seeds = seeds;
    this.zswapSecretKeys = ZswapSecretKeys.fromSeed(seeds.shielded);
    this.dustSecretKey = DustSecretKey.fromSeed(seeds.dust);
    this.unshieldedKeystore = unshieldedKeystore;
    this.balancer = createWalletProviderFromHandlers({
      v8: (tx, ttl) => this.balance('v8', tx, ttl),
      v9: (tx, ttl) => this.balance('v9', tx, ttl),
      v10: (tx, ttl) => this.balance('v10', tx, ttl),
      getCoinPublicKey: () => this.getCoinPublicKey(),
      getEncryptionPublicKey: () => this.getEncryptionPublicKey()
    });
    this.submitter = createMidnightProviderFromHandlers({
      v8: (tx) => this.submit('v8', tx),
      v9: (tx) => this.submit('v9', tx),
      v10: (tx) => this.submit('v10', tx)
    });
    this.supportedEras = this.balancer.supportedEras;
  }

  getCoinPublicKey(): CoinPublicKey {
    return this.zswapSecretKeys.coinPublicKey;
  }

  getEncryptionPublicKey(): EncPublicKey {
    return this.zswapSecretKeys.encryptionPublicKey;
  }

  balanceTx(tx: UnboundTx, ttl?: Date): Promise<FinalizedTx> {
    return this.balancer.balanceTx(tx, ttl);
  }

  submitTx(tx: FinalizedTx): Promise<string> {
    return this.submitter.submitTx(tx);
  }

  private async balance<E extends LedgerEra>(
    era: E,
    tx: LedgerTransaction<'Unbound', E>,
    ttl: Date = ttlOneHour()
  ): Promise<Uint8Array> {
    const finalizedTransactionRecipe = await this.wallet.balanceUnboundTransaction(
      await adoptInWallet(this.wallet, era, 'Unbound', tx),
      { ttl }
    );
    const signed = await this.wallet.signRecipe(finalizedTransactionRecipe, (payload) =>
      this.unshieldedKeystore.signDataAsync(payload)
    );
    return finalizedFromWallet(this.wallet, await this.wallet.finalizeRecipe(signed));
  }

  private async submit<E extends LedgerEra>(era: E, tx: LedgerTransaction<'Finalized', E>): Promise<string> {
    return this.wallet.submitTransaction(await adoptInWallet(this.wallet, era, 'Finalized', tx));
  }

  async start(waitForFundsInWallet = true): Promise<void> {
    this.logger.info('Starting wallet...');
    await this.wallet.start(this.seeds);
    if (waitForFundsInWallet) {
      const balance = await waitForFunds(this.wallet, this.env, true, this.unshieldedKeystore);
      this.logger.info(`Your wallet NIGHT balance is: ${balance}`);
    }
  }

  async stop(): Promise<void> {
    return this.wallet.stop();
  }

  /**
   * Waits until every part of the wallet acts on the ledger `era`. Call it after a fork, before
   * balancing.
   *
   * @param era The ledger era the chain has moved to.
   * @param timeoutMs How long to wait, in milliseconds. Defaults to 8 minutes.
   * @throws {Error} If the wallet has not reached `era` in time; the message says where it stopped.
   * @see docs/adr/0035-wait-for-a-testkit-wallet-to-cross-a-fork.md
   */
  async waitForEra(era: LedgerEra, timeoutMs: number = WALLET_ERA_TIMEOUT): Promise<void> {
    this.logger.info(`Waiting for the wallet to reach the ${era} ledger...`);
    await waitForWalletEra(this.wallet, era, timeoutMs);
  }

  static async build(
    logger: Logger,
    env: EnvironmentConfiguration,
    seed?: string | undefined
  ): Promise<MidnightWalletProvider> {
    const builder = FluentWalletBuilder.forEnvironment(env);
    const { wallet, seeds, keystore } = seed
      ? await builder.withSeed(seed).buildWithoutStarting()
      : await builder.withRandomSeed().buildWithoutStarting();

    const initialState = await getInitialShieldedState(wallet.shielded);
    logger.info(`Your wallet address is: ${initialState.address.coinPublicKeyString()}`);

    return new MidnightWalletProvider(logger, env, wallet, seeds, keystore);
  }

  static async withWallet(
    logger: Logger,
    env: EnvironmentConfiguration,
    wallet: WalletFacade,
    seeds: WalletSeeds,
    unshieldedKeystore: UnshieldedKeystore
  ): Promise<MidnightWalletProvider> {
    return new MidnightWalletProvider(logger, env, wallet, seeds, unshieldedKeystore);
  }
}
