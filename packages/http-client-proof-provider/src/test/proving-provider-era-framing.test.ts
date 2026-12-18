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

/**
 * Which era's proof-server wire format each proving provider actually puts on the socket.
 *
 * `http-client-proving-provider.test.ts` stubs the payload builders to observe plumbing, so it
 * cannot see this; the builders here are the real ones. The preimages are CAPTURED from each
 * runtime rather than synthesised, because every builder validates the header tag and would refuse
 * a hand-built byte string — capturing also makes these the exact bytes a real provider receives.
 *
 * Ledger 10 reframed the preimage (`midnight:proof-preimage[v2]:` against ledger 9's
 * `midnight:proof-preimage:`) and the two eras' builders refuse each other's bytes outright. Both
 * refusals are asserted, not just the one that shipped broken: the claim being pinned is that the
 * eras are NOT substitutable, which is what ADR 0014 previously said they were.
 */

import { loadLedger8Protocol } from '@midnightntwrk/midnight-js-protocol';
import * as ledgerV9 from '@midnightntwrk/midnight-js-protocol/v9';
import * as ledgerV10 from '@midnightntwrk/midnight-js-protocol/v10';
import { ZKConfigRegistry } from '@midnightntwrk/midnight-js-types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }));

vi.mock('cross-fetch', () => ({ default: mockFetch }));

import { httpClientProvingProvider } from '../http-client-proving-provider';

const URL_UNDER_TEST = 'http://localhost:8080';
const NETWORK_ID = 'undeployed';

// Empty: no provider serves the builtin key location below, so key material resolves to
// `undefined` and the payload is framing and preimage alone — the only thing under test here.
const noKeyMaterial = new ZKConfigRegistry([]);

const KEY_LOCATION = 'midnight/zswap/output';

const provingProviderFor = (era: 'v8' | 'v9' | 'v10') =>
  httpClientProvingProvider(era, URL_UNDER_TEST, noKeyMaterial);

/** The bytes POSTed by the single request the provider made. */
const postedBody = (): Uint8Array => {
  expect(mockFetch).toHaveBeenCalledTimes(1);
  const [, init] = mockFetch.mock.calls[0] as [URL, RequestInit];
  return new Uint8Array(init.body as Uint8Array);
};

/**
 * The serialized proof preimage a runtime hands its proving provider, captured by proving a
 * transaction carrying one Zswap output and refusing at the provider. The refusal is incidental:
 * the preimage has already been handed over by then, which is all that is collected.
 *
 * `prove` is supplied per era rather than the era's module: the modules are structurally identical
 * but nominally distinct, so one shared builder would need a cast. The `ProvingProvider` object
 * type IS shared, which is the whole reason the wrong codec compiles.
 */
const capturePreimage = async (
  prove: (recording: ledgerV9.ProvingProvider) => Promise<unknown>
): Promise<Uint8Array> => {
  let captured: Uint8Array | undefined;

  await prove({
    check: () => Promise.reject(new Error('not consulted')),
    prove: (serializedPreimage) => {
      captured ??= serializedPreimage;
      return Promise.reject(new Error('captured'));
    },
    lookupKey: () => Promise.resolve(undefined)
  }).catch(() => undefined);

  if (captured === undefined) {
    throw new Error('the runtime never handed a proof preimage to the proving provider');
  }
  return captured;
};

