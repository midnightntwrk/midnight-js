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

import { ArtifactRuntimeVersionUnavailableError } from './errors';
import type { ProverKey, VerifierKey, ZKConfig, ZKIR } from './midnight-types';

/**
 * DApp connector API type for key material retrieval
 **/
export type KeyMaterialProvider = {
  getZKIR(circuitKeyLocation: string): Promise<Uint8Array>;
  getProverKey(circuitKeyLocation: string): Promise<Uint8Array>;
  getVerifierKey(circuitKeyLocation: string): Promise<Uint8Array>;
};

/**
 * A provider for zero-knowledge intermediate representations, prover keys, and verifier keys. All
 * three are used by the {@link ProofProvider} to create a proof for a call transaction. The implementation
 * of this provider depends on the runtime environment, since each environment has different conventions
 * for accessing static artifacts.
 * @typeParam K - The type of the circuit ID used by the provider.
 */
export abstract class ZKConfigProvider<K extends string> {
  /**
   * Retrieves the zero-knowledge intermediate representation produced by `compactc` compiler for the given circuit.
   * @param circuitId The circuit ID of the ZKIR to retrieve.
   */
  abstract getZKIR(circuitId: K): Promise<ZKIR>;

  /**
   * Retrieves the prover key produced by `compactc` compiler for the given circuit.
   * @param circuitId The circuit ID of the prover key to retrieve.
   */
  abstract getProverKey(circuitId: K): Promise<ProverKey>;

  /**
   * Retrieves the verifier key produced by `compactc` compiler for the given circuit.
   * @param circuitId The circuit ID of the verifier key to retrieve.
   */
  abstract getVerifierKey(circuitId: K): Promise<VerifierKey>;

  /**
   * Reports the `compact-runtime` version the artifact set this provider serves was compiled
   * against, as `compactc` recorded it in `compiler/contract-info.json` (for example `'0.16.0'`).
   * The contract's ledger era is read from it (see ADR 0012).
   *
   * Every contract operation consults it, for artifacts of every era, so every provider used for
   * contract operations must override it; both providers this framework ships do. A provider that
   * serves keys only to a proof provider may leave the base implementation, which throws.
   *
   * @returns The declared runtime version, verbatim.
   * @throws ArtifactRuntimeVersionUnavailableError from this base implementation, which has no
   * artifact location to read and must not guess one.
   */
  async getArtifactRuntimeVersion(): Promise<string> {
    throw new ArtifactRuntimeVersionUnavailableError(this.constructor.name);
  }

  /**
   * Reports the on-chain runtime line the artifact set this provider serves targets, as `compactc`
   * recorded it in `compiler/contract-manifest.json` under `onchain-runtime-version` (for example
   * `'4.0'` or `'5.0'`).
   *
   * Needed because `getArtifactRuntimeVersion` alone no longer identifies an era: compactc 0.38
   * declares runtime line `0.23` for ledger 9 and ledger 10 alike, and only this field separates
   * them — it tracks the on-chain runtime package the artifact imports one-to-one
   * (`'4.0'` ↔ `compact-runtime-v1` ↔ ledger 9, `'5.0'` ↔ `compact-runtime-v2` ↔ ledger 10).
   *
   * OPTIONAL, and separate from {@link ZKConfigProvider.getArtifactRuntimeVersion} rather than
   * widening its return: a provider written before ledger 10 keeps working unchanged, and an
   * artifact set that cannot report this line resolves from its `runtime-version` exactly as it did
   * before. Override it to have ledger 10 artifacts recognised — without it, a `0.23` bundle reads
   * as ledger 9, which is what that line has always meant.
   *
   * @returns The declared on-chain runtime line, verbatim, or `undefined` when the artifact set
   * declares none — which is every bundle built before compactc 0.38. This base implementation
   * declares none, which is what keeps it optional to override.
   */
  async getArtifactOnchainRuntimeVersion(): Promise<string | undefined> {
    return undefined;
  }

  /**
   * Retrieves the verifier keys produced by `compactc` compiler for the given circuits.
   * @param circuitIds The circuit IDs of the verifier keys to retrieve.
   */
  async getVerifierKeys(circuitIds: K[]): Promise<[K, VerifierKey][]> {
    return Promise.all(
      circuitIds.map(async (id) => {
        const key = await this.getVerifierKey(id);
        return [id, key];
      })
    );
  }

  /**
   * Retrieves all zero-knowledge artifacts produced by `compactc` compiler for the given circuit.
   * @param circuitId The circuit ID of the artifacts to retrieve.
   */
  async get(circuitId: K): Promise<ZKConfig<K>> {
    return {
      circuitId,
      proverKey: await this.getProverKey(circuitId),
      verifierKey: await this.getVerifierKey(circuitId),
      zkir: await this.getZKIR(circuitId)
    };
  }

  asKeyMaterialProvider(): KeyMaterialProvider {
    return this as KeyMaterialProvider;
  }
}
