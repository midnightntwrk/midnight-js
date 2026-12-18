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

/**
 * Re-expressing a ledger 8 contract's operations for ledger 10 — the twin of `v9-operations.test.ts`
 * one fork further on.
 *
 * This is the step that makes keep-state composable at all. A contract deployed before the fork can
 * still be served after it carrying a ledger 8 envelope — by a pinned read, a record, or an indexer
 * older than 4.4.0-rc.6 — and the ledger 10 composer cannot deserialize those bytes. What has to
 * cross the boundary is not the state but the OPERATION REGISTRY the composer looks the circuit's
 * verifier key up in. Here it crosses two forks rather than one.
 */

import { readFileSync } from 'node:fs';

import * as LedgerV8 from '@midnightntwrk/ledger-v8';
import * as LedgerV10 from '@midnightntwrk/ledger-v10';
import { describe, expect, it } from 'vitest';

import { ComposeOptionError } from '../errors';
import { decodeContractStateWith } from '../lib/shared/contract-state';
import { reexpressOperationsForLedger10 } from '../lib/v10/operations';
import { fixturePath } from './fixtures';

/**
 * A real ledger 8 verifier key — the one a pre-fork contract has registered on chain and keeps
 * across both forks. Its own envelope names the ledger 8 key version, which is the fact that makes
 * this fixture the right one: the assertions below turn on ledger 10 accepting it.
 */
const LEDGER8_VERIFIER_KEY = Uint8Array.from(
  readFileSync(fixturePath('twin-contract', 'compiled', 'keys', 'increment.verifier'))
);

/** The envelope ledger 10 writes contract states in. Ledger 8 states carry `[v6]`, ledger 9 `[v8]`. */
const LEDGER10_STATE_TAG = 'midnight:contract-state[v9]:';

const ledger8Operation = (): LedgerV8.ContractOperation => {
  const operation = new LedgerV8.ContractOperation();
  operation.verifierKey = LEDGER8_VERIFIER_KEY;
  return operation;
};

const tagOf = (bytes: Uint8Array): string => Buffer.from(bytes.subarray(0, 64)).toString('ascii');

