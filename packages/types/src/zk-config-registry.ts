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
  findCodedCause,
  InvalidArgumentError,
  MIDNIGHT_JS_ERROR_CATEGORIES,
  MidnightJsError
} from '@midnightntwrk/midnight-js-protocol/errors';

import { PROVIDER_ERROR_CATEGORIES, PROVIDER_ERROR_CODES } from './errors';
import type { VerifierKey, ZKConfig } from './midnight-types';
import type { KeyMaterialProvider, ZKConfigProvider } from './zk-config-provider';
import { type ContractKeyLocation, encodeContractKeyLocation, hashVerifierKey, parseContractKeyLocation } from './zk-key-location';

/**
 * Thrown when a contract key location parses but no artifact source contains a bundle whose
 * verifier key matches the deployed one — i.e. the local artifacts have drifted from (or were
 * never compiled for) the deployed contract.
 */
export class ZKArtifactNotFoundError extends MidnightJsError {
  readonly code = PROVIDER_ERROR_CODES.ZK_ARTIFACT_NOT_FOUND;
  readonly category = PROVIDER_ERROR_CATEGORIES[PROVIDER_ERROR_CODES.ZK_ARTIFACT_NOT_FOUND];

  /**
   * @param keyLocation The location that could not be resolved.
   * @param suppressedErrors Errors raised by individual sources while probing their verifier key
   * (permission/IO failures, or a genuine absence of the circuit). They are attached as this error's
   * `cause` so none is lost. An integrity or transient failure is thrown instead of this error.
   */
  constructor(
    readonly keyLocation: ContractKeyLocation,
    readonly suppressedErrors: readonly unknown[] = []
  ) {
    super(
      `No ZK artifact bundle matches the deployed verifier key for contract ` +
        `'${keyLocation.contractAddress}', circuit '${keyLocation.circuitId}'. The local compiled ` +
        `artifacts are missing or stale with respect to the deployed contract.`,
      suppressedErrors.length > 0
        ? {
            cause: new AggregateError(
              suppressedErrors,
              'One or more artifact sources errored while resolving the verifier key.'
            )
          }
        : undefined
    );
    this.name = 'ZKArtifactNotFoundError';
  }
}

/**
 * Resolves contract key locations to ZK artifacts across a set of compiled-contract sources, as
 * needed for a cross-contract call (one proof per contract in the call tree).
 *
 * Pass one {@link ZKConfigProvider} per compiled contract the application can call to the
 * constructor; no addresses. A location names the hash of the deployed verifier key, and the registry picks the
 * source whose verifier key for the circuit matches, so redeploys, several deployments of one
 * contract and circuit-name collisions all resolve correctly. Bindings and key hashes are
 * memoized; artifacts are fetched again from the bound source, not kept. See ADR 0030.
 */
export class ZKConfigRegistry {
  private readonly sources: readonly ZKConfigProvider<string>[];

  // One source reference per resolved location: held for the registry's lifetime, no artifact bytes.
  private readonly boundSource = new Map<string, ZKConfigProvider<string>>();

  // Each source's verifier-key hash per circuit, so a new location does not re-fetch and re-hash keys.
  private readonly vkHashByCircuit = new Map<ZKConfigProvider<string>, Map<string, string>>();

  /**
   * @param sources The compiled-contract artifact sources to resolve against — one per compiled
   * contract the application can call (its own contracts and any cross-contract call targets).
   */
  constructor(sources: Iterable<ZKConfigProvider<string>>) {
    this.sources = [...sources];
  }

  /**
   * Resolves the ZK artifacts for a structured contract key.
   *
   * @param location The contract address, circuit, and deployed verifier key hash to resolve.
   * @throws ZKArtifactNotFoundError If no source's verifier key for the circuit matches.
   */
  get(location: ContractKeyLocation): Promise<ZKConfig<string>> {
    return this.resolve(encodeContractKeyLocation(location), location);
  }

  /**
   * Resolves the ZK artifacts for a key-location string from a proof preimage.
   *
   * @param keyLocation The key-location string.
   * @returns The matched artifacts, or `undefined` if `keyLocation` is not a contract key
   * location (for example, a `midnight/` protocol builtin, which provers resolve elsewhere).
   * @throws ZKArtifactNotFoundError If `keyLocation` is a contract key location but no source's
   * verifier key for the circuit matches the embedded hash.
   * @throws The INTEGRITY error, or else the TRANSIENT error, a source raised while probing, when no
   * source matches and one of them failed that way.
   */
  async resolveKeyLocation(keyLocation: string): Promise<ZKConfig<string> | undefined> {
    const parsed = parseContractKeyLocation(keyLocation);
    if (parsed === undefined) {
      return undefined;
    }
    return this.resolve(keyLocation, parsed);
  }

