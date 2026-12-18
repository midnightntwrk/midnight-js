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
  createCheckPayload,
  createProvingPayload,
  parseCheckResult,
  type ProvingKeyMaterial,
  type ProvingProvider} from '@midnightntwrk/midnight-js-protocol/v9';
import {
  createCheckPayload as createLedger10CheckPayload,
  createProvingPayload as createLedger10ProvingPayload,
  parseCheckResult as parseLedger10CheckResult
} from '@midnightntwrk/midnight-js-protocol/v10';
import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import {
  InvalidProtocolSchemeError,
  ProofServerError,
  PROVIDER_ERROR_CODES,
  type ZKConfigProvider,
  ZKConfigRegistry,
  zkConfigToProvingKeyMaterial
} from '@midnightntwrk/midnight-js-types';
import { hasErrorCode, warnIfInsecureRemoteUrl, ZkArtifactIntegrityError } from '@midnightntwrk/midnight-js-utils';
import fetch from 'cross-fetch';

const RETRYABLE_STATUSES = new Set([429, 500, 503]);
const MAX_RETRIES = 3;

const backoffDelay = (retry: number): number => 2 ** retry * 1_000;

const retryAfterDelay = (response: Response): number | undefined => {
  const value = response.headers.get('Retry-After')?.trim();
  if (value === undefined) {
    return undefined;
  }
  if (/^\d+$/.test(value)) {
    return Number(value) * 1_000;
  }
  const date = /GMT$/.test(value) ? Date.parse(value) : Number.NaN;
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
};

const sleep = (ms: number, signal: AbortSignal): Promise<void> => {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true }
    );
  });
};

const fetchWithRetry = async (url: URL, init: RequestInit, timeout: number): Promise<Response> => {
  const signal = AbortSignal.timeout(timeout);
  for (let retry = 0; ; retry++) {
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal });
    } catch (error) {
      if (signal.aborted || retry === MAX_RETRIES) {
        throw error;
      }
      await sleep(backoffDelay(retry), signal);
      continue;
    }
    if (!RETRYABLE_STATUSES.has(response.status) || retry === MAX_RETRIES) {
      return response;
    }
    await sleep(Math.min(retryAfterDelay(response) ?? backoffDelay(retry), timeout), signal);
  }
};

const CHECK_PATH = '/check';
const PROVE_PATH = '/prove';

const buildEndpointUrl = (baseUrl: string, endpoint: string): URL => {
  const url = new URL(baseUrl);
  url.pathname = url.pathname.replace(/\/$/, '') + endpoint;
  return url;
};

/** Default timeout in milliseconds for one proof-server request, retries included. */
export const DEFAULT_TIMEOUT = 300000;

/** The era-dependent half of the proof-server wire format: how a preimage is framed and read back. */
interface ProofServerWireCodec {
  readonly createCheckPayload: (serializedPreimage: Uint8Array, ir?: Uint8Array) => Uint8Array;
  readonly createProvingPayload: (
    serializedPreimage: Uint8Array,
    overwriteBindingInput?: bigint,
    keyMaterial?: ProvingKeyMaterial
  ) => Uint8Array;
  readonly parseCheckResult: (result: Uint8Array) => (bigint | undefined)[];
}

const LEDGER9_WIRE_CODEC: ProofServerWireCodec = { createCheckPayload, createProvingPayload, parseCheckResult };

// The framing is per era, not shared: ledger 10 tags a preimage `midnight:proof-preimage[v2]:`
// and each era's builders refuse the other's bytes outright (see ADR 0014). v8 and v9 DO share one
// framing -- pinned byte-for-byte by protocol's era-proving-payload-parity test -- so v8 reuses
// ledger 9's builders rather than forcing a lazy ledger 8 load to reach identical bytes.
// Keyed by era so a fourth era fails to compile instead of silently taking ledger 9's framing.
const WIRE_CODEC_BY_ERA: Record<LedgerEra, ProofServerWireCodec> = {
  v8: LEDGER9_WIRE_CODEC,
  v9: LEDGER9_WIRE_CODEC,
  v10: {
    createCheckPayload: createLedger10CheckPayload,
    createProvingPayload: createLedger10ProvingPayload,
    parseCheckResult: parseLedger10CheckResult
  }
};

/**
 * Resolves the ZK key material for a proof preimage's key location.
 *
 * Canonical contract key locations (one per contract call; see `ZKConfigRegistry`) are resolved
 * through the registry's verifier-key join — throwing the registry's artifact-drift error when no
 * bundle matches, since proving would be guaranteed to fail. Other locations are protocol
 * builtins (`midnight/...`), which resolve to `undefined` key material and are supplied by the
 * proof server; when a single flat provider was given, a non-canonical location is also tried
 * against it as a bare circuit name.
 */
