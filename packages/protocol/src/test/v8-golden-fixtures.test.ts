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


import * as ocrt3 from '@midnight-ntwrk/onchain-runtime-v3';
import * as ledgerV9 from '@midnightntwrk/ledger-v9';
import { describe, expect, it } from 'vitest';

import {
  Ledger8RuntimeInvalidError,
  PROTOCOL_ERROR_CODES,
  StateConversionFailedError,
  UnknownLedgerEraError
} from '../errors';
import {
  extractEncodedStateValue,
  extractLedger9EncodedStateValue,
  type RetainedContractStates
} from '../lib/era/envelope';

// The retained eras' readers, injected rather than imported by the module under test: both eras'
// WASM is lazily loaded in the build, and a test is free to import it directly.
const RETAINED_STATES: RetainedContractStates = { v8: ocrt3.ContractState, v9: ledgerV9.ContractState };
const LEDGER9_CONTRACT_STATE = ledgerV9.ContractState;
import { structurallyEqual } from '../lib/v8/executable';
import { readHexFixture } from './fixtures';

// The engine's own retired suite (v8-down-convert.test.ts) built its envelopes
// in-process, so it never touches these files. What it cannot prove is what
// this suite exists for: that a *real* migrated on-chain state down-converts
// to data byte-identical with its pre-migration form, and that the deliberately
// tampered envelopes fail closed. Only committed goldens minted from the real
// ledgers can establish that.
//
// The fixtures are read by path rather than through testkit-js's typed
// accessor because testkit-js depends on midnight-js-protocol — a devDependency
// back would close a workspace cycle.

/**
 * Reads a hex fixture, failing if the file did not decode in full.
 * `Buffer.from(_, 'hex')` stops silently at the first non-hex character, so
 * without this length check a truncated or corrupted golden would still make
 * every negative test below pass — for the wrong reason.
 */

describe('reading a real migrated state', () => {
  // These used to run through `downConvertForExecution`, which decoded the
  // extracted state and re-encoded it. That function is gone with the
  // hand-maintained execution layer, but the round trip it ran did not go with
  // it: `decodeExecutableStateValue` (`lib/v8/executable.ts`) still refuses a
  // state that decodes without re-encoding to its source. What the fixtures
  // pin is the property that comparison exists to protect -- that both
  // envelopes carry the SAME primary state.
  it('reads a migrated post-fork envelope to the pre-migration v8 state', () => {
    const ledger9Encoded = extractEncodedStateValue(readHexFixture('state-migrated-v9.hex'), 'v9', RETAINED_STATES);
    const ledger8Encoded = extractEncodedStateValue(readHexFixture('state-v8.hex'), 'v8', RETAINED_STATES);

    expect(ledger9Encoded).toEqual(ledger8Encoded);
  });

  // The CROSS-CODEC round trip, on real committed migrated states. This is the
  // comparison `decodeExecutableStateValue` (`lib/v8/executable.ts`) runs on
  // EVERY ledger 8 call, and in production it is cross-codec by
  // construction: a migrated contract's state is encoded by ledger-v9 and
  // decoded by compact-runtime 0.16. The rows above compare two extractions
  // without decoding either, and the executable suite drives freshly built
  // counter states, so neither reaches this property. If the two codecs
  // disagreed on any real migrated shape, every call on every migrated contract
  // would fail closed with `StateConversionFailedError` and both suites stay green.
  it.each(['state-migrated-v9.hex', 'state-migrated-v9-merkle.hex'])(
    'decodes %s with the ledger 8 runtime and re-encodes it to the same bytes',
    (fixture) => {
      // Arrange. Extracted by the era that WROTE it, as the pipeline does.
      const ledger9Encoded = extractEncodedStateValue(readHexFixture(fixture), 'v9', RETAINED_STATES);

      // Act. Decoded by the ledger 8 runtime, which is the other codec.
      const decoded = ocrt3.StateValue.decode(ledger9Encoded);

      // Assert.
      expect(structurallyEqual(decoded.encode(), ledger9Encoded)).toBe(true);
    }
  );

  it('reads the pre-fork tag-v6 envelope to the same state the post-fork envelope carries', () => {
    const fromLedger8 = extractEncodedStateValue(readHexFixture('state-v8-v6-envelope.hex'), 'v8', RETAINED_STATES);
    const fromLedger9 = extractEncodedStateValue(readHexFixture('state-migrated-v9.hex'), 'v9', RETAINED_STATES);

    expect(fromLedger8).toEqual(fromLedger9);
  });
});

