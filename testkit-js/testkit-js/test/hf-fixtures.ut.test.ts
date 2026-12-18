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

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ContractState as Ledger8ContractState } from '@midnightntwrk/ledger-v8';
import { ContractState as Ledger9ContractState } from '@midnightntwrk/ledger-v9';
import { ContractState as Ledger10ContractState } from '@midnightntwrk/ledger-v10';

// The fixture bytes reach the ledgers through the package's own accessor, not
// through a local reader: its whole-hex check is what stops a truncated decode
// from being mistaken for a valid but different state, and running the goldens
// through it is what proves the shipped accessor works against a real ledger.
import { HF_FIXTURE_NAMES, type HfFixtureName, hfFixturePath, hfFixturesManifest, readHfFixture } from '../src/fixtures-hf';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = resolve(HERE, '../src/fixtures/hf');

const readHexFixture = (name: HfFixtureName): Uint8Array => readHfFixture(name);

interface ManifestShape {
  readonly fixtures: Record<string, unknown>;
}

const isManifestShape = (value: unknown): value is ManifestShape => {
  if (typeof value !== 'object' || value === null || !('fixtures' in value)) {
    return false;
  }
  const { fixtures } = value;
  return typeof fixtures === 'object' && fixtures !== null;
};

const EXPECTED_FIXTURE_NAMES: readonly HfFixtureName[] = [
  'state-v8.hex',
  'state-v8-v6-envelope.hex',
  'state-migrated-v9.hex',
  'state-migrated-v9-merkle.hex',
  'state-tampered-keyset-v8to9.hex',
  'state-tampered-keyset-v9to8.hex',
  'state-tampered-bytes.hex',
  'state-both-keys.hex',
  'state-co-v2-only-foreign.hex',
  'state-reexpressed-v10.hex'
];

// Expected per fixtures.json, asserted explicitly here so drift between the
// two is caught by CI rather than discovered later.
const EXPECTED_PROTOCOL_VERSIONS: Record<HfFixtureName, number | null> = {
  'state-v8.hex': 1000000,
  'state-v8-v6-envelope.hex': 1000000,
  'state-migrated-v9.hex': 2000000,
  'state-migrated-v9-merkle.hex': 2000000,
  'state-tampered-keyset-v8to9.hex': 2000000,
  'state-tampered-keyset-v9to8.hex': 1000000,
  'state-tampered-bytes.hex': 2000000,
  'state-both-keys.hex': null,
  'state-co-v2-only-foreign.hex': 2000000,
  'state-reexpressed-v10.hex': 3000000
};

