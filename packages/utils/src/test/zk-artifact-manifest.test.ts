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

import { describe, expect, it, vi } from 'vitest';

import {
  assertManifestHash,
  computeSha256Hex,
  parseZkArtifactManifest,
  verifyZkArtifactIntegrity,
  ZkArtifactIntegrityError
} from '../zk-artifact-manifest';

const BYTES = new Uint8Array([1, 2, 3]);
// sha-256 of bytes 0x01 0x02 0x03
const BYTES_SHA256 = '039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81';
const OTHER_HASH = 'a'.repeat(64);

const manifestJson = (proverHash: string): string =>
  JSON.stringify({
    'manifest-version': '1',
    'compiler-version': '0.32.108',
    keys: {
      type: 'directory',
      'increment.prover': { type: 'file', size: 3, hash: proverHash }
    },
    zkir: {
      type: 'directory',
      'increment.bzkir': { type: 'file', size: 3, hash: BYTES_SHA256 },
      nested: { type: 'directory', 'deep.bzkir': { type: 'file', size: 3, hash: OTHER_HASH } }
    }
  });

describe('parseZkArtifactManifest', () => {
  it('flattens exactly one directory level into "dir/file" keys with their hashes', () => {
    const manifest = parseZkArtifactManifest(manifestJson(BYTES_SHA256));

    expect(manifest.version).toBe('1');
    expect(manifest.compilerVersion).toBe('0.32.108');
    expect([...manifest.files.keys()].sort()).toEqual(['keys/increment.prover', 'zkir/increment.bzkir'].sort());
    expect(manifest.files.get('keys/increment.prover')?.hash).toBe(BYTES_SHA256);
  });

  // The two fields that tell a ledger 10 artifact from a ledger 9 one: compactc 0.38 declares
  // `runtime-version 0.23.0` in both modes and differs only here. Untested until now, so removing
  // either from the parser left every test in this package AND in `contracts` green.
  it('surfaces the on-chain runtime and zkir lines the manifest records', () => {
    const manifest = parseZkArtifactManifest(
      JSON.stringify({ 'manifest-version': '1', 'onchain-runtime-version': '5.0', 'zkir-version': '4.0' })
    );

    expect(manifest.onchainRuntimeVersion).toBe('5.0');
    expect(manifest.zkirVersion).toBe('4.0');
  });

  // Absent is not an error: every bundle built before compactc 0.38 omits both, and those resolve
  // from `runtime-version` alone.
  it('reports both as absent when the manifest declares neither', () => {
    const manifest = parseZkArtifactManifest(JSON.stringify({ 'manifest-version': '1' }));

    expect(manifest.onchainRuntimeVersion).toBeUndefined();
    expect(manifest.zkirVersion).toBeUndefined();
  });

  it('throws on malformed JSON', () => {
    expect(() => parseZkArtifactManifest('{not json')).toThrow(ZkArtifactIntegrityError);
  });

  it('throws on an unsupported manifest-version', () => {
    expect(() => parseZkArtifactManifest(JSON.stringify({ 'manifest-version': '2' }))).toThrow(
      /manifest-version/
    );
  });

  it('throws on a non-hex or wrong-length hash', () => {
    const bad = JSON.stringify({
      'manifest-version': '1',
      keys: { type: 'directory', 'a.prover': { type: 'file', size: 1, hash: 'XYZ' } }
    });
    expect(() => parseZkArtifactManifest(bad)).toThrow(ZkArtifactIntegrityError);
  });

  it('throws on a non-string hash', () => {
    const bad = JSON.stringify({
      'manifest-version': '1',
      keys: { type: 'directory', 'a.prover': { type: 'file', size: 1, hash: 123 } }
    });
    expect(() => parseZkArtifactManifest(bad)).toThrow(/invalid sha-256 hash/);
  });

  it.each([-1, 1.5, '3'])('throws on an invalid size (%j)', (size) => {
    const bad = JSON.stringify({
      'manifest-version': '1',
      keys: { type: 'directory', 'a.prover': { type: 'file', size, hash: BYTES_SHA256 } }
    });
    expect(() => parseZkArtifactManifest(bad)).toThrow(/invalid size/);
  });

  it.each(['42', '"manifest"', 'null'])('throws when the JSON root is not an object (%s)', (rawJson) => {
    expect(() => parseZkArtifactManifest(rawJson)).toThrow(/must be a JSON object/);
  });

  it('throws on an array root, as the wrong kind of document rather than a version problem', () => {
    // Arrays used to pass the record guard (typeof [] === 'object') and surface as a version error,
    // which named the wrong fault: an array is not a manifest missing its version, it is not a
    // manifest at all. The guard is now shared with the contract-description parser and excludes
    // arrays, so both report the document kind.
    expect(() => parseZkArtifactManifest('[]')).toThrow(/must be a JSON object/);
  });

  it('normalizes uppercase entry hashes to lowercase so verification accepts them', () => {
    const upper = JSON.stringify({
      'manifest-version': '1',
      keys: { type: 'directory', 'increment.prover': { type: 'file', size: BYTES.length, hash: BYTES_SHA256.toUpperCase() } }
    });
    const manifest = parseZkArtifactManifest(upper);
    expect(manifest.files.get('keys/increment.prover')?.hash).toBe(BYTES_SHA256);
    expect(() =>
      verifyZkArtifactIntegrity({ manifest, relativePath: 'keys/increment.prover', bytes: BYTES, mode: 'require' })
    ).not.toThrow();
  });

  it('throws when two directories flatten to the same "dir/file" key', () => {
    const raw = JSON.stringify({
      'manifest-version': '1',
      keys: { type: 'directory', 'a/b.prover': { type: 'file', size: 3, hash: BYTES_SHA256 } },
      'keys/a': { type: 'directory', 'b.prover': { type: 'file', size: 3, hash: OTHER_HASH } }
    });

    expect(() => parseZkArtifactManifest(raw)).toThrow(/Duplicate entry "keys\/a\/b\.prover"/);
  });

  describe('duplicate keys in the raw JSON text', () => {
    const fileEntry = (hash: string): string => `{"type":"file","size":3,"hash":"${hash}"}`;

    it('throws on a duplicated file entry instead of keeping the last hash', () => {
      const raw =
        `{"manifest-version":"1","keys":{"type":"directory",` +
        `"c.verifier":${fileEntry(BYTES_SHA256)},"c.verifier":${fileEntry(OTHER_HASH)}}}`;

      const error = (() => {
        try {
          parseZkArtifactManifest(raw);
        } catch (thrown) {
          return thrown;
        }
      })();

      expect(error).toBeInstanceOf(ZkArtifactIntegrityError);
      expect(error).toHaveProperty('message', expect.stringMatching(/duplicate key "c\.verifier"/));
    });

    it('throws on a hash repeated inside one file entry', () => {
      const raw =
        `{"manifest-version":"1","keys":{"type":"directory",` +
        `"c.verifier":{"type":"file","size":3,"hash":"${BYTES_SHA256}","hash":"${OTHER_HASH}"}}}`;

      expect(() => parseZkArtifactManifest(raw)).toThrow(/duplicate key "hash"/);
    });

    it('throws on a repeated empty key', () => {
      const raw = `{"manifest-version":"1","keys":{"type":"directory"},"":1,"":2}`;

      expect(() => parseZkArtifactManifest(raw)).toThrow(/duplicate key ""/);
    });

    it('throws on a repeated key that contains an escaped quote or backslash', () => {
      const withQuote = JSON.stringify('a"b');
      const withBackslash = JSON.stringify('a\\');

      expect(() => parseZkArtifactManifest(`{"manifest-version":"1",${withQuote}:1,${withQuote}:2}`)).toThrow(
        /duplicate key "a\\"b"/
      );
      expect(() => parseZkArtifactManifest(`{"manifest-version":"1",${withBackslash}:1,${withBackslash}:2}`)).toThrow(
        /duplicate key "a\\\\"/
      );
    });

    it('accepts a key with an escaped quote next to the same key without it', () => {
      const raw = `{"manifest-version":"1",${JSON.stringify('a"')}:1,"a":2}`;

      expect(() => parseZkArtifactManifest(raw)).not.toThrow();
    });

    it('escapes control characters of the repeated key in the error message', () => {
      const raw = `{"manifest-version":"1","a\\nb":1,"a\\nb":2}`;

      expect(() => parseZkArtifactManifest(raw)).toThrow(/duplicate key "a\\nb"/);
    });

    it('throws on a duplicated directory entry', () => {
      const raw =
        `{"manifest-version":"1",` +
        `"keys":{"type":"directory","a.prover":${fileEntry(BYTES_SHA256)}},` +
        `"keys":{"type":"directory","b.prover":${fileEntry(OTHER_HASH)}}}`;
      expect(() => parseZkArtifactManifest(raw)).toThrow(/duplicate key "keys"/);
    });

    it('throws on a duplicated metadata key instead of returning the last value', () => {
      const raw =
        `{"manifest-version":"1","runtime-version":"0.15.0",` +
        `"keys":{"type":"directory"},"runtime-version":"9.9.9"}`;
      expect(() => parseZkArtifactManifest(raw)).toThrow(/duplicate key "runtime-version"/);
    });

    it('throws on a duplicate spelled with a JSON string escape', () => {
      const raw =
        `{"manifest-version":"1","keys":{"type":"directory",` +
        `"clear.verifier":${fileEntry(BYTES_SHA256)},"cle\\u0061r.verifier":${fileEntry(OTHER_HASH)}}}`;
      expect(() => parseZkArtifactManifest(raw)).toThrow(/duplicate key "clear\.verifier"/);
    });

    it('reports malformed JSON as invalid even when it also repeats a key', () => {
      const raw = `{"manifest-version":"1","keys":{},"keys":{}`;

      expect(() => parseZkArtifactManifest(raw)).toThrow(/is not valid JSON/);
    });

    it('accepts the same file name in two different directories', () => {
      const raw =
        `{"manifest-version":"1",` +
        `"keys":{"type":"directory","c.verifier":${fileEntry(BYTES_SHA256)}},` +
        `"zkir":{"type":"directory","c.verifier":${fileEntry(OTHER_HASH)}}}`;

      const manifest = parseZkArtifactManifest(raw);

      expect(manifest.files.get('keys/c.verifier')?.hash).toBe(BYTES_SHA256);
      expect(manifest.files.get('zkir/c.verifier')?.hash).toBe(OTHER_HASH);
    });

    it('does not mistake repeated strings in an array or braces in a string value for keys', () => {
      const raw =
        `{"manifest-version":"1","note":"{\\"keys\\": {\\"keys\\": 1}}",` +
        `"tags":["keys","keys"],"keys":{"type":"directory","a.prover":${fileEntry(BYTES_SHA256)}}}`;
      const manifest = parseZkArtifactManifest(raw);
      expect(manifest.files.get('keys/a.prover')?.hash).toBe(BYTES_SHA256);
    });
  });
});

