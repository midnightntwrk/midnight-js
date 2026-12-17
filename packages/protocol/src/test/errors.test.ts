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

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  ComposeFailedError,
  type ComposeOption,
  ComposeOptionError,
  type ComposeStage,
  Ledger8RuntimeInvalidError,
  Ledger8RuntimeMissingError,
  PROTOCOL_ERROR_CODES,
  StateConversionFailedError,
  StateDecodeFailedError,
  StateInconsistentError,
  UnknownLedgerEraError,
  UnknownProtocolVersionError
} from '../errors';
import { LEDGER_ERAS, protocolVersionToLedger } from '../version';

// Every scoped package name the message names, so the assertion can be
// two-directional: a missing name and a leaked extra name both fail.
const packageNamesIn = (message: string): string[] =>
  [...message.matchAll(/@[a-z0-9.-]+\/[a-z0-9.-]+/g)].map(([name]) => name).sort();

describe('PROTOCOL_ERROR_CODES', () => {
  it('is exactly the documented registry of codes', () => {
    expect(PROTOCOL_ERROR_CODES).toEqual({
      UNKNOWN_PROTOCOL_VERSION_READ: 'MIDNIGHT_JS_P_UNKNOWN_PROTOCOL_VERSION_READ',
      UNKNOWN_PROTOCOL_VERSION_CONSTRUCT: 'MIDNIGHT_JS_P_UNKNOWN_PROTOCOL_VERSION_CONSTRUCT',
      LEDGER8_RUNTIME_MISSING: 'MIDNIGHT_JS_P_LEDGER8_RUNTIME_MISSING',
      LEDGER9_RUNTIME_MISSING: 'MIDNIGHT_JS_P_LEDGER9_RUNTIME_MISSING',
      STATE_CONVERSION_FAILED: 'MIDNIGHT_JS_P_STATE_CONVERSION_FAILED',
      COMPOSE_FAILED: 'MIDNIGHT_JS_P_COMPOSE_FAILED',
      COMPOSE_OPTION_INVALID: 'MIDNIGHT_JS_P_COMPOSE_OPTION_INVALID',
      STATE_DECODE_FAILED: 'MIDNIGHT_JS_P_STATE_DECODE_FAILED',
      STATE_INCONSISTENT: 'MIDNIGHT_JS_P_STATE_INCONSISTENT',
      UNKNOWN_LEDGER_ERA: 'MIDNIGHT_JS_P_UNKNOWN_LEDGER_ERA',
      LEDGER8_RUNTIME_INVALID: 'MIDNIGHT_JS_P_LEDGER8_RUNTIME_INVALID',
      PAYLOAD_NOT_A_TRANSACTION: 'MIDNIGHT_JS_P_PAYLOAD_NOT_A_TRANSACTION',
      CONTRACT_EXECUTION_FAILED: 'MIDNIGHT_JS_P_CONTRACT_EXECUTION_FAILED',
      MAINTENANCE_AUTHORITY_MISMATCH: 'MIDNIGHT_JS_P_MAINTENANCE_AUTHORITY_MISMATCH'
    });
  });

  it('is frozen', () => {
    expect(Object.isFrozen(PROTOCOL_ERROR_CODES)).toBe(true);
  });
});

// The alias publish (.github/scripts/publish-packages.mjs) rewrites this repo's
// own `@midnightntwrk/` names to `@midnight-ntwrk/` inside built .js/.d.ts
// files. A scoped package name written as a single literal is exposed to any
// such pack-time rewrite: two names that differ only by scope collapse into one,
// and a hint that names both scopes degrades to naming one twice. The scope
// fragments stay separated from the `/` so no rewrite has anything to match.
describe('resilience to the alias-publish scope rewrite', () => {
  const source = readFileSync(resolve(__dirname, '../errors.ts'), 'utf8');

  it('holds no scoped package literal that the pack-time rewrite would collapse', () => {
    expect(source).not.toMatch(/@midnight-?ntwrk\//);
  });
});

describe('UnknownProtocolVersionError', () => {
  it('is a real Error with a descriptive name and message on the read path', () => {
    const error = new UnknownProtocolVersionError(9_000_000, 'read', 'unknown');

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('UnknownProtocolVersionError');
    expect(error.protocolVersion).toBe(9_000_000);
    expect(error.path).toBe('read');
    expect(error.reason).toBe('unknown');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_READ);
    expect(error.message).toContain('9000000');
    expect(error.message).toContain('read');
  });

  it('carries the construct-path code and mentions every supported era for an unknown version', () => {
    const error = new UnknownProtocolVersionError(4_000_000, 'construct', 'unknown');

    expect(error.path).toBe('construct');
    expect(error.reason).toBe('unknown');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_CONSTRUCT);
    expect(error.message).toContain('Supported eras: v8 (node 1.x), v9 (node 2.x) and v10 (node 3.x). ');
  });

  it('describes a malformed input without the misleading upgrade text', () => {
    const error = new UnknownProtocolVersionError(Number.NaN, 'construct', 'malformed');

    expect(error.reason).toBe('malformed');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_CONSTRUCT);
    expect(error.message).toMatch(/malformed/i);
    expect(error.message).not.toMatch(/upgrade midnight-js/);
  });
});