describe('reexpressOperationsForLedger10', () => {
  it('is handed a genuinely ledger 8 verifier key, which is the premise of the rest', () => {
    // Arrange / Act / Assert: if this fixture ever stopped being a ledger 8 key, every
    // assertion below would still pass while testing nothing about the fork.
    expect(tagOf(LEDGER8_VERIFIER_KEY)).toContain('midnight:verifier-key[v6]:');
  });

  it('emits a ledger 10 contract state, which is the whole reason it exists', () => {
    // Arrange.
    const entryPoints = [{ circuitId: 'increment', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined }];

    // Act.
    const serialized = reexpressOperationsForLedger10(entryPoints);

    // Assert: the ledger 10 composer refuses anything else, so the envelope is the deliverable.
    expect(tagOf(serialized)).toContain(LEDGER10_STATE_TAG);
    expect(() => LedgerV10.ContractState.deserialize(serialized)).not.toThrow();
  });

  it('carries the ledger 8 key through unchanged, so the chain and the prototype agree', () => {
    // Arrange.
    const entryPoints = [{ circuitId: 'increment', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined }];

    // Act.
    const state = LedgerV10.ContractState.deserialize(reexpressOperationsForLedger10(entryPoints));

    // Assert: byte equality, not merely "a key is present". The composer hashes this value into the
    // key location a prover resolves by, so a re-encoded key would point at artifacts that do not
    // exist. That ledger 10 holds a ledger 8 key at all is the upstream half of keep-state.
    expect(state.operation('increment')?.verifierKey).toEqual(LEDGER8_VERIFIER_KEY);
  });

  it('registers every entry point that has a key, not only the first', () => {
    // Arrange.
    const entryPoints = [
      { circuitId: 'increment', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined },
      { circuitId: 'decrement', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined }
    ];

    // Act.
    const state = LedgerV10.ContractState.deserialize(reexpressOperationsForLedger10(entryPoints));

    // Assert: strict set equality, so an entry point silently dropped fails here rather than as an
    // unresolvable circuit much later.
    expect([...state.operations()].map(String).sort()).toEqual(['decrement', 'increment']);
  });

  it('skips a blank slot rather than inventing a key for it', () => {
    // Arrange: a declared entry point whose key the chain does not hold. Carried as `undefined`
    // rather than as empty bytes -- see the fail-closed decoding note on ContractEntryPointPojo.
    const entryPoints = [
      { circuitId: 'increment', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined },
      { circuitId: 'unregistered', verifierKey: undefined, verifierKeyHash: undefined }
    ];

    // Act.
    const state = LedgerV10.ContractState.deserialize(reexpressOperationsForLedger10(entryPoints));

    // Assert: the blank slot stays blank. A caller that goes on to call `unregistered` is refused
    // by the composer, naming that circuit -- which is a better message than anything inventable here.
    expect([...state.operations()].map(String)).toEqual(['increment']);
    expect(state.operation('unregistered')).toBeUndefined();
  });

  it('refuses a registry that would answer for nothing', () => {
    // Arrange: every declared entry point is a blank slot.
    const entryPoints = [{ circuitId: 'unregistered', verifierKey: undefined, verifierKeyHash: undefined }];

    // Act / Assert: refused here rather than handed on, because an empty registry makes the
    // composer's refusal name a circuit when the real fault is that no key was readable at all.
    expect(() => reexpressOperationsForLedger10(entryPoints)).toThrow(ComposeOptionError);
  });

  it('refuses bytes that are not a verifier key, rather than registering them', () => {
    // Arrange: well-formed bytes of the wrong kind. The ledger's own setter validates the tag.
    const notAKey = Uint8Array.from([1, 2, 3, 4]);

    // Act / Assert: fail-closed, and the refusal comes from the ledger rather than from a check
    // restated here -- one that could drift from what the ledger actually accepts.
    expect(() =>
      reexpressOperationsForLedger10([{ circuitId: 'increment', verifierKey: notAKey, verifierKeyHash: undefined }])
    ).toThrow();
  });

  it('registers a byte-declared entry point under its text, because ledger-v8 decodes it to a string', () => {
    // Arrange: the registry is keyed by name, which is safe only because ledger-v8 reads a
    // UTF-8 byte-set entry point back as a string. See "Resolving an entry point to a name" in
    // docs/verifier-keys.md and the `entryPointName` suite in v8-deploy.test.ts.
    const ledger8State = new LedgerV8.ContractState();
    ledger8State.setOperation(new TextEncoder().encode('increment'), ledger8Operation());
    const { entryPoints } = decodeContractStateWith(ledger8State.serialize(), 'v8', LedgerV8);

    // Act.
    const state = LedgerV10.ContractState.deserialize(reexpressOperationsForLedger10(entryPoints));

    // Assert.
    expect([...state.operations()].map(String)).toEqual(['increment']);
    expect(state.operation('increment')?.verifierKey).toEqual(LEDGER8_VERIFIER_KEY);
  });

  it('collapses two entry points whose bytes decode to one name into a single operation', () => {
    // Arrange: invalid UTF-8 is where the string decoding above stops. ledger-v8 hands both back as
    // bytes and both resolve to U+FFFD. A deploy refuses such a pair as 'deploy-ambiguous-circuit';
    // keep-state does not. Pinned as observed, not as intended.
    const ledger8State = new LedgerV8.ContractState();
    ledger8State.setOperation(Uint8Array.of(0xff), ledger8Operation());
    ledger8State.setOperation(Uint8Array.of(0xfe), ledger8Operation());
    const { entryPoints } = decodeContractStateWith(ledger8State.serialize(), 'v8', LedgerV8);

    // Act.
    const state = LedgerV10.ContractState.deserialize(reexpressOperationsForLedger10(entryPoints));

    // Assert.
    expect(entryPoints.map(({ circuitId }) => circuitId)).toEqual(['\uFFFD', '\uFFFD']);
    expect([...state.operations()].map(String)).toEqual(['\uFFFD']);
  });
});
