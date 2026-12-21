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

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import * as v9 from '@midnightntwrk/midnight-js-protocol/v9';
import { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { createConstructorContext } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import * as v10 from '@midnightntwrk/midnight-js-protocol/v10';
import { SerializedContractState, SerializedLedgerParameters, SerializedZswapChainState } from '@midnightntwrk/midnight-js-types';
import { assert, describe, expect, it, vi } from 'vitest';

import type { Ledger9CallOptionsWithProviderDataDependencies } from '../call';
import { TransactionContextImpl } from '../internal/transaction';
import { submitCallTx } from '../submit-call-tx';
import { createLedger9UnprovenCallTxFromInitialStates, createUnprovenCallTxFromInitialStates } from '../unproven-call-tx';
import * as ShieldedMap from './resources/compiled/shielded-map/contract/index.js';
import { createMockProviders } from './test-mocks';

const BLOCK_HASH = 'ab'.repeat(32);
const witnesses: ShieldedMap.Witnesses<undefined> = { dummy: (ctx) => [ctx.privateState, []] };
const compiledContract = CompiledContract.make<ShieldedMap.Contract<undefined>>('shielded-map', ShieldedMap.Contract).pipe(
  CompiledContract.withWitnesses(witnesses),
  CompiledContract.withCompiledFileAssets(fileURLToPath(new URL('./resources/compiled/shielded-map', import.meta.url)))
);
const coin = (nonce: number) => ({ nonce: new Uint8Array(32).fill(nonce), color: new Uint8Array(32).fill(3), value: 100n });

const firstDeposit = async (era: 'v9' | 'v10') => {
  const providers = createMockProviders<'deposit'>();
  const coinPublicKey = providers.walletProvider.getCoinPublicKey();
  const contractAddress = v9.sampleContractAddress();
  const contract = new ShieldedMap.Contract<undefined>(witnesses);
  const initial = await contract.initialState(createConstructorContext(undefined, coinPublicKey));

  // Serve the same deployed counter in the block's ledger format on either side of the fork.
  const ledger = era === 'v9' ? v9 : v10;
  const state = new ledger.ContractState();
  state.data = new ledger.ChargedState(ledger.StateValue.decode(initial.currentContractState.data.state.encode()));
  const operation = new ledger.ContractOperation();
  operation.verifierKey = new Uint8Array(
    readFileSync(new URL('./resources/compiled/shielded-map/keys/deposit.verifier', import.meta.url))
  );
  state.setOperation('deposit', operation);
  const protocolVersion = era === 'v9' ? 2_000_000 : 3_000_000;
  vi.mocked(providers.publicDataProvider.queryBlock).mockResolvedValue({ hash: BLOCK_HASH, height: 1, protocolVersion });
  vi.mocked(providers.publicDataProvider.queryZSwapAndContractState).mockResolvedValue({
    protocolVersion,
    contractState: SerializedContractState.fromBytes(era, state.serialize()),
    ledgerParameters: SerializedLedgerParameters.fromBytes(era, ledger.LedgerParameters.initialParameters().serialize()),
    zswapChainState: SerializedZswapChainState.fromBytes(era, new ledger.ZswapChainState().serialize())
  });

  const ctx = new TransactionContextImpl<ShieldedMap.Contract<undefined>, 'deposit'>(providers);
  const call = { contractAddress, compiledContract, circuitId: 'deposit' } as const;
  const first = await submitCallTx(providers, { ...call, args: [coin(1)] }, ctx);
  expect(ShieldedMap.ledger(first.public.nextContractState).counter).toBe(1n);
  const snapshot = ctx.getCurrentStates();
  assert.isDefined(snapshot);
  const options: Ledger9CallOptionsWithProviderDataDependencies<ShieldedMap.Contract<undefined>, 'deposit'> = {
    ...call,
    args: [coin(2)],
    coinPublicKey,
    config: providers.config,
    initialContractState: snapshot.contractState,
    initialZswapChainState: snapshot.zswapChainState,
    ledgerParameters: snapshot.ledgerParameters
  };
  return { providers, options, ctx };
};

describe('building from getCurrentStates()', () => {
  it.each(['v9', 'v10'] as const)('continues a ledger 9 scope on the original %s block', async (era) => {
    const { providers, options } = await firstDeposit(era);
    const second = await createLedger9UnprovenCallTxFromInitialStates(
      providers.zkConfigProvider,
      options,
      providers.walletProvider.getEncryptionPublicKey()
    );

    expect(ShieldedMap.ledger(second.public.nextContractState).counter).toBe(2n);
    expect(second.private.unprovenTx.era).toBe(era);
    expect(second.calls[0]!.public.partitionInputs.block.parentBlockHash).toBe(BLOCK_HASH);
    expect(providers.publicDataProvider.queryZSwapAndContractState).toHaveBeenCalledTimes(1);
    expect(providers.publicDataProvider.queryBlock).toHaveBeenCalledTimes(1);
  });

  it('routes a snapshot with a matching cross-contract block without advancing the scope', async () => {
    const { providers, options, ctx } = await firstDeposit('v10');
    const second = await createUnprovenCallTxFromInitialStates(
      providers.zkConfigProvider,
      options,
      providers.walletProvider.getEncryptionPublicKey(),
      { publicDataProvider: providers.publicDataProvider, blockHash: BLOCK_HASH }
    );

    assert(second.era === 'v9');
    expect(ShieldedMap.ledger(second.public.nextContractState).counter).toBe(2n);
    expect(second.private.unprovenTx.era).toBe('v10');
    expect(ctx.getCurrentStates()?.contractState.serialize()).toEqual(options.initialContractState.serialize());
  });

  it('rejects mixed states without the original scope snapshot, even with identical bytes', async () => {
    const { providers, options } = await firstDeposit('v10');
    const { initialContractState, initialZswapChainState, ledgerParameters } = options;
    for (const replacement of [
      { initialContractState: SerializedContractState.fromBytes('v9', initialContractState.serialize()) },
      { initialZswapChainState: SerializedZswapChainState.fromBytes('v10', initialZswapChainState.serialize()) },
      { ledgerParameters: SerializedLedgerParameters.fromBytes('v10', ledgerParameters.serialize()) }
    ]) {
      await expect(createLedger9UnprovenCallTxFromInitialStates(
        providers.zkConfigProvider, { ...options, ...replacement }, providers.walletProvider.getEncryptionPublicKey()
      )).rejects.toBeInstanceOf(InvalidArgumentError);
    }
  });

  it('refuses to reuse the snapshot for a different contract or block', async () => {
    const { providers, options } = await firstDeposit('v9');
    const key = providers.walletProvider.getEncryptionPublicKey();
    await expect(createLedger9UnprovenCallTxFromInitialStates(
      providers.zkConfigProvider, { ...options, contractAddress: v9.sampleContractAddress() }, key
    )).rejects.toBeInstanceOf(InvalidArgumentError);
    await expect(createLedger9UnprovenCallTxFromInitialStates(providers.zkConfigProvider, options, key, {
      publicDataProvider: providers.publicDataProvider,
      blockHash: 'cd'.repeat(32)
    })).rejects.toBeInstanceOf(InvalidArgumentError);
  });
});