describe('Ledger8RuntimeMissingError', () => {
  it('carries the LEDGER8_RUNTIME_MISSING code and preserves the cause', () => {
    const cause = new Error('ERR_MODULE_NOT_FOUND');

    const error = new Ledger8RuntimeMissingError('/v8', cause);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('Ledger8RuntimeMissingError');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.LEDGER8_RUNTIME_MISSING);
    expect(error.subpath).toBe('/v8');
    expect(error.cause).toBe(cause);
    expect(error.message).toContain('midnight-js-protocol/v8');
    expect(error.message).toContain('reinstall');
    // Self-reference, so it names no scope: the subpath alone identifies the
    // import under either published scope.
    expect(packageNamesIn(error.message)).toEqual([]);
  });

  // The two chunks pull different ledger 8 dependencies, so a message that
  // names the wrong one sends an operator to an entry point that loaded fine.
  it('names the engine subpath, not the v8 one, when the engine chunk is what failed', () => {
    const error = new Ledger8RuntimeMissingError('/v8/engine', new Error("Cannot find package 'compact-runtime-ledger8'"));

    expect(error.subpath).toBe('/v8/engine');
    expect(error.message).toContain('midnight-js-protocol/v8/engine');
    expect(error.message).not.toMatch(/midnight-js-protocol\/v8(?!\/engine)/);
    expect(packageNamesIn(error.message)).toEqual([]);
  });
});

describe('instanceof', () => {
  it('recognises its own instances on both code paths', () => {
    expect(new UnknownProtocolVersionError(9_000_000, 'read', 'unknown')).toBeInstanceOf(UnknownProtocolVersionError);
    expect(new UnknownProtocolVersionError(9_000_000, 'construct', 'unknown')).toBeInstanceOf(
      UnknownProtocolVersionError
    );
  });

  // `instanceof` is plain prototype identity, so carrying the code is not
  // enough. A caller narrowed by `instanceof` therefore really does have
  // `reason`, `path` and `protocolVersion`. That this still holds across the
  // built bundles -- where a per-entry build would emit a second copy of this
  // module, and a second class -- is covered by dist-error-identity.test.ts.
  it('rejects an error that only carries a matching code', () => {
    const codeOnly = Object.assign(new Error('shaped like one of ours'), {
      code: PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_READ
    });

    expect(codeOnly).not.toBeInstanceOf(UnknownProtocolVersionError);
  });

  it('rejects an error carrying no code at all', () => {
    expect(new Error('no code')).not.toBeInstanceOf(UnknownProtocolVersionError);
  });

  it('rejects a non-Error value carrying a matching code', () => {
    const notAnError = { code: PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_READ, message: 'shaped like an error' };

    expect(notAnError).not.toBeInstanceOf(UnknownProtocolVersionError);
  });

  // Same prototype-identity contract for the v8 loader's rejection: a caller
  // narrowing on it really does have the wrapped `cause`.
  it('recognises Ledger8RuntimeMissingError by prototype, not by its code', () => {
    const real = new Ledger8RuntimeMissingError('/v8', new Error('ERR_MODULE_NOT_FOUND'));
    const codeOnly = Object.assign(new Error('shaped like one of ours'), {
      code: PROTOCOL_ERROR_CODES.LEDGER8_RUNTIME_MISSING
    });

    expect(real).toBeInstanceOf(Ledger8RuntimeMissingError);
    expect(codeOnly).not.toBeInstanceOf(Ledger8RuntimeMissingError);
  });
});

