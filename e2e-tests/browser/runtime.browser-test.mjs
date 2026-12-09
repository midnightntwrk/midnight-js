/*
 * This file is part of midnight-js.
 * Copyright (C) 2025-2026 Midnight Foundation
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

import { levelPrivateStateProvider } from '@midnightntwrk/midnight-js-level-private-state-provider';
import {
  sampleSigningKey,
  signatureVerifyingKey,
  signData,
  verifySignature
} from '@midnightntwrk/midnight-js-protocol/v9';
import { fromHex, parseCoinPublicKeyToHex, toHex } from '@midnightntwrk/midnight-js-utils';
import entries from 'virtual:browser-entries';
import { describe, expect, test } from 'vitest';

import { inflate } from '../../packages/indexer-public-data-provider/src/inflate';

describe('browser runtime', () => {
  test.each(Object.keys(entries))('%s loads', async (specifier) => {
    const module = await entries[specifier]();

    expect(Object.keys(module).length).toBeGreaterThan(0);
  });

  test('the ledger WASM signs and verifies', () => {
    const signingKey = sampleSigningKey();
    const data = new TextEncoder().encode('midnight');

    const signature = signData(signingKey, data);

    expect(verifySignature(signatureVerifyingKey(signingKey), data, signature)).toBe(true);
  });

  test('hex helpers round-trip through the buffer package', () => {
    const bytes = new Uint8Array([0, 1, 254, 255]);

    const hex = toHex(bytes);

    expect(hex).toBe('0001feff');
    expect(new Uint8Array(fromHex(hex))).toEqual(bytes);
  });

  // @midnightntwrk/wallet-sdk-address-format 4.0.1 and its @subsquid dependencies read the
  // Node `Buffer` global (midnightntwrk/midnight-wallet#1000). Once fixed this turns red; then assert:
  // expect(decode()).toBe('dca6896e7fe2f00a3d63be2168df8862cae24a770471e08c646d260db162675f');
  test('a Bech32m coin public key does not decode without a Buffer global', () => {
    const bech32 = 'mn_shield-cpk_undeployed1mjngjmnlutcq50trhcsk3hugvt9wyjnhq3c7prryd5nqmvtzva0sn7kq7h';

    const decode = () => parseCoinPublicKeyToHex(bech32, 'undeployed');

    expect(decode).toThrow(/Buffer/);
  });

  test('private state survives a round trip through the default browser store', async () => {
    const provider = levelPrivateStateProvider({
      privateStateStoreName: `browser-e2e-${crypto.randomUUID()}`,
      privateStoragePasswordProvider: () => 'Browser-E2E-Passw0rd!',
      accountId: 'a'.repeat(64)
    });
    const states = provider.forContract('b'.repeat(64));

    await states.set('counter', { value: 42n });

    expect(await states.get('counter')).toEqual({ value: 42n });
  });

  test('a deflated subscription frame inflates', async () => {
    const payload = JSON.stringify({ type: 'next', id: '1', payload: { data: { foo: 'bar' } } });
    const compressed = await new Response(
      new Blob([payload]).stream().pipeThrough(new CompressionStream('deflate'))
    ).arrayBuffer();

    const inflated = await inflate(compressed);

    expect(inflated).toBe(payload);
  });
});