describe('[Unit tests] hard-fork fixtures', () => {
  it('exposes exactly the ten fixtures this suite expects', () => {
    expect([...HF_FIXTURE_NAMES].sort()).toEqual([...EXPECTED_FIXTURE_NAMES].sort());
  });

  it('every .hex file on disk is listed in fixtures.json, and vice versa', () => {
    const declared: unknown = JSON.parse(readFileSync(hfFixturePath('fixtures.json'), 'utf8'));
    if (!isManifestShape(declared)) {
      throw new Error('fixtures.json does not declare a "fixtures" object');
    }
    const onDisk = readdirSync(FIXTURES_DIR)
      .filter((entry) => entry.endsWith('.hex'))
      .sort();

    expect(onDisk).toEqual(Object.keys(declared.fixtures).sort());
  });

  it('every fixture carries the protocolVersion recorded in fixtures.json (including the null on state-both-keys.hex)', () => {
    const actual = Object.fromEntries(
      Object.entries(hfFixturesManifest).map(([name, entry]) => [name, entry.protocolVersion])
    );

    expect(actual).toEqual(EXPECTED_PROTOCOL_VERSIONS);
  });

  describe.each(EXPECTED_FIXTURE_NAMES)('%s', (name) => {
    it('exists on disk and parses as hex', () => {
      const text = readFileSync(hfFixturePath(name), 'utf8').trim();

      expect(text.length).toBeGreaterThan(0);
      expect(text.length % 2).toBe(0);
      expect(text).toMatch(/^[0-9a-f]+$/);
    });
  });

  describe('golden and synthetic fixtures deserialize with their intended ledger', () => {
    it('state-v8.hex deserializes with ledger-v8', () => {
      const bytes = readHexFixture('state-v8.hex');

      expect(() => Ledger8ContractState.deserialize(bytes)).not.toThrow();
    });

    it('state-v8-v6-envelope.hex deserializes with ledger-v8', () => {
      const bytes = readHexFixture('state-v8-v6-envelope.hex');

      expect(() => Ledger8ContractState.deserialize(bytes)).not.toThrow();
    });

    it('state-migrated-v9.hex deserializes with ledger-v9', () => {
      const bytes = readHexFixture('state-migrated-v9.hex');

      expect(() => Ledger9ContractState.deserialize(bytes)).not.toThrow();
    });

    it('state-migrated-v9-merkle.hex deserializes with ledger-v9', () => {
      const bytes = readHexFixture('state-migrated-v9-merkle.hex');

      const state = Ledger9ContractState.deserialize(bytes);
      const tree = state.data.state.asBoundedMerkleTree();

      expect(tree).toBeDefined();
      expect(tree?.root()).toBeDefined();
    });

    it('state-reexpressed-v10.hex deserializes with ledger-v10, declaring the golden entry points', () => {
      const bytes = readHexFixture('state-reexpressed-v10.hex');

      const state = Ledger10ContractState.deserialize(bytes);

      expect([...state.operations()].map(String).sort()).toEqual(['post', 'takeDown']);
    });
  });

  describe('state-reexpressed-v10.hex: the ledger 8 golden registry, re-expressed for ledger 10', () => {
    // The property the fixture exists for. The keys are minted before either fork and travel
    // unchanged, which is what keeps a pre-fork contract callable two forks on; a re-encoded key
    // would resolve to prover artifacts that do not exist.
    it('holds the golden verifier keys byte for byte', () => {
      const golden = Ledger8ContractState.deserialize(readHexFixture('state-v8-v6-envelope.hex'));
      const reexpressed = Ledger10ContractState.deserialize(readHexFixture('state-reexpressed-v10.hex'));

      for (const entryPoint of golden.operations()) {
        expect(reexpressed.operation(entryPoint)?.verifierKey).toEqual(golden.operation(entryPoint)?.verifierKey);
      }
    });

    // Fail-closed in both directions, as everywhere else in this matrix: ledger 10 gave the
    // contract state its own tag, so neither older decoder adopts these bytes.
    it('is refused by ledger-v8 and ledger-v9', () => {
      const bytes = readHexFixture('state-reexpressed-v10.hex');

      expect(() => Ledger8ContractState.deserialize(bytes)).toThrow();
      expect(() => Ledger9ContractState.deserialize(bytes)).toThrow();
    });

    // The fixture is NOT a migration, and this is what keeps that claim honest: it carries the
    // golden's operations, not its ledger data. A real ledger-9 -> 10 migration would carry both.
    it('carries no ledger data, which is what tells it apart from a real migration', () => {
      const state = Ledger10ContractState.deserialize(readHexFixture('state-reexpressed-v10.hex'));

      expect(state.data.state.type()).toBe('null');
    });
  });

  describe('state-co-v2-only-foreign.hex (mis-dispatch): a decodable state, with a foreign key inside', () => {
    it('deserializes cleanly as a ContractState on ledger-v9 (shape-positive, not a decode failure)', () => {
      const bytes = readHexFixture('state-co-v2-only-foreign.hex');

      expect(() => Ledger9ContractState.deserialize(bytes)).not.toThrow();
    });

    it('registers an "increment" operation whose verifier key is genuinely foreign to the twin contract', () => {
      const bytes = readHexFixture('state-co-v2-only-foreign.hex');
      const state = Ledger9ContractState.deserialize(bytes);

      const operation = state.operation('increment');
      expect(operation).toBeDefined();

      const twinKey = readFileSync(hfFixturePath('twin-contract/compiled/keys/increment.verifier'));
      expect(Buffer.from(operation!.verifierKey).equals(twinKey)).toBe(false);
    });

    it('is not a valid v8-era ContractState (this fixture is v9-era only)', () => {
      const bytes = readHexFixture('state-co-v2-only-foreign.hex');

      expect(() => Ledger8ContractState.deserialize(bytes)).toThrow();
    });
  });

  describe('tampered fixtures fail closed on both ledger eras', () => {
    const tamperedNames = HF_FIXTURE_NAMES.filter((name) => hfFixturesManifest[name].status === 'tampered');

    it('covers all four documented tampered fixtures', () => {
      expect(tamperedNames.sort()).toEqual(
        ['state-tampered-keyset-v8to9.hex', 'state-tampered-keyset-v9to8.hex', 'state-tampered-bytes.hex', 'state-both-keys.hex'].sort()
      );
    });

    describe.each(tamperedNames)('%s', (name) => {
      it('is rejected by ledger-v8 AND ledger-v9 (no silent mis-dispatch)', () => {
        const bytes = readHexFixture(name);

        expect(() => Ledger8ContractState.deserialize(bytes)).toThrow();
        expect(() => Ledger9ContractState.deserialize(bytes)).toThrow();
      });
    });
  });

  it('state-v8.hex and state-v8-v6-envelope.hex are byte-identical (the ledger-v8 bridge is a no-op on this input)', () => {
    expect(readHexFixture('state-v8.hex')).toEqual(readHexFixture('state-v8-v6-envelope.hex'));
  });
});