describe('StateConversionFailedError', () => {
  it('carries the STATE_CONVERSION_FAILED code, preserves the cause, and names the failing stage', () => {
    const cause = new Error('tag v8 != v6');

    const error = new StateConversionFailedError('v9 state read', cause);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('StateConversionFailedError');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.STATE_CONVERSION_FAILED);
    expect(error.cause).toBe(cause);
    expect(error.message).toContain('v9 state read');
  });

  it('never includes a hex or byte dump in its own message', () => {
    const cause = new Error('out of range for u64');

    const error = new StateConversionFailedError('state conversion', cause);

    expect(error.message).not.toMatch(/[0-9a-f]{16,}/i);
  });
});

// The era lists in these messages stay literals: importing the era tables into `errors.ts` moves the
// error classes out of `dist/errors.js` (dist-error-identity.test.ts), so this test ties them instead.
describe('supported-era lists in error messages', () => {
  const NODE_MAJORS_TO_PROBE = 100;

  const supportedEraEntries = (): string[] =>
    Array.from({ length: NODE_MAJORS_TO_PROBE }, (_, major) => major).flatMap((major) => {
      try {
        return [`${protocolVersionToLedger(major * 1_000_000)} (node ${major}.x)`];
      } catch (error) {
        if (error instanceof UnknownProtocolVersionError && error.reason === 'unknown') {
          return [];
        }
        throw error;
      }
    });

  it('probes a node-major range that reaches every ledger era', () => {
    const erasWithAMajor = supportedEraEntries().map((entry) => entry.split(' ')[0]);

    expect([...new Set(erasWithAMajor)].sort()).toEqual([...LEDGER_ERAS].sort());
  });

  it.each([
    ['UnknownProtocolVersionError', new UnknownProtocolVersionError(4_000_000, 'construct', 'unknown')],
    ['UnknownLedgerEraError', new UnknownLedgerEraError('v11')]
  ])('%s names exactly the supported eras with their node majors', (_, error) => {
    const named = [...error.message.matchAll(/v\d+ \(node \d+\.x\)/g)].map(([entry]) => entry);

    expect(named.sort()).toEqual(supportedEraEntries().sort());
  });
});

describe('UnknownLedgerEraError', () => {
  it('carries the UNKNOWN_LEDGER_ERA code and names the supported eras', () => {
    // 'v11': the first era AFTER the ones this build binds. It was 'v10' until
    // ledger 10 was bound, and the next era to be bound has to move it on again
    // — an era named here that this build DOES serve makes the test vacuous.
    const error = new UnknownLedgerEraError('v11');

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('UnknownLedgerEraError');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.UNKNOWN_LEDGER_ERA);
    expect(error.message).toContain('Supported eras are v8 (node 1.x), v9 (node 2.x) and v10 (node 3.x); ');
  });

  // The requested value reaches this class from an untyped JS caller, so it is
  // the one input the engine cannot vouch for. It is exposed as a field for
  // programmatic use and deliberately kept out of the message.
  it('exposes the requested version without rendering it in the message', () => {
    const error = new UnknownLedgerEraError('__proto__');

    expect(error.requestedVersion).toBe('__proto__');
    expect(error.message).not.toContain('__proto__');
  });

  it('names the call that read the version when one is given', () => {
    const error = new UnknownLedgerEraError(undefined, 'watchForTxData');

    expect(error.context).toBe('watchForTxData');
    expect(error.message).toContain('watchForTxData');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.UNKNOWN_LEDGER_ERA);
  });

  it.each([undefined, null])('reports a value with no era as an undefined requestedVersion (%s)', (missing) => {
    const error = new UnknownLedgerEraError(missing, 'watchForTxData');

    expect(error.requestedVersion).toBeUndefined();
    expect(error.message).toContain('carried no era');
  });

  it('names the kind of a non-scalar value rather than its contents', () => {
    const error = new UnknownLedgerEraError({ era: 'v9' });

    expect(error.requestedVersion).toBe('object');
  });

  it('gives the protocolVersionToLedger advice only when the caller passed the version', () => {
    const passed = new UnknownLedgerEraError('v10');
    const served = new UnknownLedgerEraError('v10', 'queryContractState');

    expect(passed.message).toContain('protocolVersionToLedger');
    expect(served.message).not.toContain('protocolVersionToLedger');
  });
});

