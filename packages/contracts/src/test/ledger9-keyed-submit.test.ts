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

import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import { describe, expect, it, vi } from 'vitest';

import { Ledger9UnconfirmedError, ProviderFailedError } from '../errors';
import { submitLedger9KeyedPayload } from '../internal/ledger9-keyed-submit';
import { handles } from './ledger-transaction-fixtures';
import { createMockProviders, createMockUnprovenTx } from './test-mocks';

const SIGNING_KEY = { tag: 'schnorr', value: 'b2'.repeat(32) } as const;
const unconfirmed = (cause: unknown) => new Ledger9UnconfirmedError('deploy', 'ab'.repeat(32), SIGNING_KEY, cause);

const providersSubmitting = async (submitTx: () => Promise<string>) => {
  const providers = createMockProviders();
  providers.proofProvider.proveTx = vi.fn().mockResolvedValue(await handles.v9.Unbound());
  providers.walletProvider.balanceTx = vi.fn().mockResolvedValue(await handles.v9.Finalized());
  providers.midnightProvider.submitTx = vi.fn(submitTx);
  return providers;
};

describe('submitLedger9KeyedPayload', () => {
  it.each([
    ['a plain rejection', new Error('connection reset')],
    ['a coded rejection', new InvalidArgumentError('refused by the provider')]
  ])('hands back the key when submitTx fails with %s', async (_, cause) => {
    const providers = await providersSubmitting(() => Promise.reject(cause));

    const failure = await submitLedger9KeyedPayload(providers, { unprovenTx: createMockUnprovenTx() }, unconfirmed).catch(
      (error: unknown) => error
    );

    expect(failure).toBeInstanceOf(Ledger9UnconfirmedError);
    expect((failure as Ledger9UnconfirmedError).signingKey).toBe(SIGNING_KEY);
  });

  it('passes a proof failure through unchanged, because nothing was sent', async () => {
    const providers = await providersSubmitting(() => Promise.resolve('tx-id'));
    providers.proofProvider.proveTx = vi.fn().mockRejectedValue(new Error('proof server down'));

    const failure = await submitLedger9KeyedPayload(providers, { unprovenTx: createMockUnprovenTx() }, unconfirmed).catch(
      (error: unknown) => error
    );

    expect(failure).toBeInstanceOf(ProviderFailedError);
    expect((failure as ProviderFailedError).method).toBe('proveTx');
    expect(providers.midnightProvider.submitTx).not.toHaveBeenCalled();
  });
});