  /**
   * Adapts this registry to the DApp connector's {@link KeyMaterialProvider}, allowing a wallet
   * to resolve the key locations of a transaction assembled by this application.
   */
  asKeyMaterialProvider(): KeyMaterialProvider {
    const resolve = async (circuitKeyLocation: string): Promise<ZKConfig<string>> => {
      const config = await this.resolveKeyLocation(circuitKeyLocation);
      if (config === undefined) {
        throw new InvalidArgumentError(`'${circuitKeyLocation}' is not a contract key location`);
      }
      return config;
    };
    return {
      getZKIR: (circuitKeyLocation) => resolve(circuitKeyLocation).then((config) => config.zkir),
      getProverKey: (circuitKeyLocation) => resolve(circuitKeyLocation).then((config) => config.proverKey),
      getVerifierKey: (circuitKeyLocation) => resolve(circuitKeyLocation).then((config) => config.verifierKey)
    };
  }

  private async resolve(keyLocation: string, parsed: ContractKeyLocation): Promise<ZKConfig<string>> {
    const bound = this.boundSource.get(keyLocation);
    if (bound !== undefined) {
      return this.buildConfig(bound, parsed.circuitId);
    }
    const suppressedErrors: unknown[] = [];
    for (const source of this.sources) {
      let probe: { hash: string; verifierKey?: VerifierKey };
      try {
        probe = await this.probeVerifierKeyHash(source, parsed.circuitId);
      } catch (error) {
        // A source may simply not have this circuit, or the read may have failed for a real reason.
        // Keep probing the other sources, but never discard the error.
        suppressedErrors.push(error);
        continue;
      }
      if (probe.hash !== parsed.verifierKeyHash) {
        continue;
      }
      this.boundSource.set(keyLocation, source);
      return this.buildConfig(source, parsed.circuitId, probe.verifierKey);
    }
    // A tampered artifact or a source that is down tells the caller more than "missing or stale".
    const coded = suppressedErrors.map(findCodedCause);
    const blocking =
      coded.find((error) => error?.category === MIDNIGHT_JS_ERROR_CATEGORIES.INTEGRITY) ??
      coded.find((error) => error?.category === MIDNIGHT_JS_ERROR_CATEGORIES.TRANSIENT);
    if (blocking !== undefined) {
      throw blocking;
    }
    throw new ZKArtifactNotFoundError(parsed, suppressedErrors);
  }

  /**
   * Returns a source's verifier-key hash for a circuit, memoized per source and circuit. The
   * verifier key bytes are included only when freshly fetched (a memo miss), so a caller that
   * matches on the hash can reuse them and avoid a second fetch (and re-integrity-verification).
   */
  private async probeVerifierKeyHash(
    source: ZKConfigProvider<string>,
    circuitId: string
  ): Promise<{ hash: string; verifierKey?: VerifierKey }> {
    const cached = this.vkHashByCircuit.get(source)?.get(circuitId);
    if (cached !== undefined) {
      return { hash: cached };
    }
    const verifierKey = await source.getVerifierKey(circuitId);
    const hash = hashVerifierKey(verifierKey);
    let byCircuit = this.vkHashByCircuit.get(source);
    if (byCircuit === undefined) {
      byCircuit = new Map();
      this.vkHashByCircuit.set(source, byCircuit);
    }
    byCircuit.set(circuitId, hash);
    return { hash, verifierKey };
  }

  /**
   * Assembles the {@link ZKConfig} for a circuit from a source. Reuses an already-fetched verifier
   * key when the caller has one, so it is not fetched (and re-integrity-verified) a second time;
   * otherwise fetches all three artifacts from the source. Unlike {@link ZKConfigProvider.get}, the
   * three fetches run concurrently.
   */
  private async buildConfig(
    source: ZKConfigProvider<string>,
    circuitId: string,
    verifierKey?: VerifierKey
  ): Promise<ZKConfig<string>> {
    const [proverKey, resolvedVerifierKey, zkir] = await Promise.all([
      source.getProverKey(circuitId),
      verifierKey !== undefined ? Promise.resolve(verifierKey) : source.getVerifierKey(circuitId),
      source.getZKIR(circuitId)
    ]);
    return { circuitId, proverKey, verifierKey: resolvedVerifierKey, zkir };
  }
}