const makeKeyMaterialResolver = <K extends string>(
  zkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry
): ((keyLocation: string) => Promise<ProvingKeyMaterial | undefined>) => {
  const registry = zkConfigProvider instanceof ZKConfigRegistry ? zkConfigProvider : new ZKConfigRegistry([zkConfigProvider]);
  const flatProvider = zkConfigProvider instanceof ZKConfigRegistry ? undefined : zkConfigProvider;
  return async (keyLocation: string): Promise<ProvingKeyMaterial | undefined> => {
    const resolved = await registry.resolveKeyLocation(keyLocation);
    if (resolved !== undefined) {
      return zkConfigToProvingKeyMaterial(resolved);
    }
    if (flatProvider === undefined) {
      return undefined;
    }
    try {
      return zkConfigToProvingKeyMaterial(await flatProvider.get(keyLocation as K));
    } catch (error) {
      // A flat provider legitimately doesn't serve protocol builtins (or bare names it lacks); those
      // resolve to `undefined` and are supplied by the proof server. A tampered artifact or an
      // artifact source that is down says nothing about absence, so it must surface rather than be
      // masked as "no key material" sent to the proof server.
      if (error instanceof ZkArtifactIntegrityError || hasErrorCode(error, PROVIDER_ERROR_CODES.ZK_ARTIFACT_FETCH_FAILED)) {
        throw error;
      }
      return undefined;
    }
  };
};

const MAX_ERROR_BODY_LENGTH = 1_000;

const isTimeoutOrAbort = (cause: unknown): boolean =>
  cause instanceof Error && (cause.name === 'TimeoutError' || cause.name === 'AbortError');

const proofServerTimeout = (url: URL, timeout: number, cause: unknown): ProofServerError =>
  new ProofServerError(`Proof Server request timed out after ${timeout} ms: url="${url}"`, undefined, { cause });

const readErrorBody = async (response: Response): Promise<string | undefined> => {
  let raw: string;
  try {
    raw = await response.text();
  } catch (cause) {
    if (isTimeoutOrAbort(cause)) {
      throw cause;
    }
    return undefined;
  }
  const body = raw.trim();
  if (!body) {
    return undefined;
  }
  return body.length > MAX_ERROR_BODY_LENGTH ? `${body.slice(0, MAX_ERROR_BODY_LENGTH)}…` : body;
};

const makeHttpRequest = async (url: URL, payload: Uint8Array, timeout: number, headers: Record<string, string> = {}): Promise<Uint8Array> => {
  let response: Response;
  try {
    response = await fetchWithRetry(
      url,
      {
        method: 'POST',
        body: new Uint8Array(payload),
        headers: { 'Content-Type': 'application/octet-stream', ...headers },
        // 'manual', not 'error': a redirect must come back as a response, which is not retried.
        redirect: 'manual'
      },
      timeout
    );
  } catch (cause) {
    if (isTimeoutOrAbort(cause)) {
      throw proofServerTimeout(url, timeout, cause);
    }
    throw new ProofServerError(`Proof Server request failed: url="${url}"`, undefined, { cause });
  }

  if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
    throw new ProofServerError(`Proof Server redirected the request, redirects are refused: url="${url}"`, response.status);
  }

  if (!response.ok) {
    let body: string | undefined;
    try {
      body = await readErrorBody(response);
    } catch (cause) {
      throw proofServerTimeout(url, timeout, cause);
    }
    throw new ProofServerError(
      `Failed Proof Server response: url="${response.url}", code="${response.status}", status="${response.statusText}"`,
      response.status,
      body === undefined ? undefined : { cause: new Error(body) }
    );
  }

  try {
    return new Uint8Array(await response.arrayBuffer());
  } catch (cause) {
    if (isTimeoutOrAbort(cause)) {
      throw proofServerTimeout(url, timeout, cause);
    }
    throw new ProofServerError(`Proof Server response could not be read: url="${url}"`, undefined, { cause });
  }
};

export interface ProvingProviderConfig {
  readonly timeout?: number;
  readonly headers?: Record<string, string>;
}

/**
 * A {@link ProvingProvider} whose per-circuit `check`/`prove` calls accept an optional per-request
 * timeout override. The extra parameter is optional and trailing, so this type stays assignable to
 * `ProvingProvider`; callers that don't need per-request control can ignore it. Used by
 * `httpClientProofProvider` to honor a per-`proveTx` timeout without rebuilding the underlying
 * provider — see https://github.com/midnightntwrk/midnight-js/issues/974.
 */