describe('ComposeFailedError', () => {
  it('carries the COMPOSE_FAILED code, the wrap-call stage, and names the circuit id', () => {
    const error = new ComposeFailedError('v9', 'wrap-call', 'increment');

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ComposeFailedError');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.COMPOSE_FAILED);
    expect(error.version).toBe('v9');
    expect(error.stage).toBe('wrap-call');
    expect(error.message).toContain('increment');
    expect(error.message).toMatch(/no registered operation/i);
  });

  it('never includes a hex or byte dump in its own message', () => {
    const error = new ComposeFailedError('v9', 'wrap-call', 'increment');

    expect(error.message).not.toMatch(/[0-9a-f]{16,}/i);
  });

  // The era is a constructor argument, not a fact baked into the text. Both
  // eras must therefore reach the same message with only the era name
  // swapped: an entry that still hardcoded one era would produce two
  // messages differing in more than that one token, or in nothing at all.
  it('names the requested era and otherwise says the same thing for both', () => {
    const v8 = new ComposeFailedError('v8', 'call-operation', 'increment');
    const v9 = new ComposeFailedError('v9', 'call-operation', 'increment');

    expect(v8.version).toBe('v8');
    expect(v9.version).toBe('v9');
    expect(v8.code).toBe(PROTOCOL_ERROR_CODES.COMPOSE_FAILED);
    expect(v9.code).toBe(PROTOCOL_ERROR_CODES.COMPOSE_FAILED);
    expect(v8.name).toBe('ComposeFailedError');
    expect(v9.name).toBe('ComposeFailedError');
    expect(v8.message).not.toBe(v9.message);
    expect(v8.message.replaceAll('v8', 'ERA')).toBe(v9.message.replaceAll('v9', 'ERA'));
  });

  it('carries the deploy-verifier-key stage and names the circuit whose key is missing', () => {
    const error = new ComposeFailedError('v8', 'deploy-verifier-key', 'increment');

    expect(error.stage).toBe('deploy-verifier-key');
    expect(error.circuitId).toBe('increment');
    expect(error.message).toContain('increment');
    expect(error.message).toMatch(/verifier key/i);
    // The facade method a caller actually invokes, not the internal leg it
    // dispatches to: only one of the two is reachable from a consumer.
    expect(error.message).toContain('composeDeployTx');
    expect(error.message).not.toContain('composeLedger8DeployTx');
  });

  it('carries the deploy-unknown-circuit stage and explains that the address would change', () => {
    const error = new ComposeFailedError('v8', 'deploy-unknown-circuit', 'stale');

    expect(error.stage).toBe('deploy-unknown-circuit');
    expect(error.circuitId).toBe('stale');
    expect(error.message).toContain('stale');
    expect(error.message).toMatch(/does not declare/i);
    expect(error.message).toMatch(/address/i);
  });

  it('carries the deploy-ambiguous-circuit stage and explains why the name cannot address the slots', () => {
    const error = new ComposeFailedError('v8', 'deploy-ambiguous-circuit', 'increment');

    expect(error.stage).toBe('deploy-ambiguous-circuit');
    expect(error.circuitId).toBe('increment');
    expect(error.message).toContain('increment');
    expect(error.message).toMatch(/two entry points/i);
    // The remediation has to say this is not a compactc-built shape, or the
    // reader's first move is to re-run the compiler, which cannot help.
    expect(error.message).toMatch(/assembled by hand|not valid UTF-8/i);
  });

  it('carries the deploy-verifier-key-blob stage and preserves the ledger failure on cause', () => {
    const cause = new Error('expected header tag');
    const error = new ComposeFailedError('v8', 'deploy-verifier-key-blob', 'increment', cause);

    expect(error.stage).toBe('deploy-verifier-key-blob');
    expect(error.circuitId).toBe('increment');
    expect(error.cause).toBe(cause);
    expect(error.message).toMatch(/rejected the verifier-key bytes/i);
  });

  it('carries the call-verifier-key stage and points at a constructor-built state', () => {
    const error = new ComposeFailedError('v9', 'call-verifier-key', 'increment');

    expect(error.stage).toBe('call-verifier-key');
    expect(error.circuitId).toBe('increment');
    expect(error.message).toContain('increment');
    expect(error.message).toMatch(/no verifier key/i);
    expect(error.message).toMatch(/constructor/i);
  });

  it('carries no cause for the assertion stages, which wrap nothing', () => {
    expect(new ComposeFailedError('v9', 'wrap-call', 'increment').cause).toBeUndefined();
    expect(new ComposeFailedError('v8', 'deploy-verifier-key', 'increment').cause).toBeUndefined();
  });

  it('carries the call-operation stage and describes the era-native call context', () => {
    const error = new ComposeFailedError('v8', 'call-operation', 'increment');

    expect(error.stage).toBe('call-operation');
    expect(error.circuitId).toBe('increment');
    expect(error.message).toContain('increment');
    expect(error.message).toMatch(/no registered operation/i);
    expect(error.message).toMatch(/v8-native contract state/i);
  });

  // The one stage with no circuit to name: an empty call list is a defect in
  // the request itself, so it is refused before any circuit is looked up.
  it('carries the call-empty stage and explains that a call transaction needs at least one call', () => {
    const error = new ComposeFailedError('v9', 'call-empty', '(none)');

    expect(error.stage).toBe('call-empty');
    expect(error.message).toMatch(/at least one call/i);
    expect(error.cause).toBeUndefined();
  });

  it('carries the call-contract-state stage and preserves the decoder failure on cause', () => {
    const cause = new Error('expected header tag');
    const error = new ComposeFailedError('v9', 'call-contract-state', 'increment', cause);

    expect(error.stage).toBe('call-contract-state');
    expect(error.circuitId).toBe('increment');
    expect(error.cause).toBe(cause);
    expect(error.message).toContain('increment');
    expect(error.message).toMatch(/pre-call state/i);
  });

// One list, keyed by the union itself: a stage added to `ComposeStage` without
// a line here fails to compile, so these suites cannot quietly go on testing a
// narrower set than the type declares. Two hand-written arrays could, and did.
const STAGE_KEYS: Readonly<Record<ComposeStage, true>> = {
  'wrap-call': true,
  'call-empty': true,
  'call-transcript-empty': true,
  'call-partition-context': true,
  'call-partition': true,
  'call-prototype': true,
  'call-dust-payout': true,
  'call-unsupported-payout': true,
  'call-operation': true,
  'call-contract-state': true,
  'call-verifier-key': true,
  'deploy-verifier-key': true,
  'deploy-unknown-circuit': true,
  'deploy-ambiguous-circuit': true,
  'deploy-verifier-key-blob': true,
  'maintenance-update': true
};
const ALL_STAGES = Object.keys(STAGE_KEYS) as ComposeStage[];

  // The message table is a total Record so that a new stage cannot silently
  // ship another stage's text. This is what that buys: every stage produces
  // its own message.
  it('gives every compose stage a distinct message', () => {
    const messages = ALL_STAGES.map((stage) => new ComposeFailedError('v9', stage, 'increment').message);

    expect(new Set(messages).size).toBe(ALL_STAGES.length);
  });

  // Every stage that resolves a circuit names it. `'call-empty'` is excluded
  // deliberately: it is raised before any circuit is known, so a circuit id in
  // its text would be an invention.
  it('names the circuit on every stage that has one', () => {
    const circuitStages = ALL_STAGES.filter((stage) => stage !== 'call-empty');

    const messages = circuitStages.map((stage) => new ComposeFailedError('v9', stage, 'increment').message);

    expect(messages.every((message) => message.includes('increment'))).toBe(true);
  });

  it('never includes a hex or byte dump in a call-operation message', () => {
    const error = new ComposeFailedError('v8', 'call-operation', 'increment');

    expect(error.message).not.toMatch(/[0-9a-f]{16,}/i);
  });
});