// The two guards `extractEncodedStateValue` runs BEFORE it decodes anything.
// They were covered by the retired down-convert suite; a decoder reached with
// either precondition unmet reads the wrong bytes with the wrong era's reader,
// which is the failure the envelope layer exists to make impossible.
describe('the envelope reader refuses before it decodes', () => {
  it('refuses a ledger era it has no decoder for, naming the value it was given', () => {
    expect(() =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the caller this guards is an untyped JavaScript one
      extractEncodedStateValue(readHexFixture('state-v8.hex'), 'v7' as any, RETAINED_STATES)
    ).toThrow(UnknownLedgerEraError);
  });

  it('refuses a ledger 8 runtime that cannot deserialize, naming the missing binding', () => {
    // A runtime object assembled by hand rather than taken from the one copy
    // the caller already loaded -- the substitution this guard exists to catch.
    const withoutDeserialize = {} as typeof ocrt3.ContractState;

    let caught: unknown;
    try {
      extractEncodedStateValue(readHexFixture('state-v8.hex'), 'v8', { ...RETAINED_STATES, v8: withoutDeserialize });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Ledger8RuntimeInvalidError);
    expect((caught as Ledger8RuntimeInvalidError).missingMember).toBe('ContractState.deserialize');
  });
});

describe('tampered goldens', () => {
  it('rejects an envelope whose bytes were corrupted', () => {
    expect(() =>
      extractEncodedStateValue(readHexFixture('state-tampered-bytes.hex'), 'v9', RETAINED_STATES)
    ).toThrowError(expect.objectContaining({ code: PROTOCOL_ERROR_CODES.STATE_CONVERSION_FAILED }));
  });

  it('never leaks a raw hex/byte dump when it rejects one', () => {
    try {
      extractEncodedStateValue(readHexFixture('state-tampered-bytes.hex'), 'v9', RETAINED_STATES);
      expect.unreachable('extraction of tampered bytes must throw');
    } catch (error) {
      expect(error).toBeInstanceOf(StateConversionFailedError);
      expect((error as StateConversionFailedError).message).not.toMatch(/[0-9a-f]{16,}/i);
    }
  });

  // These two carry an envelope tag deliberately flipped to the *other* ledger
  // version's tag (fixtures/hf/README.md, "Tampered fixtures"). Each must fail
  // when read with the version its tag now falsely claims.
  it.each([
    { fixture: 'state-tampered-keyset-v8to9.hex', version: 'v9' as const },
    { fixture: 'state-tampered-keyset-v9to8.hex', version: 'v8' as const }
  ])('rejects $fixture read as $version', ({ fixture, version }) => {
    expect(() => extractEncodedStateValue(readHexFixture(fixture), version, RETAINED_STATES)).toThrowError(
      expect.objectContaining({ code: PROTOCOL_ERROR_CODES.STATE_CONVERSION_FAILED })
    );
  });
});

// The dispatching `extractEncodedStateValue` requires the pre-fork
// `ContractState` for EVERY version, deliberately — a v9 caller that drifted
// into a v8 read would otherwise have no runtime to reach for. That makes the
// v9 read unavailable to anything that has not already paid for the pre-fork
// WASM. The standalone decoder is the same read without that requirement.
describe('extractLedger9EncodedStateValue', () => {
  it('reads a real migrated envelope to exactly what the dispatching entry produces', () => {
    const raw = readHexFixture('state-migrated-v9.hex');

    expect(extractLedger9EncodedStateValue(raw, LEDGER9_CONTRACT_STATE)).toEqual(extractEncodedStateValue(raw, 'v9', RETAINED_STATES));
  });

  it('rejects a corrupted envelope with the same code and stage the dispatching entry reports', () => {
    let caught: unknown;
    try {
      extractLedger9EncodedStateValue(readHexFixture('state-tampered-bytes.hex'), LEDGER9_CONTRACT_STATE);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(StateConversionFailedError);
    const failure = caught as StateConversionFailedError;
    expect(failure.code).toBe(PROTOCOL_ERROR_CODES.STATE_CONVERSION_FAILED);
    expect(failure.stage).toBe('v9 state read');
  });

  // The dispatching entry delegates to this function rather than duplicating
  // the decode, so its own try/catch would wrap an already-wrapped failure —
  // burying the runtime's diagnosis one level deeper on every read.
  it('is not double-wrapped when reached through the dispatching entry', () => {
    let caught: unknown;
    try {
      extractEncodedStateValue(readHexFixture('state-tampered-bytes.hex'), 'v9', RETAINED_STATES);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(StateConversionFailedError);
    expect((caught as StateConversionFailedError).cause).not.toBeInstanceOf(StateConversionFailedError);
  });
});
