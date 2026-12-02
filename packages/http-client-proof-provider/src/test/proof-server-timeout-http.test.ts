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

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import {
  ProofServerError,
  type ProverKey,
  type VerifierKey,
  type ZKConfigProvider,
  type ZKIR
} from '@midnightntwrk/midnight-js-types';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { httpClientProvingProvider } from '../http-client-proving-provider';

// The timeout tests in http-client-proving-provider.test.ts replace `cross-fetch`, so they show that
// a signal is passed, not that the real fetch honours it. This one runs the real fetch against a
// local server that accepts the request and never answers.

vi.mock('@midnightntwrk/midnight-js-protocol/v9', async () => {
  const actual = await vi.importActual('@midnightntwrk/midnight-js-protocol/v9');
  return {
    ...actual,
    createProvingPayload: () => new Uint8Array([4, 5, 6])
  };
});

const zkConfigStub: Partial<ZKConfigProvider<string>> = {
  get: () =>
    Promise.resolve({
      circuitId: 'circuit',
      proverKey: new Uint8Array([7]) as ProverKey,
      verifierKey: new Uint8Array([8]) as VerifierKey,
      zkir: new Uint8Array([9]) as ZKIR
    })
};
const zkConfigProvider = zkConfigStub as ZKConfigProvider<string>;

describe('proof server timeout over HTTP', () => {
  let server: Server | undefined;

  afterEach(async () => {
    if (server !== undefined) {
      const closing = server;
      closing.closeAllConnections();
      await new Promise<void>((resolve) => closing.close(() => resolve()));
      server = undefined;
    }
  });

  it('ends a request the server never answers at the timeout, without retrying', async () => {
    let requests = 0;
    server = createServer(() => {
      requests++;
    });
    await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const timeout = 300;
    const started = Date.now();

    const result = httpClientProvingProvider(url, zkConfigProvider, { timeout }).prove(new Uint8Array([1]), 'circuit');

    await expect(result).rejects.toThrow(ProofServerError);
    expect(Date.now() - started).toBeLessThan(timeout + 2_000);
    expect(requests).toBe(1);
  });
});