// The same discipline for the option union, and for the same reason: the hex
// check below used to iterate a hand-written array, so an option added without
// a message of its own went on being tested as though it had one.
const OPTION_KEYS: Readonly<Record<ComposeOption, true>> = {
  calls: true,
  contractStateBytes: true,
  guaranteedZswapOfferBytes: true,
  ledgerParametersBytes: true,
  networkId: true,
  newSigningKey: true,
  signingKey: true,
  ttl: true,
  verifierKeys: true,
  zswapOffer: true
};
const ALL_OPTIONS = Object.keys(OPTION_KEYS) as ComposeOption[];

describe('ComposeOptionError', () => {
  it('carries the COMPOSE_OPTION_INVALID code and preserves the decoder failure for contractStateBytes', () => {
    const cause = new Error('expected header tag');
    const error = new ComposeOptionError('v8', 'contractStateBytes', cause);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ComposeOptionError');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.COMPOSE_OPTION_INVALID);
    expect(error.version).toBe('v8');
    expect(error.option).toBe('contractStateBytes');
    expect(error.cause).toBe(cause);
    expect(error.message).toMatch(/could not be bridged/i);
  });

  it('names the requested era on the option that has one', () => {
    const v8 = new ComposeOptionError('v8', 'contractStateBytes');
    const v9 = new ComposeOptionError('v9', 'contractStateBytes');

    expect(v8.message).not.toBe(v9.message);
    expect(v8.message.replaceAll('v8', 'ERA')).toBe(v9.message.replaceAll('v9', 'ERA'));
  });

  it('explains why an empty network id is refused rather than passed through', () => {
    const error = new ComposeOptionError('v9', 'networkId');

    expect(error.option).toBe('networkId');
    expect(error.cause).toBeUndefined();
    expect(error.message).toMatch(/empty network id/i);
    expect(error.message).toMatch(/submission/i);
  });

  it('explains that an invalid ttl would be recorded as the epoch', () => {
    const error = new ComposeOptionError('v9', 'ttl');

    expect(error.option).toBe('ttl');
    expect(error.message).toMatch(/time-to-live/i);
    expect(error.message).toMatch(/epoch/i);
  });

  // Ledger 8 composes exactly one call. Refusing a longer list is the
  // difference between the two eras a caller most needs told, since composing
  // only the first entry would look like success.
  it('explains that a call list longer than one is not composable on the era that refuses it', () => {
    const error = new ComposeOptionError('v8', 'calls');

    expect(error.option).toBe('calls');
    expect(error.message).toMatch(/exactly one call/i);
    expect(error.message).toMatch(/drop the rest/i);
  });

  it('explains that a deploy without a verifier-key map cannot register its entry points', () => {
    const error = new ComposeOptionError('v8', 'verifierKeys');

    expect(error.option).toBe('verifierKeys');
    expect(error.message).toMatch(/verifier[- ]key map/i);
    expect(error.message).toMatch(/entry point/i);
  });

  it('preserves the ledger failure when a supplied Zswap offer cannot be read', () => {
    const cause = new Error('expected header tag');
    const error = new ComposeOptionError('v9', 'zswapOffer', cause);

    expect(error.option).toBe('zswapOffer');
    expect(error.cause).toBe(cause);
    expect(error.message).toMatch(/zswap offer/i);
  });

  it('never includes a hex or byte dump in its own message', () => {
    for (const option of ALL_OPTIONS) {
      expect(new ComposeOptionError('v9', option).message).not.toMatch(/[0-9a-f]{16,}/i);
    }
  });

  // The message table is a total Record for the same reason
  // `ComposeFailedError`'s is: a new option must not silently ship another
  // option's text. It was an if-chain whose fallthrough returned the `'ttl'`
  // message, so a seventh option would have told a caller their time-to-live
  // was invalid while `option` named something else entirely.
  it('gives every compose option a distinct message', () => {
    const messages = ALL_OPTIONS.map((option) => new ComposeOptionError('v9', option).message);

    expect(new Set(messages).size).toBe(ALL_OPTIONS.length);
  });

  // Both eras read the offer and report the same fault, so the message differs
  // only in the era it names. It used to say something else entirely on v8 —
  // "this call cannot be composed on this era at all" — which was a refusal of
  // the whole capability, not a diagnosis of the bytes.
  it('diagnoses unreadable Zswap offer bytes the same way on both eras', () => {
    const onLedger8 = new ComposeOptionError('v8', 'zswapOffer').message;
    const onLedger9 = new ComposeOptionError('v9', 'zswapOffer').message;

    expect(onLedger8).toMatch(/could not be read/i);
    expect(onLedger9).toMatch(/could not be read/i);
    expect(onLedger8).toBe(onLedger9.replaceAll('v9', 'v8'));
  });
});