export interface TimeoutAwareProvingProvider extends ProvingProvider {
  check(
    serializedPreimage: Uint8Array,
    keyLocation: string,
    overrideTimeout?: number
  ): Promise<(bigint | undefined)[]>;
  prove(
    serializedPreimage: Uint8Array,
    keyLocation: string,
    overwriteBindingInput?: bigint,
    overrideTimeout?: number
  ): Promise<Uint8Array>;
}

/**
 * Everything about one proof-server connection that does NOT depend on the ledger era: the
 * validated endpoints, the key-material resolver and the request defaults.
 *
 * @internal Shared, not published: `httpClientProofProvider` serves three eras over one connection,
 * so URL validation and the insecure-URL warning must fire once rather than once per era.
 */
export interface ProofServerTransport {
  readonly checkUrl: URL;
  readonly proveUrl: URL;
  readonly timeout: number;
  readonly headers: Record<string, string>;
  readonly getKeyMaterial: (keyLocation: string) => Promise<ProvingKeyMaterial | undefined>;
}

/**
 * @internal See {@link ProofServerTransport}.
 *
 * @throws TypeError When `url` is not a valid URL.
 * @throws InvalidProtocolSchemeError When `url` is not `http:` or `https:`.
 */
export const proofServerTransport = <K extends string>(
  url: string,
  zkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry,
  config?: ProvingProviderConfig
): ProofServerTransport => {
  const checkUrl = buildEndpointUrl(url, CHECK_PATH);
  const proveUrl = buildEndpointUrl(url, PROVE_PATH);

  if (checkUrl.protocol !== 'http:' && checkUrl.protocol !== 'https:') {
    throw new InvalidProtocolSchemeError(checkUrl.protocol, ['http:', 'https:']);
  }

  if (proveUrl.protocol !== 'http:' && proveUrl.protocol !== 'https:') {
    throw new InvalidProtocolSchemeError(proveUrl.protocol, ['http:', 'https:']);
  }

  warnIfInsecureRemoteUrl(url, 'proof server URL');

  return {
    checkUrl,
    proveUrl,
    timeout: config?.timeout ?? DEFAULT_TIMEOUT,
    headers: config?.headers ?? {},
    getKeyMaterial: makeKeyMaterialResolver(zkConfigProvider)
  };
};

/**
 * @internal Binds one era's wire codec to a transport. Separate from {@link proofServerTransport}
 * so several eras can share one connection.
 */
export const provingProviderOver = (
  transport: ProofServerTransport,
  era: LedgerEra
): TimeoutAwareProvingProvider => {
  const { checkUrl, proveUrl, timeout, headers, getKeyMaterial } = transport;
  const codec = WIRE_CODEC_BY_ERA[era];

  return  {
    async check(
      serializedPreimage: Uint8Array,
      keyLocation: string,
      overrideTimeout?: number
    ): Promise<(bigint | undefined)[]> {
      const keyMaterial = await getKeyMaterial(keyLocation);
      const payload = codec.createCheckPayload(serializedPreimage, keyMaterial?.ir);
      const result = await makeHttpRequest(checkUrl, payload, overrideTimeout ?? timeout, headers);
      return codec.parseCheckResult(result);
    },

    async prove(
      serializedPreimage: Uint8Array,
      keyLocation: string,
      overwriteBindingInput?: bigint,
      overrideTimeout?: number
    ): Promise<Uint8Array> {
      const keyMaterial = await getKeyMaterial(keyLocation);
      const payload = codec.createProvingPayload(serializedPreimage, overwriteBindingInput, keyMaterial);
      return makeHttpRequest(proveUrl, payload, overrideTimeout ?? timeout, headers);
    },

    lookupKey: getKeyMaterial
  };
};

/**
 * Creates the circuit-level proving provider: one `/check` and one `/prove` call per circuit,
 * for callers that drive proving step by step.
 *
 * @param era The ledger era of the preimages this provider will be handed. It selects the
 *        proof-server wire format, which ledger 10 changed; the eras' preimages are
 *        structurally identical types, so passing the wrong one compiles, then fails at the
 *        first `check` or `prove` call, before any request is sent — the payload builder
 *        rejects the header tag locally, as a raw ledger error.
 * @param url The URL of the proof server.
 * @param zkConfigProvider Provider for zero-knowledge configuration artifacts.
 * @param config Optional request configuration.
 * @returns A proving provider that frames every payload in `era`'s wire format.
 * @throws TypeError At construction, when `url` is not a valid URL.
 * @throws InvalidProtocolSchemeError At construction, when `url` is not `http:` or `https:`.
 */
export const httpClientProvingProvider = <K extends string>(
  era: LedgerEra,
  url: string,
  zkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry,
  config?: ProvingProviderConfig
): TimeoutAwareProvingProvider => provingProviderOver(proofServerTransport(url, zkConfigProvider, config), era);
