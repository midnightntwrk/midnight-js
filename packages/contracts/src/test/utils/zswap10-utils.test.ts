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
  createShieldedCoinInfo,
  nativeToken,
  sampleCoinPublicKey,
  sampleContractAddress,
  sampleEncryptionPublicKey
} from '@midnightntwrk/midnight-js-protocol/v10';
import { describe, expect, it } from 'vitest';

import { zswapStateToSegmentedOffer } from '../../internal/utils/zswap10-utils';

/**
 * The ledger 10 shielded-offer builder, driven with the inputs a PRE-FORK execution produces.
 *
 * This builder is reached from two directions: a ledger 10 execution, whose `ZswapLocalState`
 * records no tree position, and the keep-state pipeline, which composes a ledger 8 execution onto a
 * ledger 10 head — and there every input is a `QualifiedShieldedCoinInfo` carrying `mt_index`.
 * `tsc` cannot see the difference, because the keep-state pipeline types the state as ledger 9's,
 * so it has to be pinned here.
 */
// Built through the ledger's own constructor, not by hand: it hex-encodes `type` and `nonce`, and
// the WASM refuses a byte array where it expects a string.
const coin = (value: bigint) => createShieldedCoinInfo(nativeToken().raw, value);

const CONTRACT_ADDRESS = sampleContractAddress();
const ENCRYPTION_PUBLIC_KEY = sampleEncryptionPublicKey();

// A coin created and spent inside one call. The only kind that reaches this builder from the
// keep-state path: `spendsHeldCoin` refuses a call that spends a coin already settled on chain.
const transientState = (treePosition?: bigint) => {
  const transient = coin(100n);

  return {
    coinPublicKey: sampleCoinPublicKey(),
    currentIndex: 0n,
    inputs: [treePosition === undefined ? transient : { ...transient, mt_index: treePosition }],
    outputs: [
      { recipient: { is_left: false, left: sampleCoinPublicKey(), right: CONTRACT_ADDRESS }, coinInfo: transient }
    ]
  };
};

describe('the ledger 10 shielded-offer builder, given a pre-fork execution', () => {
  it('accepts an input carrying the tree position a ledger 8 or 9 execution records', () => {
    // The regression: `serializeCoinInfo`'s `checkKeys` refuses any key but value/type/nonce, so an
    // unstripped `mt_index` made a keep-state call that spends a transient impossible to compose on
    // a ledger 10 head — raising `Key 'mt_index' should not be present in output data`.
    const build = () =>
      zswapStateToSegmentedOffer(
        transientState(0n) as never,
        ENCRYPTION_PUBLIC_KEY,
        undefined,
        [undefined, undefined]
      );

    expect(build).not.toThrow();
  });

  it('builds the same offer whether or not the input carries one', () => {
    // The position is DROPPED, not read: a transient has no place on the tree yet, and ledger 10
    // resolves the position it needs from the chain state. So the two executions must agree —
    // otherwise the pre-fork path is composing something subtly different from the native one.
    const withPosition = zswapStateToSegmentedOffer(
      transientState(7n) as never,
      ENCRYPTION_PUBLIC_KEY,
      undefined,
      [undefined, undefined]
    );
    const withoutPosition = zswapStateToSegmentedOffer(
      transientState(undefined) as never,
      ENCRYPTION_PUBLIC_KEY,
      undefined,
      [undefined, undefined]
    );

    // Compared by SHAPE, not by bytes: each call samples its own coin nonce, so the serializations
    // differ by construction. What must match is which segments were built at all.
    expect(withPosition.guaranteed === undefined).toBe(withoutPosition.guaranteed === undefined);
    expect(withPosition.fallible === undefined).toBe(withoutPosition.fallible === undefined);
  });
});
