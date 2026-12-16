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

import { MidnightJsError } from '@midnightntwrk/midnight-js-protocol/errors';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

import { UTILS_ERROR_CATEGORIES, UTILS_ERROR_CODES } from './error-codes';
import { isJsonObject } from './internal/json-object';

/** Directory (relative to a provider's base location) holding the manifest. */
export const ZK_MANIFEST_DIR = 'compiler';
/** File name of the `compactc`-emitted integrity manifest. */
export const ZK_MANIFEST_FILE_NAME = 'contract-manifest.json';

const SUPPORTED_MANIFEST_VERSION = '1';
const SHA256_HEX = /^[0-9a-f]{64}$/;

/**
 * How a provider reacts to a manifest that does not cover an artifact. A digest mismatch always
 * throws (except `off`).
 *
 * - `require`: both a wholly absent manifest and a manifest without an entry for the artifact throw.
 * - `require-if-present`: a wholly absent manifest warns; a manifest that exists must cover the
 *   artifact, so a missing entry throws. `compactc` only began emitting the manifest in 0.33, so
 *   this is the mode for artifacts compiled by a toolchain that never produced one.
 * - `warn`: both cases warn.
 * - `off`: no verification at all.
 */
export type ZkArtifactIntegrityMode = 'require' | 'require-if-present' | 'warn' | 'off';

/** Integrity options shared by both ZK config providers' constructor option bags. */
export interface ZkConfigIntegrityOptions {
  /**
   * Default `'require'` (fail-closed). Trust boundary: without {@link expectedManifestHash} the
   * manifest is loaded from the same base location as the artifacts, so every verifying mode detects
   * corruption (partial deploy, truncation, a stale or wrong artifact set) but NOT an adversary who
   * can rewrite both the artifacts and the co-located manifest. Set {@link expectedManifestHash} to
   * defend against that coordinated substitution.
   */
  readonly verify?: ZkArtifactIntegrityMode;
  /**
   * SHA-256 hex of the manifest file's bytes, pinned by the application at build time. This is the
   * only mode that resists a coordinated swap of the artifacts and their co-located manifest: it
   * anchors the whole chain to a hash the application controls rather than one fetched alongside the
   * artifacts it certifies.
   */
  readonly expectedManifestHash?: string;
  /** Warning sink for `warn` and `require-if-present` modes. Default: `console.warn`. */
  readonly onWarn?: (message: string) => void;
}

/** Thrown when a ZK artifact (or the manifest itself) fails integrity verification. */
export class ZkArtifactIntegrityError extends MidnightJsError {
  readonly code = UTILS_ERROR_CODES.ZK_ARTIFACT_INTEGRITY_FAILED;
  readonly category = UTILS_ERROR_CATEGORIES[UTILS_ERROR_CODES.ZK_ARTIFACT_INTEGRITY_FAILED];

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ZkArtifactIntegrityError';
  }
}

/** A single file entry from the manifest. */
export interface ZkArtifactManifestFile {
  readonly size: number;
  readonly hash: string;
}

/** The parsed manifest: metadata plus files flattened to `"<dir>/<fileName>"` keys. */
export interface ZkArtifactManifest {
  readonly version: string;
  readonly compilerVersion?: string;
  readonly languageVersion?: string;
  readonly runtimeVersion?: string;
  /**
   * The on-chain runtime line the artifact targets (`'4.0'`, `'5.0'`), as a
   * `major.minor` string.
   *
   * This is what identifies the artifact's ledger era once `runtimeVersion`
   * stops doing so: compactc 0.38 declares runtime line `0.23` for ledger 9 and
   * ledger 10 alike, and only this field separates them, because it tracks the
   * on-chain runtime package the artifact imports one-to-one
   * (`4.0` ↔ `compact-runtime-v1` ↔ ledger 9, `5.0` ↔ `compact-runtime-v2` ↔ ledger 10).
   *
   * Absent on bundles built before compactc 0.38, whose `runtimeVersion` is
   * unambiguous anyway.
   */
  readonly onchainRuntimeVersion?: string;
  /**
   * The ZKIR version the artifact's circuits were built as (`'3.2'`, `'4.0'`).
   *
   * Reported, not used to place an era: this is a proving-system version and can
   * move for reasons unrelated to the ledger.
   */
  readonly zkirVersion?: string;
  readonly files: ReadonlyMap<string, ZkArtifactManifestFile>;
}