describe('StateDecodeFailedError', () => {
  // The era is what decides which decoder ran, so it is the first thing a
  // reader needs: the same bytes are a valid state on one axis and refuse to
  // decode on the other.
  it('carries the STATE_DECODE_FAILED code, the requested era, and the decoder failure on cause', () => {
    const cause = new Error('expected header tag');
    const error = new StateDecodeFailedError('v9', cause);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('StateDecodeFailedError');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.STATE_DECODE_FAILED);
    expect(error.version).toBe('v9');
    expect(error.cause).toBe(cause);
    expect(error.message).toContain('v9');
  });

  it('never includes a hex or byte dump in its own message', () => {
    const error = new StateDecodeFailedError('v8', new Error('trailing bytes'));

    expect(error.message).not.toMatch(/[0-9a-f]{16,}/i);
  });
});

describe('StateInconsistentError', () => {
  // The bytes were readable, so the remediation StateDecodeFailedError gives --
  // decode them as the other era -- cannot help. A caller that retried on it
  // would loop.
  it('carries its own code, the requested era, and the diagnosis on cause', () => {
    const cause = new Error("contract state declares entry point 'increment' but resolves no operation for it.");
    const error = new StateInconsistentError('v8', cause);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('StateInconsistentError');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.STATE_INCONSISTENT);
    expect(error.version).toBe('v8');
    expect(error.cause).toBe(cause);
    expect(error.message).toContain('v8');
  });

  it('does not send the caller to retry with the other era', () => {
    const error = new StateInconsistentError('v9', new Error('boom'));

    expect(error.message).not.toMatch(/protocolVersionToLedger/);
    expect(error.message).toMatch(/not fix/);
  });

  it('never includes a hex or byte dump in its own message', () => {
    const error = new StateInconsistentError('v9', new Error('boom'));

    expect(error.message).not.toMatch(/[0-9a-f]{16,}/i);
  });
});