describe('computeSha256Hex', () => {
  it('returns the lowercase hex sha-256 digest', () => {
    expect(computeSha256Hex(BYTES)).toBe(BYTES_SHA256);
  });

  it('hashes only the view of an offset array, not its backing buffer', () => {
    const backing = new Uint8Array(3 + BYTES.length);
    backing.set(BYTES, 3);
    const view = backing.subarray(3);

    expect(view.byteOffset).toBe(3);
    expect(computeSha256Hex(view)).toBe(BYTES_SHA256);
    expect(computeSha256Hex(new Uint8Array(view.buffer))).not.toBe(BYTES_SHA256);
  });
});

describe('verifyZkArtifactIntegrity', () => {
  const manifest = parseZkArtifactManifest(manifestJson(BYTES_SHA256));

  it('passes silently when the digest matches', () => {
    expect(() =>
      verifyZkArtifactIntegrity({ manifest, relativePath: 'zkir/increment.bzkir', bytes: BYTES, mode: 'require' })
    ).not.toThrow();
  });

  it('throws on a digest mismatch in warn mode', () => {
    const wrong = parseZkArtifactManifest(manifestJson(OTHER_HASH));
    expect(() =>
      verifyZkArtifactIntegrity({ manifest: wrong, relativePath: 'keys/increment.prover', bytes: BYTES, mode: 'warn' })
    ).toThrow(ZkArtifactIntegrityError);
  });

  it('throws on a digest mismatch in require mode', () => {
    const wrong = parseZkArtifactManifest(manifestJson(OTHER_HASH));
    expect(() =>
      verifyZkArtifactIntegrity({ manifest: wrong, relativePath: 'keys/increment.prover', bytes: BYTES, mode: 'require' })
    ).toThrow(ZkArtifactIntegrityError);
  });

  it('warns (does not throw) when the manifest is absent in warn mode', () => {
    const onWarn = vi.fn();
    verifyZkArtifactIntegrity({ manifest: undefined, relativePath: 'keys/increment.prover', bytes: BYTES, mode: 'warn', onWarn });
    expect(onWarn).toHaveBeenCalledOnce();
    expect(onWarn.mock.calls[0][0]).toMatch(/^midnight-js:/);
  });

  it('warns when the manifest is present but the entry is missing', () => {
    const onWarn = vi.fn();
    verifyZkArtifactIntegrity({ manifest, relativePath: 'keys/missing.prover', bytes: BYTES, mode: 'warn', onWarn });
    expect(onWarn).toHaveBeenCalledOnce();
  });

  it('falls back to console.warn when no onWarn callback is supplied', () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      verifyZkArtifactIntegrity({ manifest: undefined, relativePath: 'keys/increment.prover', bytes: BYTES, mode: 'warn' });
      expect(consoleWarn).toHaveBeenCalledOnce();
      expect(consoleWarn.mock.calls[0][0]).toMatch(/^midnight-js:/);
    } finally {
      consoleWarn.mockRestore();
    }
  });

  it('throws when the manifest is absent in require mode', () => {
    expect(() =>
      verifyZkArtifactIntegrity({ manifest: undefined, relativePath: 'keys/increment.prover', bytes: BYTES, mode: 'require' })
    ).toThrow(ZkArtifactIntegrityError);
  });

  it('names the opt-out hatches when it throws for a missing manifest in require mode', () => {
    expect(() =>
      verifyZkArtifactIntegrity({ manifest: undefined, relativePath: 'keys/increment.prover', bytes: BYTES, mode: 'require' })
    ).toThrow(
      /recompile with a manifest-emitting compactc.*verify: 'require-if-present'.*verify: 'warn'.*verify: 'off'/is
    );
  });

  it('rejects an artifact whose length differs from the manifest size before hashing', () => {
    const wrongSize = parseZkArtifactManifest(
      JSON.stringify({
        'manifest-version': '1',
        keys: { type: 'directory', 'increment.prover': { type: 'file', size: BYTES.length + 1, hash: BYTES_SHA256 } }
      })
    );
    expect(() =>
      verifyZkArtifactIntegrity({ manifest: wrongSize, relativePath: 'keys/increment.prover', bytes: BYTES, mode: 'require' })
    ).toThrow(new RegExp(`expected ${BYTES.length + 1} bytes, got ${BYTES.length}`));
  });

  describe('require-if-present mode', () => {
    it('warns and returns when no manifest exists at all', () => {
      const onWarn = vi.fn();

      verifyZkArtifactIntegrity({
        manifest: undefined,
        relativePath: 'keys/increment.prover',
        bytes: BYTES,
        mode: 'require-if-present',
        onWarn
      });

      expect(onWarn).toHaveBeenCalledOnce();
      expect(onWarn.mock.calls[0][0]).toMatch(/^midnight-js:.*keys\/increment\.prover/);
    });

    it('throws when the manifest exists but has no entry for the artifact', () => {
      const onWarn = vi.fn();

      expect(() =>
        verifyZkArtifactIntegrity({
          manifest,
          relativePath: 'keys/missing.prover',
          bytes: BYTES,
          mode: 'require-if-present',
          onWarn
        })
      ).toThrow(ZkArtifactIntegrityError);
      expect(onWarn).not.toHaveBeenCalled();
    });

    it('throws on a digest mismatch', () => {
      const wrong = parseZkArtifactManifest(manifestJson(OTHER_HASH));

      expect(() =>
        verifyZkArtifactIntegrity({
          manifest: wrong,
          relativePath: 'keys/increment.prover',
          bytes: BYTES,
          mode: 'require-if-present'
        })
      ).toThrow(ZkArtifactIntegrityError);
    });

    it('rejects an artifact whose length differs from the manifest size before hashing', () => {
      const wrongSize = parseZkArtifactManifest(
        JSON.stringify({
          'manifest-version': '1',
          keys: { type: 'directory', 'increment.prover': { type: 'file', size: BYTES.length + 1, hash: BYTES_SHA256 } }
        })
      );

      expect(() =>
        verifyZkArtifactIntegrity({
          manifest: wrongSize,
          relativePath: 'keys/increment.prover',
          bytes: BYTES,
          mode: 'require-if-present'
        })
      ).toThrow(new RegExp(`expected ${BYTES.length + 1} bytes, got ${BYTES.length}`));
    });
  });

  it('skips verification entirely in off mode (even on mismatch)', () => {
    const wrong = parseZkArtifactManifest(manifestJson(OTHER_HASH));
    expect(() =>
      verifyZkArtifactIntegrity({ manifest: wrong, relativePath: 'keys/increment.prover', bytes: BYTES, mode: 'off' })
    ).not.toThrow();
  });
});

describe('assertManifestHash', () => {
  it('throws when the manifest bytes do not match the pin', () => {
    expect(() => assertManifestHash(BYTES, OTHER_HASH)).toThrow(ZkArtifactIntegrityError);
  });

  it('passes when the manifest bytes match the pin (case-insensitive)', () => {
    expect(() => assertManifestHash(BYTES, BYTES_SHA256.toUpperCase())).not.toThrow();
  });
});