const asOptionalString = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined;

/** Lowercase hex SHA-256 of the given bytes. */
export const computeSha256Hex = (bytes: Uint8Array): string => bytesToHex(sha256(bytes));

/**
 * Returns the first object key that `json` repeats within one object, comparing keys after JSON
 * string decoding. `json` must already be valid JSON: `JSON.parse` keeps only the last of repeated
 * keys, so the raw text is the only place a duplicate is still visible.
 */
const findDuplicateKey = (json: string): string | undefined => {
  const stack: (Set<string> | null)[] = [];
  let awaitingKey = false;
  let i = 0;
  while (i < json.length) {
    const ch = json[i];
    if (ch === '"') {
      const start = i++;
      while (json[i] !== '"') {
        i += json[i] === '\\' ? 2 : 1;
      }
      i++;
      const top = stack.at(-1);
      if (awaitingKey && top instanceof Set) {
        const key = JSON.parse(json.slice(start, i)) as string;
        if (top.has(key)) return key;
        top.add(key);
      }
      awaitingKey = false;
      continue;
    }
    if (ch === '{') {
      stack.push(new Set());
      awaitingKey = true;
    } else if (ch === '[') {
      stack.push(null);
      awaitingKey = false;
    } else if (ch === '}' || ch === ']') {
      stack.pop();
      awaitingKey = false;
    } else if (ch === ',') {
      awaitingKey = stack.at(-1) instanceof Set;
    } else if (ch === ':') {
      awaitingKey = false;
    }
    i++;
  }
  return undefined;
};

/**
 * Parses a `compactc` `contract-manifest.json`. Asserts `manifest-version === '1'`, flattens exactly
 * one directory level into `"<dir>/<fileName>"` keys (nested sub-directories are ignored), validates
 * each file entry, and throws {@link ZkArtifactIntegrityError} on any structural violation. A
 * key repeated within one object also throws, so a manifest pinned by its hash cannot certify an
 * entry other than the one a reader of its text sees.
 */
export function parseZkArtifactManifest(rawJson: string): ZkArtifactManifest {
  let root: unknown;
  try {
    root = JSON.parse(rawJson);
  } catch (error) {
    throw new ZkArtifactIntegrityError('ZK artifact manifest is not valid JSON', { cause: error });
  }
  const duplicateKey = findDuplicateKey(rawJson);
  if (duplicateKey !== undefined) {
    throw new ZkArtifactIntegrityError(
      `ZK artifact manifest contains a duplicate key ${JSON.stringify(duplicateKey)}; an ambiguous manifest cannot be trusted as an integrity check`
    );
  }
  if (!isJsonObject(root)) {
    throw new ZkArtifactIntegrityError('ZK artifact manifest must be a JSON object');
  }
  if (root['manifest-version'] !== SUPPORTED_MANIFEST_VERSION) {
    throw new ZkArtifactIntegrityError(
      `Unsupported ZK artifact manifest-version: expected ${JSON.stringify(SUPPORTED_MANIFEST_VERSION)}, got ${JSON.stringify(root['manifest-version'])}`
    );
  }

  const files = new Map<string, ZkArtifactManifestFile>();
  for (const [dirName, dirValue] of Object.entries(root)) {
    if (!isJsonObject(dirValue) || dirValue.type !== 'directory') {
      continue;
    }
    for (const [childName, childValue] of Object.entries(dirValue)) {
      if (childName === 'type' || !isJsonObject(childValue) || childValue.type !== 'file') {
        continue; // ignore the `type` discriminator and nested sub-directories (depth > 1)
      }
      const key = `${dirName}/${childName}`;
      if (files.has(key)) {
        throw new ZkArtifactIntegrityError(`Duplicate entry "${key}" in ZK artifact manifest`);
      }
      const { size } = childValue;
      const hash = typeof childValue.hash === 'string' ? childValue.hash.toLowerCase() : undefined;
      if (typeof size !== 'number' || !Number.isInteger(size) || size < 0) {
        throw new ZkArtifactIntegrityError(`ZK artifact manifest entry "${key}" has an invalid size`);
      }
      if (hash === undefined || !SHA256_HEX.test(hash)) {
        throw new ZkArtifactIntegrityError(`ZK artifact manifest entry "${key}" has an invalid sha-256 hash`);
      }
      files.set(key, { size, hash });
    }
  }

  return {
    version: SUPPORTED_MANIFEST_VERSION,
    compilerVersion: asOptionalString(root['compiler-version']),
    languageVersion: asOptionalString(root['language-version']),
    runtimeVersion: asOptionalString(root['runtime-version']),
    onchainRuntimeVersion: asOptionalString(root['onchain-runtime-version']),
    zkirVersion: asOptionalString(root['zkir-version']),
    files
  };
}