describe('Ledger8RuntimeInvalidError', () => {
  // A caller that never passed the pre-fork runtime, or passed one missing the
  // binding, is a distinct fault from bad envelope bytes and has a distinct
  // remediation. It therefore needs its own code: reporting it as
  // STATE_CONVERSION_FAILED points the caller at bytes that are fine.
  it('carries its own code and names the member that was missing', () => {
    const error = new Ledger8RuntimeInvalidError('deserialize');

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('Ledger8RuntimeInvalidError');
    expect(error.code).toBe(PROTOCOL_ERROR_CODES.LEDGER8_RUNTIME_INVALID);
    expect(error.missingMember).toBe('deserialize');
    expect(error.code).not.toBe(PROTOCOL_ERROR_CODES.STATE_CONVERSION_FAILED);
  });

  // `loadLedger8Protocol()` resolves @midnightntwrk/ledger-v8, which exports its own
  // ContractState with a matching `static deserialize` on a second, unrelated
  // WASM instance. A remediation naming it therefore hands the caller a class
  // that satisfies the duck-typed guard and decodes on the wrong copy, so the
  // message must route callers to onchain-runtime-v3 explicitly instead.
  it('names the runtime the caller must supply, not the v8 ledger loader', () => {
    const error = new Ledger8RuntimeInvalidError('deserialize');

    expect(error.message).toContain('onchain-runtime-v3');
    expect(error.message).toMatch(/no accessor/i);
    expect(error.message).not.toMatch(/byte|envelope/i);
    expect(error.message).not.toMatch(/[0-9a-f]{16,}/i);
  });
});

describe('the code every published class carries', () => {
  it('narrows to that class own literal, so a caller switch discriminates on it', () => {
    // The ANNOTATIONS are the assertion: a class whose `code` is declared as the
    // wide `ProtocolErrorCode` alias fails to compile here, and would leave a
    // caller's `switch (error.code)` unable to narrow on it. Checked by
    // `yarn typecheck:tests`; the runtime half below only pins the values.
    const composeFailed: typeof PROTOCOL_ERROR_CODES.COMPOSE_FAILED = new ComposeFailedError(
      'v9',
      'call-empty',
      'increment'
    ).code;
    const composeOption: typeof PROTOCOL_ERROR_CODES.COMPOSE_OPTION_INVALID = new ComposeOptionError('v8', 'ttl').code;
    const stateDecode: typeof PROTOCOL_ERROR_CODES.STATE_DECODE_FAILED = new StateDecodeFailedError(
      'v8',
      new Error('boom')
    ).code;
    const stateInconsistent: typeof PROTOCOL_ERROR_CODES.STATE_INCONSISTENT = new StateInconsistentError(
      'v8',
      new Error('boom')
    ).code;

    expect([composeFailed, composeOption, stateDecode, stateInconsistent]).toEqual([
      PROTOCOL_ERROR_CODES.COMPOSE_FAILED,
      PROTOCOL_ERROR_CODES.COMPOSE_OPTION_INVALID,
      PROTOCOL_ERROR_CODES.STATE_DECODE_FAILED,
      PROTOCOL_ERROR_CODES.STATE_INCONSISTENT
    ]);
  });
});
