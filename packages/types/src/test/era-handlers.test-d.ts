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

import type { LedgerTransactionTypes } from '@midnightntwrk/midnight-js-protocol/transaction';
import type { CoinPublicKey, EncPublicKey, TransactionId } from '@midnightntwrk/midnight-js-protocol/v9';
import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import { describe, expectTypeOf, it } from 'vitest';

import type { FinalizedTx, LedgerTransaction, TransactionAnswer, UnboundTx, UnprovenTx } from '../ledger-transaction';
import { createMidnightProviderFromHandlers, type MidnightProvider, type MidnightProviderHandlers } from '../midnight-provider';
import {
  createProofProviderFromHandlers,
  type ProofProvider,
  type ProofProviderHandlers,
  type ProveTxConfig
} from '../proof-provider';
import { createWalletProviderFromHandlers, type WalletProvider, type WalletProviderHandlers } from '../wallet-provider';

// Compile-level tests: the property under test is that this file type-checks,
// and for the `@ts-expect-error` cases that it does NOT without the suppression.

declare const ledger8Unbound: LedgerTransactionTypes['v8']['Unbound'];
declare const ledger9Unbound: LedgerTransactionTypes['v9']['Unbound'];

const keyReaders = {
  getCoinPublicKey: (): CoinPublicKey => 'coin-pk',
  getEncryptionPublicKey: (): EncPublicKey => 'enc-pk'
};

describe('provider methods', () => {
  it('carry handles from stage to stage', () => {
    expectTypeOf<ProofProvider['proveTx']>().toEqualTypeOf<
      (tx: UnprovenTx, proveTxConfig?: ProveTxConfig) => Promise<UnboundTx>
    >();
    expectTypeOf<WalletProvider['balanceTx']>().toEqualTypeOf<(tx: UnboundTx, ttl?: Date) => Promise<FinalizedTx>>();
    expectTypeOf<MidnightProvider['submitTx']>().toEqualTypeOf<(tx: FinalizedTx) => Promise<TransactionId>>();
  });

  it('declare their eras against the shared era vocabulary', () => {
    expectTypeOf<ProofProvider['supportedEras']>().toEqualTypeOf<readonly LedgerEra[]>();
    expectTypeOf<WalletProvider['supportedEras']>().toEqualTypeOf<readonly LedgerEra[]>();
    expectTypeOf<MidnightProvider['supportedEras']>().toEqualTypeOf<readonly LedgerEra[]>();
  });
});

describe('per-era handlers', () => {
  it('hand each era handler the handle narrowed to that era', () => {
    expectTypeOf<NonNullable<ProofProviderHandlers['v8']>>().parameter(0).toEqualTypeOf<LedgerTransaction<'Unproven', 'v8'>>();
    expectTypeOf<NonNullable<WalletProviderHandlers['v9']>>().parameter(0).toEqualTypeOf<LedgerTransaction<'Unbound', 'v9'>>();
    expectTypeOf<NonNullable<MidnightProviderHandlers['v9']>>().parameter(0).toEqualTypeOf<LedgerTransaction<'Finalized', 'v9'>>();
    expectTypeOf<NonNullable<ProofProviderHandlers['v10']>>().parameter(0).toEqualTypeOf<LedgerTransaction<'Unproven', 'v10'>>();
    expectTypeOf<NonNullable<WalletProviderHandlers['v10']>>().parameter(0).toEqualTypeOf<LedgerTransaction<'Unbound', 'v10'>>();
    expectTypeOf<NonNullable<MidnightProviderHandlers['v10']>>()
      .parameter(0)
      .toEqualTypeOf<LedgerTransaction<'Finalized', 'v10'>>();
  });

  it('let a handler answer with an object of any ledger copy or with bytes', () => {
    expectTypeOf<NonNullable<ProofProviderHandlers['v9']>>().returns.toEqualTypeOf<Promise<TransactionAnswer>>();
    expectTypeOf<NonNullable<WalletProviderHandlers['v8']>>().returns.toEqualTypeOf<Promise<TransactionAnswer>>();
    createWalletProviderFromHandlers({ v8: undefined, v9: async (tx) => tx.serialize(), v10: undefined, ...keyReaders });
  });

  it('refuses a handler answering with something that is not a transaction', () => {
    createProofProviderFromHandlers({
      // @ts-expect-error a handler answers with a transaction or its bytes
      v8: async () => 'proven',
      v9: async () => ledger9Unbound,
      v10: undefined
    });
  });

  // Each row supplies every key but the named one, so the directive cannot be
  // satisfied by a different missing era.
  it('requires a key for every era', () => {
    // @ts-expect-error the v8 key is missing; an unserved era is written as undefined
    createProofProviderFromHandlers({ v9: async () => ledger9Unbound, v10: undefined });
    // @ts-expect-error the v8 key is missing
    createWalletProviderFromHandlers({ v9: undefined, v10: undefined, ...keyReaders });
    // @ts-expect-error the v9 key is missing
    createMidnightProviderFromHandlers({ v8: async () => 'tx-id', v10: undefined });
    // @ts-expect-error the v10 key is missing
    createMidnightProviderFromHandlers({ v8: async () => 'tx-id', v9: undefined });
  });

  it('accepts an era written as undefined', () => {
    expectTypeOf(
      createProofProviderFromHandlers({ v8: async () => ledger8Unbound, v9: undefined, v10: undefined })
    ).toEqualTypeOf<ProofProvider>();
  });
});