/** Verifies raw manifest bytes against a build-time pin. Throws on mismatch. */
export function assertManifestHash(rawBytes: Uint8Array, expectedHash: string): void {
  const actual = computeSha256Hex(rawBytes);
  const expected = expectedHash.toLowerCase();
  if (actual !== expected) {
    throw new ZkArtifactIntegrityError(
      `ZK artifact manifest failed integrity verification: expected sha-256 ${expected}, got ${actual}`
    );
  }
}

const defaultOnWarn = (message: string): void => {
  console.warn(message);
};

/**
 * Verifies one artifact's bytes against the manifest entry for `relativePath`.
 * - `off`: no-op.
 * - no manifest at all: `require` throws, every other mode warns and returns.
 * - manifest present but no entry for the artifact: `require` and `require-if-present` throw,
 *   `warn` warns and returns.
 * - length or digest mismatch: always throws (except `off`). Length is checked first as a cheap
 *   pre-hash guard so a truncated artifact fails with a clear "expected N bytes" error.
 */
export function verifyZkArtifactIntegrity(params: {
  readonly manifest: ZkArtifactManifest | undefined;
  readonly relativePath: string;
  readonly bytes: Uint8Array;
  readonly mode: ZkArtifactIntegrityMode;
  readonly onWarn?: (message: string) => void;
}): void {
  const { manifest, relativePath, bytes, mode } = params;
  if (mode === 'off') {
    return;
  }
  if (manifest === undefined) {
    if (mode === 'require') {
      throw new ZkArtifactIntegrityError(
        `no ZK artifact manifest (${ZK_MANIFEST_DIR}/${ZK_MANIFEST_FILE_NAME}) was found; integrity ` +
          `verification is required. Recompile with a manifest-emitting compactc, or construct the ` +
          `provider with { verify: 'require-if-present' }, { verify: 'warn' } or { verify: 'off' } to ` +
          `opt out.`
      );
    }
    (params.onWarn ?? defaultOnWarn)(
      `midnight-js: no ZK artifact manifest (${ZK_MANIFEST_DIR}/${ZK_MANIFEST_FILE_NAME}) was found; ` +
        `skipping ZK artifact integrity verification for "${relativePath}"`
    );
    return;
  }
  const entry = manifest.files.get(relativePath);
  if (entry === undefined) {
    if (mode === 'warn') {
      (params.onWarn ?? defaultOnWarn)(
        `midnight-js: ZK artifact manifest has no entry for "${relativePath}"; skipping ZK artifact ` +
          `integrity verification for it`
      );
      return;
    }
    throw new ZkArtifactIntegrityError(
      `ZK artifact manifest has no entry for "${relativePath}"; integrity verification is required. ` +
        `The manifest does not certify this artifact, so the artifact set is stale or partial. ` +
        `Construct the provider with { verify: 'warn' } or { verify: 'off' } to opt out.`
    );
  }
  if (bytes.length !== entry.size) {
    throw new ZkArtifactIntegrityError(
      `ZK artifact "${relativePath}" failed integrity verification: expected ${entry.size} bytes, got ${bytes.length}`
    );
  }
  const actual = computeSha256Hex(bytes);
  if (actual !== entry.hash) {
    throw new ZkArtifactIntegrityError(
      `ZK artifact "${relativePath}" failed integrity verification: expected sha-256 ${entry.hash}, got ${actual}`
    );
  }
}