describe('the proving provider frames payloads in its own era', () => {
  let ledger9Preimage: Uint8Array;
  let ledger10Preimage: Uint8Array;

  beforeAll(async () => {
    const ledger9TokenType = ledgerV9.sampleRawTokenType();
    const ledger9Output = ledgerV9.ZswapOutput.new(
      ledgerV9.createShieldedCoinInfo(ledger9TokenType, 100n),
      1,
      ledgerV9.sampleCoinPublicKey(),
      ledgerV9.sampleEncryptionPublicKey()
    );
    ledger9Preimage = await capturePreimage((recording) =>
      ledgerV9.Transaction.fromParts(
        NETWORK_ID,
        ledgerV9.ZswapOffer.fromOutput(ledger9Output, ledger9TokenType, 100n)
      ).prove(recording, ledgerV9.CostModel.initialCostModel())
    );

    const ledger10TokenType = ledgerV10.sampleRawTokenType();
    const ledger10Output = ledgerV10.ZswapOutput.new(
      ledgerV10.createShieldedCoinInfo(ledger10TokenType, 100n),
      1,
      ledgerV10.sampleCoinPublicKey(),
      ledgerV10.sampleEncryptionPublicKey()
    );
    ledger10Preimage = await capturePreimage((recording) =>
      ledgerV10.Transaction.fromParts(
        NETWORK_ID,
        ledgerV10.ZswapOffer.fromOutput(ledger10Output, ledger10TokenType, 100n)
      ).prove(recording, ledgerV10.CostModel.initialCostModel())
    );
  });

  beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      url: URL_UNDER_TEST,
      arrayBuffer: () => Promise.resolve(new Uint8Array([0]).buffer)
    });
  });

  // Guards every assertion below: two equal captures would make the comparisons vacuous.
  it('captures a distinctly framed preimage from each runtime', () => {
    const tagOf = (bytes: Uint8Array): string => Buffer.from(bytes.subarray(0, 28)).toString('latin1');

    expect(tagOf(ledger9Preimage)).toMatch(/^midnight:proof-preimage:/);
    expect(tagOf(ledger10Preimage)).toMatch(/^midnight:proof-preimage\[v2\]:/);
    expect(Buffer.from(ledger9Preimage).equals(Buffer.from(ledger10Preimage))).toBe(false);
  });

  it('posts ledger 10 framing for a ledger 10 preimage', async () => {
    await provingProviderFor('v10').prove(ledger10Preimage, KEY_LOCATION);

    expect(postedBody()).toEqual(ledgerV10.createProvingPayload(ledger10Preimage, undefined, undefined));
  });

  it('posts ledger 9 framing for a ledger 9 preimage', async () => {
    await provingProviderFor('v9').prove(ledger9Preimage, KEY_LOCATION);

    expect(postedBody()).toEqual(ledgerV9.createProvingPayload(ledger9Preimage, undefined, undefined));
  });

  // `/check` is framed per era as well, not only `/prove`. The stubbed response is not a
  // `vec(option(u64))`, so reading it back throws; the request has already been built and sent by
  // then, which is the half under test.
  it('frames a check payload in its own era too', async () => {
    await expect(provingProviderFor('v10').check(ledger10Preimage, KEY_LOCATION)).rejects.toThrow(
      /midnight:vec\(option\(u64\)\):/
    );

    expect(postedBody()).toEqual(ledgerV10.createCheckPayload(ledger10Preimage, undefined));
  });

  // This is the shipped defect: the provider built every payload with ledger 9's builders, so a
  // ledger 10 preimage never reached the proof server at all.
  it('refuses a ledger 10 preimage when it was built for ledger 9', async () => {
    await expect(provingProviderFor('v9').prove(ledger10Preimage, KEY_LOCATION)).rejects.toThrow(
      /midnight:proof-preimage:/
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('refuses a ledger 9 preimage when it was built for ledger 10', async () => {
    await expect(provingProviderFor('v10').prove(ledger9Preimage, KEY_LOCATION)).rejects.toThrow(
      /midnight:proof-preimage\[v2\]:/
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  // Ledger 8 reuses ledger 9's builders rather than forcing a lazy ledger 8 load. That is only
  // sound while the two framings agree, which protocol's era-proving-payload-parity test pins at
  // the builder level; this pins that the v8 ROW of the provider's codec table honours it.
  it('frames a ledger 8 preimage exactly as the ledger 9 provider would', async () => {
    const v8 = await loadLedger8Protocol();
    const v8TokenType = v8.sampleRawTokenType();
    const v8Output = v8.ZswapOutput.new(
      v8.createShieldedCoinInfo(v8TokenType, 100n),
      1,
      v8.sampleCoinPublicKey(),
      v8.sampleEncryptionPublicKey()
    );
    const v8Preimage = await capturePreimage((recording) =>
      v8.Transaction.fromParts(NETWORK_ID, v8.ZswapOffer.fromOutput(v8Output, v8TokenType, 100n)).prove(
        recording,
        v8.CostModel.initialCostModel()
      )
    );

    await provingProviderFor('v8').prove(v8Preimage, KEY_LOCATION);
    const viaLedger8 = postedBody();

    mockFetch.mockClear();
    await provingProviderFor('v9').prove(v8Preimage, KEY_LOCATION);

    expect(viaLedger8).toEqual(postedBody());
  });
});
