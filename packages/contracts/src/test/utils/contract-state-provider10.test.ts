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

import { sampleContractAddress, ZswapChainState } from '@midnightntwrk/midnight-js-protocol/v10';
import { ContractState } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import type { PublicDataProvider, PublicStatesRead } from '@midnightntwrk/midnight-js-types';
import type * as MidnightJsUtils from '@midnightntwrk/midnight-js-utils';
import { describe, expect, it, vi } from 'vitest';

import { EraMismatchError } from '../../errors';
import { makeCalleeStateResolver } from '../../internal/utils/contract-state-provider10';
import { createMockProviders, publicStatesReadStub } from '../test-mocks';

/**
 * The ledger 10 callee-state resolver — the twin of `./contract-state-provider.test.ts`, which
 * covers the ledger 9 one.
 *
 * It had no direct test, so the properties that make a cross-contract call tree coherent — one
 * block for the whole tree, the Zswap half retained, memoization per address — rested on the v9
 * suite covering a different module.
 */
const BLOCK_HASH = 'ab'.repeat(32);
const OTHER_BLOCK_HASH = 'cd'.repeat(32);
const ADDRESS = sampleContractAddress();
const OTHER_ADDRESS = sampleContractAddress();
const STATE = new ContractState();
const ZSWAP_STATE = new ZswapChainState();
const OTHER_STATE = new ContractState();
const OTHER_ZSWAP_STATE = new ZswapChainState();

const providerWith = (
  queryZSwapAndContractState: PublicDataProvider['queryZSwapAndContractState']
): PublicDataProvider => ({ ...createMockProviders().publicDataProvider, queryZSwapAndContractState });

const decode = vi.hoisted(() => ({
  deserializeLedger10CompactContractState: vi.fn(),
  deserializeLedger10ZswapChainState: vi.fn(),
  deserializeLedger10Parameters: vi.fn()
}));

vi.mock('@midnightntwrk/midnight-js-utils', async (importOriginal) => ({
  ...(await importOriginal<typeof MidnightJsUtils>()),
  ...decode
}));

/** A served record that decodes to these states. Decodes are queued in the order reads are made. */
const ledger10States = (zswapChainState: ZswapChainState, contractState: ContractState): PublicStatesRead => {
  decode.deserializeLedger10CompactContractState.mockReturnValueOnce(contractState);
  decode.deserializeLedger10ZswapChainState.mockReturnValueOnce(zswapChainState);
  return publicStatesReadStub('v10');
};

describe('makeCalleeStateResolver, ledger 10', () => {
  it('exposes the pinned block hash and an initially empty resolved-states map', () => {
    const resolver = makeCalleeStateResolver(providerWith(vi.fn()), BLOCK_HASH);

    expect(resolver.blockHash).toBe(BLOCK_HASH);
    expect(resolver.resolvedStates.size).toBe(0);
  });

  it('resolves a callee state at the resolver block hash, ignoring the runtime-supplied block', async () => {
    const query = vi.fn().mockResolvedValue(ledger10States(ZSWAP_STATE, STATE));
    const resolver = makeCalleeStateResolver(providerWith(query), BLOCK_HASH);

    // The runtime passes its own block hash; the resolver must query at the block the whole call
    // tree is pinned to, not that argument — otherwise the tree spans two blocks.
    const state = await resolver.stateProvider.getContractState(OTHER_BLOCK_HASH, ADDRESS);

    expect(state).toBe(STATE);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(ADDRESS, { type: 'blockHash', blockHash: BLOCK_HASH });
  });

  it('keeps the Zswap half of the read, which the runtime never asks for', async () => {
    // `getContractState` returns only the contract state, so the Zswap chain state would be dropped
    // if the resolver did not retain it — and it is the half a callee needs to spend a settled coin
    // of its own.
    const query = vi.fn().mockResolvedValue(ledger10States(ZSWAP_STATE, STATE));
    const resolver = makeCalleeStateResolver(providerWith(query), BLOCK_HASH);

    await resolver.stateProvider.getContractState(BLOCK_HASH, ADDRESS);

    expect(resolver.resolvedStates.get(String(ADDRESS))).toEqual({
      contractState: STATE,
      zswapChainState: ZSWAP_STATE
    });
  });

  it('memoizes a resolved state and serves subsequent reads from the cache', async () => {
    const query = vi.fn().mockResolvedValue(ledger10States(ZSWAP_STATE, STATE));
    const resolver = makeCalleeStateResolver(providerWith(query), BLOCK_HASH);

    const first = await resolver.stateProvider.getContractState(BLOCK_HASH, ADDRESS);
    const second = await resolver.stateProvider.getContractState(BLOCK_HASH, ADDRESS);

    expect(first).toBe(STATE);
    expect(second).toBe(STATE);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('memoizes per address', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce(ledger10States(ZSWAP_STATE, STATE))
      .mockResolvedValueOnce(ledger10States(OTHER_ZSWAP_STATE, OTHER_STATE));
    const resolver = makeCalleeStateResolver(providerWith(query), BLOCK_HASH);

    await resolver.stateProvider.getContractState(BLOCK_HASH, ADDRESS);
    await resolver.stateProvider.getContractState(BLOCK_HASH, OTHER_ADDRESS);

    expect(query).toHaveBeenCalledTimes(2);
    expect(resolver.resolvedStates.size).toBe(2);
    expect(resolver.resolvedStates.get(String(ADDRESS))?.zswapChainState).toBe(ZSWAP_STATE);
    expect(resolver.resolvedStates.get(String(OTHER_ADDRESS))?.zswapChainState).toBe(OTHER_ZSWAP_STATE);
  });

  // The era gate the v9 twin has, in the direction that matters here: a ledger 10 call cannot run
  // against a callee the ledger 9 ledger wrote.
  it('refuses a callee whose state was written by the v9 ledger', async () => {
    const query = vi.fn().mockResolvedValue(publicStatesReadStub('v9'));
    const resolver = makeCalleeStateResolver(providerWith(query), BLOCK_HASH);

    const rejection = resolver.stateProvider.getContractState(BLOCK_HASH, ADDRESS);

    await expect(rejection).rejects.toBeInstanceOf(EraMismatchError);
    await expect(rejection).rejects.toMatchObject({
      reason: 'older-contract-state-unsupported',
      code: 'MIDNIGHT_JS_C_ERA_MISMATCH',
      message: expect.stringContaining(String(ADDRESS))
    });
    expect(resolver.resolvedStates.has(String(ADDRESS))).toBe(false);
  });

  it('maps a null provider result to undefined and does not memoize it', async () => {
    const query = vi.fn().mockResolvedValue(null);
    const resolver = makeCalleeStateResolver(providerWith(query), BLOCK_HASH);

    const result = await resolver.stateProvider.getContractState(BLOCK_HASH, ADDRESS);

    expect(result).toBeUndefined();
    expect(resolver.resolvedStates.has(String(ADDRESS))).toBe(false);
  });
});
