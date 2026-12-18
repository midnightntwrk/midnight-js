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

import { ZkArtifactFetchError } from '@midnightntwrk/midnight-js-types';
import { computeSha256Hex, ZkArtifactContractInfoError, ZkArtifactIntegrityError } from '@midnightntwrk/midnight-js-utils';
import { fetch } from 'cross-fetch';
import type { BinaryLike } from 'crypto';
import * as crypto from 'crypto';
import express from 'express';
import * as fs from 'fs/promises';
import type { Server } from 'http';
import { vi } from 'vitest';

import { FetchZkConfigProvider } from '../index';

const createHashHex = (binaryLike: BinaryLike): string => crypto.createHash('sha256').update(binaryLike).digest('hex');

describe('Fetch ZK config Provider', () => {
  // The prover fixture is a small synthetic artifact rather than a real key: hashing a multi-megabyte
  // one with pure-JS SHA-256 under v8 coverage crosses the default 5s timeout on slow CI runners.
  const resourceDir = `${process.cwd()}/src/test/resources`;

  let server: Server;
  let serverURL: string;

  beforeAll(async () => {
    const proverKey = await fs.readFile(`${resourceDir}/keys/set_topic.prover`);
    const verifierKey = await fs.readFile(`${resourceDir}/keys/set_topic.verifier`);
    const zkir = await fs.readFile(`${resourceDir}/zkir/set_topic.bzkir`).then((buffer) => buffer.toString('utf-8'));
    const app = express();
    app.get('/keys/set_topic.prover', (_, res) => {
      res.send(proverKey);
    });
    app.get('/keys/set_topic.verifier', (_, res) => {
      res.send(verifierKey);
    });
    app.get('/zkir/set_topic.bzkir', (_, res) => {
      res.type('application/octet-stream').send(zkir);
    });
    const manifest = JSON.stringify({
      'manifest-version': '1',
      keys: {
        type: 'directory',
        'set_topic.prover': { type: 'file', size: proverKey.length, hash: computeSha256Hex(new Uint8Array(proverKey)) },
        'set_topic.verifier': {
          type: 'file',
          size: verifierKey.length,
          hash: computeSha256Hex(new Uint8Array(verifierKey))
        }
      },
      zkir: {
        type: 'directory',
        'set_topic.bzkir': {
          type: 'file',
          size: Buffer.byteLength(zkir),
          hash: computeSha256Hex(new Uint8Array(Buffer.from(zkir)))
        }
      }
    });
    app.get('/compiler/contract-manifest.json', (_, res) => {
      res.type('application/json').send(manifest);
    });
    server = app.listen();
    const serverAddress = server.address();
    if (serverAddress === null) {
      throw new Error('Expected server address to be defined');
    } else if (typeof serverAddress === 'object') {
      serverURL = `http://localhost:${serverAddress.port}`;
    }
  });

  afterAll(() => {
    server.close();
  });

  const createHash = (binaryLike: BinaryLike): string => {
    return crypto.createHash('sha256').update(binaryLike).digest().toString('base64');
  };

  const PROVER_KEY_HASH = 'fJjOkcj1L4rVJ2C3TQRVNNGNpwaGvP5NS/GQ/RUnow8=';

  test('reads prover key correctly', async () => {
    const proverKey = await new FetchZkConfigProvider(serverURL).getProverKey('set_topic');
    expect(createHash(proverKey)).toEqual(PROVER_KEY_HASH);
  });

  const VERIFIER_KEY_HASH = 'sbTZdCx3Kz4RA5OUSaBg2+WZupNdCwd13XmQV9j4pd4=';

  test('reads verifier key correctly', async () => {
    const verifierKey = await new FetchZkConfigProvider(serverURL).getVerifierKey('set_topic');
    expect(createHash(verifierKey)).toEqual(VERIFIER_KEY_HASH);
  });

  const ZKIR_HASH = 'o4RX/Cgm/+GLJwptMkkbsrYYhX0z9DpQCaF0eaOVMU0=';

  test('reads ZKIR correctly', async () => {
    const zkProvider = await new FetchZkConfigProvider(serverURL).getZKIR('set_topic');
    expect(createHash(zkProvider)).toEqual(ZKIR_HASH);
  });

  test('throws on invalid url', () => {
    expect(() => new FetchZkConfigProvider('ws://localhost:5000')).toThrow(/^Invalid protocol scheme: 'ws:'/);
  });

  test('accepts a baseURL with a trailing slash', async () => {
    const proverKey = await new FetchZkConfigProvider(`${serverURL}/`).getProverKey('set_topic');
    expect(createHash(proverKey)).toEqual(PROVER_KEY_HASH);
  });

  describe('rejects unsafe circuitId before issuing the request', () => {
    const FETCH_NEVER = (() => {
      throw new Error('fetch must not be called for invalid circuitId');
    }) as unknown as typeof fetch;

    test.each([
      '..',
      '.',
      '../../etc/passwd',
      '/etc/passwd',
      'foo/bar',
      'foo\\bar',
      '%2e%2e%2fpasswd',
      '',
      'foo bar'
    ])('getProverKey rejects %s without calling fetch', async (circuitId) => {
      // Arrange
      const provider = new FetchZkConfigProvider(serverURL, { fetchFunc: FETCH_NEVER });
      const target = circuitId as unknown as 'set_topic';
      // Act + Assert
      await expect(provider.getProverKey(target)).rejects.toThrow(/Invalid circuitId/);
    });

    test('getVerifierKey rejects "../etc/passwd" without calling fetch', async () => {
      const provider = new FetchZkConfigProvider(serverURL, { fetchFunc: FETCH_NEVER });
      const target = '../etc/passwd' as unknown as 'set_topic';
      await expect(provider.getVerifierKey(target)).rejects.toThrow(/Invalid circuitId/);
    });

    test('getZKIR rejects ".." without calling fetch', async () => {
      const provider = new FetchZkConfigProvider(serverURL, { fetchFunc: FETCH_NEVER });
      const target = '..' as unknown as 'set_topic';
      await expect(provider.getZKIR(target)).rejects.toThrow(/Invalid circuitId/);
    });
  });

  describe('rejects HTML responses from SPA fallback', () => {
    let spaServer: Server;
    let spaServerURL: string;

    beforeAll(() => {
      const app = express();
      app.use((_, res) => {
        res.type('text/html').send('<html><body>SPA fallback</body></html>');
      });
      spaServer = app.listen();
      const addr = spaServer.address();
      if (addr === null) {
        throw new Error('Expected server address to be defined');
      } else if (typeof addr === 'object') {
        spaServerURL = `http://localhost:${addr.port}`;
      }
    });

    afterAll(() => {
      spaServer.close();
    });

    test('rejects HTML response when fetching prover key', async () => {
      const provider = new FetchZkConfigProvider(spaServerURL);
      await expect(provider.getProverKey('nonexistent')).rejects.toThrow(/text\/html/);
      await expect(provider.getProverKey('nonexistent')).rejects.toThrow(/nonexistent/);
    });

    test('rejects HTML response when fetching verifier key', async () => {
      const provider = new FetchZkConfigProvider(spaServerURL);
      await expect(provider.getVerifierKey('nonexistent')).rejects.toThrow(/text\/html/);
    });

    test('rejects HTML response when fetching ZKIR', async () => {
      const provider = new FetchZkConfigProvider(spaServerURL);
      await expect(provider.getZKIR('nonexistent')).rejects.toThrow(/text\/html/);
    });
  });

  describe('includes URL and status in error for failed requests', () => {
    let errorServer: Server;
    let errorServerURL: string;

    beforeAll(() => {
      const app = express();
      app.use((_, res) => {
        res.status(404).send('Not Found');
      });
      errorServer = app.listen();
      const addr = errorServer.address();
      if (addr === null) {
        throw new Error('Expected server address to be defined');
      } else if (typeof addr === 'object') {
        errorServerURL = `http://localhost:${addr.port}`;
      }
    });

    afterAll(() => {
      errorServer.close();
    });

    test('error includes URL and status code for non-ok response', async () => {
      const provider = new FetchZkConfigProvider(errorServerURL);
      await expect(provider.getProverKey('missing_circuit')).rejects.toThrow(/missing_circuit/);
      await expect(provider.getProverKey('missing_circuit')).rejects.toThrow(/404/);
    });
  });

  describe('coded fetch errors', () => {
    const BASE = 'https://artifacts.example';

    it.each([
      [503, 'Service Unavailable', 'MIDNIGHT_JS_PR_ZK_ARTIFACT_FETCH_FAILED'],
      [404, 'Not Found', 'MIDNIGHT_JS_PR_ZK_ARTIFACT_NOT_SERVED']
    ])('maps a %i answer to %s', async (status, statusText, code) => {
      const provider = new FetchZkConfigProvider(BASE, {
        fetchFunc: async () => new Response('x', { status, statusText })
      });

      const error = await provider.getZKIR('circuit').catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect(error).toMatchObject({
        code,
        message: `Failed to fetch ZK artifact from ${BASE}/zkir/circuit.bzkir: ${status} ${statusText}`
      });
    });

    it('maps an HTML fallback answer to ZK_ARTIFACT_NOT_SERVED', async () => {
      const provider = new FetchZkConfigProvider(BASE, {
        fetchFunc: async () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })
      });

      const error = await provider.getZKIR('circuit').catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect(error).toMatchObject({
        code: 'MIDNIGHT_JS_PR_ZK_ARTIFACT_NOT_SERVED',
        message: `Expected ZK artifact, but received text/html from ${BASE}/zkir/circuit.bzkir. This usually means the file does not exist and the server returned an SPA fallback page.`
      });
    });

    it('wraps an artifact network failure and keeps it on cause', async () => {
      const networkFailure = new TypeError('fetch failed');
      const provider = new FetchZkConfigProvider(BASE, {
        fetchFunc: async () => {
          throw networkFailure;
        }
      });

      const error = await provider.getZKIR('circuit').catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect(error).toMatchObject({
        code: 'MIDNIGHT_JS_PR_ZK_ARTIFACT_FETCH_FAILED',
        message: `Failed to fetch ZK artifact from ${BASE}/zkir/circuit.bzkir`
      });
      expect((error as ZkArtifactFetchError).cause).toBe(networkFailure);
    });

    it('wraps a manifest network failure and keeps it on cause', async () => {
      const networkFailure = new TypeError('fetch failed');
      const provider = new FetchZkConfigProvider(BASE, {
        fetchFunc: async (input) => {
          if (String(input).includes('/compiler/')) {
            throw networkFailure;
          }
          return new Response('x');
        }
      });

      const error = await provider.getProverKey('circuit').catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect((error as ZkArtifactFetchError).cause).toBe(networkFailure);
    });

    const failingBody = (failure: Error): Response =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.error(failure);
          }
        })
      );

    it.each([
      ['a pinned manifest hash', { expectedManifestHash: 'b'.repeat(64) }],
      ['no pinned manifest hash', {}]
    ])('reports an unavailable manifest as a transient fetch failure with %s', async (_label, options) => {
      // Arrange
      const provider = new FetchZkConfigProvider(BASE, {
        ...options,
        fetchFunc: async (input) =>
          String(input).includes('/compiler/') ? new Response('x', { status: 503, statusText: 'Service Unavailable' }) : new Response('x')
      });

      // Act
      const error = await provider.getProverKey('circuit').catch((e: unknown) => e);

      // Assert
      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect(error).toMatchObject({
        code: 'MIDNIGHT_JS_PR_ZK_ARTIFACT_FETCH_FAILED',
        category: 'TRANSIENT',
        status: 503,
        message: `Failed to fetch ZK artifact from ${BASE}/compiler/contract-manifest.json: 503 Service Unavailable`
      });
    });

    it('reports an unavailable contract description as a transient fetch failure', async () => {
      // Arrange
      const provider = new FetchZkConfigProvider(BASE, {
        fetchFunc: async (input) =>
          String(input).endsWith('contract-info.json')
            ? new Response('x', { status: 503, statusText: 'Service Unavailable' })
            : new Response('x', { status: 404 })
      });

      // Act
      const error = await provider.getArtifactRuntimeVersion().catch((e: unknown) => e);

      // Assert
      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect(error).toMatchObject({
        code: 'MIDNIGHT_JS_PR_ZK_ARTIFACT_FETCH_FAILED',
        message: `Failed to fetch ZK artifact from ${BASE}/compiler/contract-info.json: 503 Service Unavailable`
      });
    });

    it.each([
      [401, 'Unauthorized'],
      [403, 'Forbidden']
    ])('reports a contract description refused with %i as a fetch failure, not as a missing file', async (status, statusText) => {
      // Arrange
      const provider = new FetchZkConfigProvider(BASE, {
        fetchFunc: async (input) =>
          String(input).endsWith('contract-info.json')
            ? new Response('x', { status, statusText })
            : new Response('x', { status: 404 })
      });

      // Act
      const error = await provider.getArtifactRuntimeVersion().catch((e: unknown) => e);

      // Assert: the source refused the read. A 403 does not prove the file exists (S3 and
      // CloudFront answer 403 for missing objects too), but it does not prove absence either,
      // so it must not be reported as a missing file: ZkArtifactContractInfoError would send
      // the caller to serve a file they may already have in place.
      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect(error).not.toBeInstanceOf(ZkArtifactContractInfoError);
      expect(error).toMatchObject({
        code: 'MIDNIGHT_JS_PR_ZK_ARTIFACT_NOT_SERVED',
        category: 'ENVIRONMENT',
        status,
        message: `Failed to fetch ZK artifact from ${BASE}/compiler/contract-info.json: ${status} ${statusText}`
      });
    });

    it('does not cache a refused manifest as an absent one; a later call retries', async () => {
      // Arrange
      let manifestReads = 0;
      const provider = new FetchZkConfigProvider(BASE, {
        verify: 'require-if-present',
        fetchFunc: async (input) => {
          if (String(input).endsWith('contract-manifest.json')) {
            manifestReads += 1;
            return manifestReads === 1
              ? new Response('x', { status: 403, statusText: 'Forbidden' })
              : new Response('x', { status: 404 });
          }
          return new Response(JSON.stringify({ 'runtime-version': '0.21.0' }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
          });
        }
      });

      // Act
      const error = await provider.getArtifactRuntimeVersion().catch((e: unknown) => e);

      // Assert
      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect(error).toMatchObject({
        code: 'MIDNIGHT_JS_PR_ZK_ARTIFACT_NOT_SERVED',
        status: 403,
        message: `Failed to fetch ZK artifact from ${BASE}/compiler/contract-manifest.json: 403 Forbidden`
      });

      // The refusal was not cached as "no manifest": the next call reads the manifest again and,
      // finding none, falls back to the contract description.
      await expect(provider.getArtifactRuntimeVersion()).resolves.toBe('0.21.0');
      expect(manifestReads).toBe(2);
    });

    it.each([
      ['the default (require)', {}],
      ['require-if-present', { verify: 'require-if-present' }],
      ['warn', { verify: 'warn' }]
    ] as const)('surfaces a refused manifest as an integrity error in %s mode, keeping the fetch failure on cause', async (_label, options) => {
      // Arrange: the keys themselves read fine; only the manifest is refused. Reading the
      // refusal as "no manifest" would let the keys through unverified (or, downstream, drop
      // them silently), so the failed manifest load surfaces as an integrity error — the shape
      // key-material resolvers propagate instead of treating as "not served here".
      const provider = new FetchZkConfigProvider(BASE, {
        ...options,
        fetchFunc: async (input) =>
          String(input).endsWith('contract-manifest.json')
            ? new Response('x', { status: 403, statusText: 'Forbidden' })
            : new Response('x')
      });

      // Act
      const error = await provider.getProverKey('circuit').catch((e: unknown) => e);

      // Assert
      expect(error).toBeInstanceOf(ZkArtifactIntegrityError);
      const cause = error instanceof ZkArtifactIntegrityError ? error.cause : undefined;
      expect(cause).toBeInstanceOf(ZkArtifactFetchError);
      expect(cause).toMatchObject({
        code: 'MIDNIGHT_JS_PR_ZK_ARTIFACT_NOT_SERVED',
        status: 403,
        message: `Failed to fetch ZK artifact from ${BASE}/compiler/contract-manifest.json: 403 Forbidden`
      });
    });

    it('does not read the manifest at all when verification is off and no hash is pinned', async () => {
      // Arrange
      let manifestReads = 0;
      const provider = new FetchZkConfigProvider(BASE, {
        verify: 'off',
        fetchFunc: async (input) => {
          if (String(input).endsWith('contract-manifest.json')) {
            manifestReads += 1;
            return new Response('x', { status: 403, statusText: 'Forbidden' });
          }
          return new Response('x');
        }
      });

      // Act + Assert: the refused manifest cannot break a read the caller opted out of
      // verifying, because the manifest is never requested.
      await expect(provider.getProverKey('circuit')).resolves.toBeDefined();
      expect(manifestReads).toBe(0);
    });

    it('wraps a failure while reading an artifact body and keeps it on cause', async () => {
      // Arrange
      const bodyFailure = new TypeError('terminated');
      const provider = new FetchZkConfigProvider(BASE, {
        verify: 'off',
        fetchFunc: async () => failingBody(bodyFailure)
      });

      // Act
      const error = await provider.getProverKey('circuit').catch((e: unknown) => e);

      // Assert
      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect(error).toMatchObject({
        code: 'MIDNIGHT_JS_PR_ZK_ARTIFACT_FETCH_FAILED',
        message: `Failed to read ZK artifact from ${BASE}/keys/circuit.prover`
      });
      expect(error instanceof ZkArtifactFetchError && error.cause).toBe(bodyFailure);
    });

    it('wraps a failure while reading the manifest body and keeps it on cause', async () => {
      // Arrange
      const bodyFailure = new TypeError('terminated');
      const provider = new FetchZkConfigProvider(BASE, {
        fetchFunc: async (input) => (String(input).includes('/compiler/') ? failingBody(bodyFailure) : new Response('x'))
      });

      // Act
      const error = await provider.getProverKey('circuit').catch((e: unknown) => e);

      // Assert
      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect(error instanceof ZkArtifactFetchError && error.cause).toBe(bodyFailure);
    });

    it('wraps a contract-info network failure and keeps it on cause', async () => {
      const networkFailure = new TypeError('fetch failed');
      const provider = new FetchZkConfigProvider(BASE, {
        fetchFunc: async (input) => {
          if (String(input).endsWith('contract-info.json')) {
            throw networkFailure;
          }
          return new Response('x', { status: 404 });
        }
      });

      const error = await provider.getArtifactRuntimeVersion().catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ZkArtifactFetchError);
      expect((error as ZkArtifactFetchError).cause).toBe(networkFailure);
    });
  });

  describe('ZK artifact integrity verification', () => {
    const proverFixture = () => fs.readFile(`${resourceDir}/keys/set_topic.prover`);

    // Spins up an ephemeral fixture server for one test; callers must close() in a finally.
    const startServer = (configure: (app: express.Express) => void): { url: string; close: () => void } => {
      const app = express();
      configure(app);
      const listening = app.listen();
      const addr = listening.address();
      const url = typeof addr === 'object' && addr ? `http://localhost:${addr.port}` : '';
      return { url, close: () => listening.close() };
    };

    const manifestFor = (dir: string, fileName: string, bytes: Buffer, hashOverride?: string): string =>
      JSON.stringify({
        'manifest-version': '1',
        [dir]: {
          type: 'directory',
          [fileName]: { type: 'file', size: bytes.length, hash: hashOverride ?? computeSha256Hex(new Uint8Array(bytes)) }
        }
      });

    it('verifies and resolves under the default (require) when the manifest matches', async () => {
      const proverKey = await new FetchZkConfigProvider(serverURL).getProverKey('set_topic');
      expect(proverKey.length).toBeGreaterThan(0);
    });

    it('rejects a tampered prover key (digest mismatch) and names the path and digests', async () => {
      const genuine = await proverFixture();
      const tampered = Buffer.from(genuine);
      tampered[tampered.length - 1] ^= 0xff;
      const goodHash = createHashHex(genuine);
      const app = express();
      app.get('/keys/set_topic.prover', (_, res) => res.send(tampered));
      app.get('/compiler/contract-manifest.json', (_, res) =>
        res.type('application/json').send(
          JSON.stringify({
            'manifest-version': '1',
            keys: { type: 'directory', 'set_topic.prover': { type: 'file', size: genuine.length, hash: goodHash } }
          })
        )
      );
      const tamperServer = app.listen();
      const addr = tamperServer.address();
      const url = typeof addr === 'object' && addr ? `http://localhost:${addr.port}` : '';
      try {
        const rejection = await new FetchZkConfigProvider(url).getProverKey('set_topic').then(
          () => {
            throw new Error('expected getProverKey to reject');
          },
          (error: unknown) => error
        );
        if (!(rejection instanceof ZkArtifactIntegrityError)) {
          throw new Error(`expected ZkArtifactIntegrityError, got: ${String(rejection)}`);
        }
        expect(rejection.message).toMatch(/keys\/set_topic\.prover/);
        expect(rejection.message).toMatch(new RegExp(goodHash));
      } finally {
        tamperServer.close();
      }
    });

    it('rejects a tampered verifier key and names the path', async () => {
      const genuine = await fs.readFile(`${resourceDir}/keys/set_topic.verifier`);
      const tampered = Buffer.from(genuine);
      tampered[0] ^= 0xff;
      const { url, close } = startServer((app) => {
        app.get('/keys/set_topic.verifier', (_, res) => res.send(tampered));
        app.get('/compiler/contract-manifest.json', (_, res) =>
          res.type('application/json').send(manifestFor('keys', 'set_topic.verifier', genuine))
        );
      });
      try {
        await expect(new FetchZkConfigProvider(url).getVerifierKey('set_topic')).rejects.toThrow(
          ZkArtifactIntegrityError
        );
        await expect(new FetchZkConfigProvider(url).getVerifierKey('set_topic')).rejects.toThrow(
          /keys\/set_topic\.verifier/
        );
      } finally {
        close();
      }
    });

    it('rejects a tampered ZKIR and names the path', async () => {
      const genuine = await fs.readFile(`${resourceDir}/zkir/set_topic.bzkir`);
      const tampered = Buffer.from(genuine);
      tampered[0] ^= 0xff;
      const { url, close } = startServer((app) => {
        app.get('/zkir/set_topic.bzkir', (_, res) => res.type('application/octet-stream').send(tampered));
        app.get('/compiler/contract-manifest.json', (_, res) =>
          res.type('application/json').send(manifestFor('zkir', 'set_topic.bzkir', genuine))
        );
      });
      try {
        await expect(new FetchZkConfigProvider(url).getZKIR('set_topic')).rejects.toThrow(ZkArtifactIntegrityError);
        await expect(new FetchZkConfigProvider(url).getZKIR('set_topic')).rejects.toThrow(/zkir\/set_topic\.bzkir/);
      } finally {
        close();
      }
    });

    it('treats a present manifest missing the requested entry as absent (require throws)', async () => {
      const prover = await proverFixture();
      const { url, close } = startServer((app) => {
        app.get('/keys/set_topic.prover', (_, res) => res.send(prover));
        app.get('/compiler/contract-manifest.json', (_, res) =>
          res.type('application/json').send(manifestFor('keys', 'other.prover', Buffer.from('x')))
        );
      });
      try {
        await expect(new FetchZkConfigProvider(url).getProverKey('set_topic')).rejects.toThrow(
          ZkArtifactIntegrityError
        );
      } finally {
        close();
      }
    });

    it('accepts a response with no content-type header (not mistaken for HTML fallback)', async () => {
      const prover = await proverFixture();
      const { url, close } = startServer((app) => {
        app.get('/keys/set_topic.prover', (_, res) => {
          res.removeHeader('Content-Type');
          res.end(prover);
        });
        app.get('/compiler/contract-manifest.json', (_, res) =>
          res.type('application/json').send(manifestFor('keys', 'set_topic.prover', prover))
        );
      });
      try {
        const key = await new FetchZkConfigProvider(url).getProverKey('set_topic');
        expect(createHash(key)).toEqual(PROVER_KEY_HASH);
      } finally {
        close();
      }
    });

    it('warns and resolves when the manifest is absent in require-if-present mode', async () => {
      const onWarn = vi.fn();
      const { url, close } = startServer((app) => {
        app.get('/keys/set_topic.prover', async (_, res) => res.send(await proverFixture()));
      });
      try {
        const key = await new FetchZkConfigProvider(url, { verify: 'require-if-present', onWarn }).getProverKey(
          'set_topic'
        );
        expect(key.length).toBeGreaterThan(0);
        expect(onWarn).toHaveBeenCalledOnce();
        expect(onWarn.mock.calls[0][0]).toMatch(/^midnight-js:.*set_topic\.prover/);
      } finally {
        close();
      }
    });

    it('rejects in require-if-present mode when the served manifest has no entry for the artifact', async () => {
      const onWarn = vi.fn();
      const prover = await proverFixture();
      const { url, close } = startServer((app) => {
        app.get('/keys/set_topic.prover', (_, res) => res.send(prover));
        app.get('/compiler/contract-manifest.json', (_, res) =>
          res.type('application/json').send(manifestFor('keys', 'other.prover', prover))
        );
      });
      try {
        await expect(
          new FetchZkConfigProvider(url, { verify: 'require-if-present', onWarn }).getProverKey('set_topic')
        ).rejects.toThrow(ZkArtifactIntegrityError);
        expect(onWarn).not.toHaveBeenCalled();
      } finally {
        close();
      }
    });

    it('rejects when the manifest is absent under the default (require)', async () => {
      const app = express();
      app.get('/keys/set_topic.prover', async (_, res) => res.send(await proverFixture()));
      const noManifestServer = app.listen();
      const addr = noManifestServer.address();
      const url = typeof addr === 'object' && addr ? `http://localhost:${addr.port}` : '';
      try {
        await expect(new FetchZkConfigProvider(url).getProverKey('set_topic')).rejects.toThrow(ZkArtifactIntegrityError);
      } finally {
        noManifestServer.close();
      }
    });

    it('warns and resolves when the manifest is absent in warn mode', async () => {
      const app = express();
      app.get('/keys/set_topic.prover', async (_, res) => res.send(await proverFixture()));
      const noManifestServer = app.listen();
      const addr = noManifestServer.address();
      const url = typeof addr === 'object' && addr ? `http://localhost:${addr.port}` : '';
      const onWarn = vi.fn();
      try {
        const key = await new FetchZkConfigProvider(url, { verify: 'warn', onWarn }).getProverKey('set_topic');
        expect(key.length).toBeGreaterThan(0);
        expect(onWarn).toHaveBeenCalledOnce();
        expect(onWarn.mock.calls[0][0]).toMatch(/^midnight-js:.*set_topic\.prover/);
      } finally {
        noManifestServer.close();
      }
    });

    it('rejects when expectedManifestHash does not match the served manifest', async () => {
      await expect(
        new FetchZkConfigProvider(serverURL, { expectedManifestHash: 'b'.repeat(64) }).getProverKey('set_topic')
      ).rejects.toThrow(ZkArtifactIntegrityError);
    });

    it('rejects a pinned manifest whose raw text repeats a key, even though the pin matches its bytes', async () => {
      const genuine = await proverFixture();
      const forged = Buffer.from('forged prover key artifact');
      const entry = (bytes: Buffer): string =>
        `{"type":"file","size":${bytes.length},"hash":"${computeSha256Hex(new Uint8Array(bytes))}"}`;
      const rawManifest =
        `{"manifest-version":"1","keys":{"type":"directory",` +
        `"set_topic.prover":${entry(genuine)},"set_topic.prover":${entry(forged)}}}`;
      const pin = computeSha256Hex(new TextEncoder().encode(rawManifest));
      const fixture = startServer((app) => {
        app.get('/keys/set_topic.prover', (_, res) => res.send(forged));
        app.get('/compiler/contract-manifest.json', (_, res) => res.type('application/json').send(rawManifest));
      });

      try {
        await expect(
          new FetchZkConfigProvider(fixture.url, { expectedManifestHash: pin }).getProverKey('set_topic')
        ).rejects.toThrow(/duplicate key "set_topic\.prover"/);
      } finally {
        fixture.close();
      }
    });

    it('rejects in warn mode when expectedManifestHash is set but the manifest is absent', async () => {
      const app = express();
      app.get('/keys/set_topic.prover', async (_, res) => res.send(await proverFixture()));
      const noManifestServer = app.listen();
      const addr = noManifestServer.address();
      const url = typeof addr === 'object' && addr ? `http://localhost:${addr.port}` : '';
      try {
        await expect(
          new FetchZkConfigProvider(url, { verify: 'warn', expectedManifestHash: 'b'.repeat(64) }).getProverKey(
            'set_topic'
          )
        ).rejects.toThrow(ZkArtifactIntegrityError);
      } finally {
        noManifestServer.close();
      }
    });

    it('fetches the manifest exactly once across concurrent getProverKey() calls', async () => {
      let manifestHits = 0;
      const counting: typeof fetch = (input, init) => {
        if (String(input).endsWith('/compiler/contract-manifest.json')) {
          manifestHits += 1;
        }
        return fetch(input, init);
      };
      const provider = new FetchZkConfigProvider(serverURL, { fetchFunc: counting });
      await Promise.all([provider.getProverKey('set_topic'), provider.getProverKey('set_topic')]);
      expect(manifestHits).toBe(1);
    });

    it('does not memoize a transient manifest failure (fetchFunc throws)', async () => {
      let manifestFetchAttempts = 0;
      // The manifest carries a wrong prover hash, so a successful manifest fetch ends in a digest mismatch.
      const proverBytes = await proverFixture();
      const app = express();
      app.get('/keys/set_topic.prover', (_, res) => res.send(proverBytes));
      app.get('/compiler/contract-manifest.json', (_, res) => {
        res.type('application/json').send(
          JSON.stringify({
            'manifest-version': '1',
            keys: { type: 'directory', 'set_topic.prover': { type: 'file', size: proverBytes.length, hash: 'c'.repeat(64) } }
          })
        );
      });
      const flaky = app.listen();
      const addr = flaky.address();
      const url = typeof addr === 'object' && addr ? `http://localhost:${addr.port}` : '';

      // fetchFunc: throws on the first manifest request (simulates a transient network error);
      // delegates to real fetch for all subsequent requests.
      let firstManifestThrown = false;
      const transient = new Error('transient network error');
      const flakyFetch: typeof fetch = (input, init) => {
        if (String(input).endsWith('/compiler/contract-manifest.json')) {
          manifestFetchAttempts += 1;
          if (!firstManifestThrown) {
            firstManifestThrown = true;
            return Promise.reject(transient);
          }
        }
        return fetch(input, init);
      };

      const provider = new FetchZkConfigProvider(url, { fetchFunc: flakyFetch });
      try {
        // First call: fetchFunc throws on manifest → fetchManifest rejects → cache cleared → getProverKey rejects.
        const firstError = await provider.getProverKey('set_topic').catch((e: unknown) => e);
        expect(firstError).toBeInstanceOf(ZkArtifactFetchError);
        expect(firstError instanceof ZkArtifactFetchError && firstError.cause).toBe(transient);
        // Second call: manifest now fetched successfully (wrong hash) → digest mismatch error,
        // proving the cache was cleared and the manifest was re-fetched on retry.
        await expect(provider.getProverKey('set_topic')).rejects.toThrow(/failed integrity verification: expected sha-256/);
        // Manifest endpoint must have been attempted at least twice: once (thrown) + once (successful retry).
        expect(manifestFetchAttempts).toBeGreaterThanOrEqual(2);
      } finally {
        flaky.close();
      }
    });
  });

  describe('getArtifactRuntimeVersion', () => {
    // Serves only what this member reads. The ledger 8 toolchain emits no integrity manifest, so the
    // era has to come from contract-info.json, which every compactc emits.
    // A location serving no integrity manifest is the ledger 8 (pre-compactc-0.33) case, so these
    // providers use the mode the manifest documentation names for it. Under the default `require`
    // the absence is itself a refusal, asserted separately below.
    const LEDGER8_BUNDLE_OPTIONS = { verify: 'require-if-present' } as const;

    const serveContractInfo = async (body?: string): Promise<{ url: string; close: () => void }> => {
      const app = express();
      if (body !== undefined) {
        app.get('/compiler/contract-info.json', (_, res) => {
          res.type('application/json').send(body);
        });
      }
      const listening = app.listen();
      const address = listening.address();
      if (address === null || typeof address === 'string') {
        throw new Error('express did not report a usable address');
      }
      return { url: `http://localhost:${address.port}`, close: () => listening.close() };
    };

    it('reports the runtime version the compiler recorded', async () => {
      // Arrange
      const served = await serveContractInfo(JSON.stringify({ 'runtime-version': '0.16.0' }));
      try {
        const provider = new FetchZkConfigProvider(served.url, LEDGER8_BUNDLE_OPTIONS);

        // Act
        const runtimeVersion = await provider.getArtifactRuntimeVersion();

        // Assert
        expect(runtimeVersion).toBe('0.16.0');
      } finally {
        served.close();
      }
    });

    it('reports the on-chain runtime line the manifest records', async () => {
      // Arrange: a compactc 0.38 bundle, whose manifest is what separates ledger 9 from ledger 10 —
      // both declare runtime line 0.23.
      const app = express();
      app.get('/compiler/contract-manifest.json', (_, res) => {
        res
          .type('application/json')
          .send(JSON.stringify({ 'manifest-version': '1', 'onchain-runtime-version': '4.0', contract: {} }));
      });
      const listening = app.listen();
      const address = listening.address();
      if (address === null || typeof address === 'string') {
        throw new Error('express did not report a usable address');
      }
      try {
        const provider = new FetchZkConfigProvider(`http://localhost:${address.port}`);

        // Act
        const onchainRuntimeVersion = await provider.getArtifactOnchainRuntimeVersion();

        // Assert
        expect(onchainRuntimeVersion).toBe('4.0');
      } finally {
        listening.close();
      }
    });

    it('reports no on-chain runtime line for a bundle that serves no manifest', async () => {
      // Arrange: every bundle built before compactc 0.38. Resolving its era falls back to the
      // runtime version, which names one era on its own.
      const served = await serveContractInfo(JSON.stringify({ 'runtime-version': '0.16.0' }));
      try {
        const provider = new FetchZkConfigProvider(served.url, LEDGER8_BUNDLE_OPTIONS);

        // Act
        const onchainRuntimeVersion = await provider.getArtifactOnchainRuntimeVersion();

        // Assert
        expect(onchainRuntimeVersion).toBeUndefined();
      } finally {
        served.close();
      }
    });

    it('refuses a location that serves no compiler description', async () => {
      const served = await serveContractInfo();
      try {
        const provider = new FetchZkConfigProvider(served.url, LEDGER8_BUNDLE_OPTIONS);

        await expect(provider.getArtifactRuntimeVersion()).rejects.toThrow(ZkArtifactContractInfoError);
      } finally {
        served.close();
      }
    });

    it('refuses an SPA fallback page served in place of the compiler description', async () => {
      // The failure this guards is a silent one: a CDN answering 200 with index.html would otherwise
      // be parsed as an artifact description rather than reported as a missing file.
      const app = express();
      app.get('/compiler/contract-info.json', (_, res) => {
        res.type('text/html').send('<!doctype html><html></html>');
      });
      const listening = app.listen();
      const address = listening.address();
      if (address === null || typeof address === 'string') {
        throw new Error('express did not report a usable address');
      }
      try {
        const provider = new FetchZkConfigProvider(`http://localhost:${address.port}`, LEDGER8_BUNDLE_OPTIONS);

        await expect(provider.getArtifactRuntimeVersion()).rejects.toThrow(ZkArtifactContractInfoError);
      } finally {
        listening.close();
      }
    });

    it('takes the runtime version from the INTEGRITY MANIFEST when the location serves one', async () => {
      // The manifest is the only file an application can anchor to a hash it controls
      // (`expectedManifestHash`). Where it declares the version, reading it from anywhere else would
      // let whoever serves the artifacts decide which ledger pipeline runs.
      const app = express();
      app.get('/compiler/contract-manifest.json', (_, res) => {
        res.type('application/json').send(JSON.stringify({ 'manifest-version': '1', 'runtime-version': '0.19.0' }));
      });
      app.get('/compiler/contract-info.json', (_, res) => {
        res.type('application/json').send(JSON.stringify({ 'runtime-version': '0.16.0' }));
      });
      const listening = app.listen();
      const address = listening.address();
      if (address === null || typeof address === 'string') {
        throw new Error('express did not report a usable address');
      }
      try {
        const provider = new FetchZkConfigProvider(`http://localhost:${address.port}`, LEDGER8_BUNDLE_OPTIONS);

        await expect(provider.getArtifactRuntimeVersion()).resolves.toBe('0.19.0');
      } finally {
        listening.close();
      }
    });

    it('refuses a contract description the manifest does not vouch for', async () => {
      // A manifest covering the file but not declaring the version itself: the description is read,
      // and it has to survive the same integrity gate every key and ZKIR passes.
      const contractInfo = JSON.stringify({ 'runtime-version': '0.16.0' });
      const app = express();
      app.get('/compiler/contract-manifest.json', (_, res) => {
        res.type('application/json').send(
          JSON.stringify({
            'manifest-version': '1',
            compiler: {
              type: 'directory',
              'contract-info.json': { type: 'file', size: contractInfo.length, hash: '00'.repeat(32) }
            }
          })
        );
      });
      app.get('/compiler/contract-info.json', (_, res) => {
        res.type('application/json').send(contractInfo);
      });
      const listening = app.listen();
      const address = listening.address();
      if (address === null || typeof address === 'string') {
        throw new Error('express did not report a usable address');
      }
      try {
        const provider = new FetchZkConfigProvider(`http://localhost:${address.port}`);

        await expect(provider.getArtifactRuntimeVersion()).rejects.toThrow(ZkArtifactIntegrityError);
      } finally {
        listening.close();
      }
    });

    it('refuses to read an unvouched-for description at all under the default require mode', async () => {
      // Consistent with every other artifact this provider serves: with verification required and
      // no manifest available, nothing is trusted -- including the file that decides the era.
      const served = await serveContractInfo(JSON.stringify({ 'runtime-version': '0.16.0' }));
      try {
        const provider = new FetchZkConfigProvider(served.url);

        await expect(provider.getArtifactRuntimeVersion()).rejects.toThrow(ZkArtifactIntegrityError);
      } finally {
        served.close();
      }
    });

    it('retries after a failed fetch rather than caching the failure', async () => {
      // A transient network error must not permanently refuse an artifact set that is really there:
      // the era read would then stay broken for the life of the provider.
      let attempts = 0;
      const app = express();
      app.get('/compiler/contract-info.json', (_, res) => {
        attempts += 1;
        if (attempts === 1) {
          res.status(503).send('unavailable');
          return;
        }
        res.type('application/json').send(JSON.stringify({ 'runtime-version': '0.16.0' }));
      });
      const listening = app.listen();
      const address = listening.address();
      if (address === null || typeof address === 'string') {
        throw new Error('express did not report a usable address');
      }
      try {
        const provider = new FetchZkConfigProvider(`http://localhost:${address.port}`, LEDGER8_BUNDLE_OPTIONS);

        await expect(provider.getArtifactRuntimeVersion()).rejects.toThrow(ZkArtifactFetchError);

        await expect(provider.getArtifactRuntimeVersion()).resolves.toBe('0.16.0');
        expect(attempts).toBe(2);
      } finally {
        listening.close();
      }
    });

    it('fetches the description once and answers later calls from that reading', async () => {
      let attempts = 0;
      const app = express();
      app.get('/compiler/contract-info.json', (_, res) => {
        attempts += 1;
        res.type('application/json').send(JSON.stringify({ 'runtime-version': '0.16.0' }));
      });
      const listening = app.listen();
      const address = listening.address();
      if (address === null || typeof address === 'string') {
        throw new Error('express did not report a usable address');
      }
      try {
        const provider = new FetchZkConfigProvider(`http://localhost:${address.port}`, LEDGER8_BUNDLE_OPTIONS);

        await provider.getArtifactRuntimeVersion();
        await provider.getArtifactRuntimeVersion();

        expect(attempts).toBe(1);
      } finally {
        listening.close();
      }
    });
  });
});
