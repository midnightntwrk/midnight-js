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
 * Re-expressing a ledger 8 contract's operations for the CURRENT ledger.
 *
 * This is the step that makes keep-state composable at all. A contract deployed before the fork can
 * still be served after it carrying a ledger 8 envelope — by a pinned read, a record, or an indexer
 * older than 4.4.0-rc.6 — and the current composer cannot deserialize those bytes. What has to
 * cross the boundary is not the state but the OPERATION REGISTRY the composer looks the circuit's
 * verifier key up in.
 */

import { readFileSync } from 'node:fs';

import * as LedgerV8 from '@midnightntwrk/ledger-v8';
import * as LedgerV9 from '@midnightntwrk/ledger-v9';
import * as LedgerV10 from '@midnightntwrk/ledger-v10';
import { describe, expect, it } from 'vitest';

import { ComposeOptionError, StateConversionFailedError } from '../errors';
import { decodeContractStateWith } from '../lib/shared/contract-state';
import { rebuildLedger9ExecutableState, reexpressOperationsForLedger9 } from '../lib/v9/operations';
import { fixturePath } from './fixtures';

/** One field element, the smallest primary state a contract can meaningfully carry. */
const FIELD_VALUE: LedgerV10.AlignedValue = {
  value: [new Uint8Array(32).fill(0x01)],
  alignment: [{ tag: 'atom', value: { tag: 'field' } }]
};

/**
 * A real ledger 8 verifier key — the one a pre-fork contract has registered on chain and keeps
 * across the fork. Its own envelope names the ledger 8 key version, which is the fact that makes
 * this fixture the right one: the assertions below turn on the current ledger accepting it.
 */
const LEDGER8_VERIFIER_KEY = Uint8Array.from(
  readFileSync(fixturePath('twin-contract', 'compiled', 'keys', 'increment.verifier'))
);

/** The envelope the CURRENT ledger writes contract states in. Ledger 8 states carry `[v6]`. */
const LEDGER9_STATE_TAG = 'midnight:contract-state[v8]:';

const ledger8Operation = (): LedgerV8.ContractOperation => {
  const operation = new LedgerV8.ContractOperation();
  operation.verifierKey = LEDGER8_VERIFIER_KEY;
  return operation;
};

const tagOf = (bytes: Uint8Array): string => Buffer.from(bytes.subarray(0, 64)).toString('ascii');

describe('reexpressOperationsForLedger9', () => {
  it('is handed a genuinely ledger 8 verifier key, which is the premise of the rest', async () => {
    // Arrange / Act / Assert: if this fixture ever stopped being a ledger 8 key, every
    // assertion below would still pass while testing nothing about the fork.
    expect(tagOf(LEDGER8_VERIFIER_KEY)).toContain('midnight:verifier-key[v6]:');
  });

  it('emits a CURRENT-era contract state, which is the whole reason it exists', async () => {
    // Arrange.
    const entryPoints = [{ circuitId: 'increment', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined }];

    // Act.
    const serialized = await reexpressOperationsForLedger9(entryPoints);

    // Assert: the current composer refuses anything else, so the envelope is the deliverable.
    expect(tagOf(serialized)).toContain(LEDGER9_STATE_TAG);
    expect(() => LedgerV9.ContractState.deserialize(serialized)).not.toThrow();
  });

  it('carries the ledger 8 key through unchanged, so the chain and the prototype agree', async () => {
    // Arrange.
    const entryPoints = [{ circuitId: 'increment', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined }];

    // Act.
    const state = LedgerV9.ContractState.deserialize(await reexpressOperationsForLedger9(entryPoints));

    // Assert: byte equality, not merely "a key is present". The composer hashes this value into the
    // key location a prover resolves by, so a re-encoded key would point at artifacts that do not
    // exist. That the current ledger holds it at all is the upstream half of keep-state.
    expect(state.operation('increment')?.verifierKey).toEqual(LEDGER8_VERIFIER_KEY);
  });

  it('registers every entry point that has a key, not only the first', async () => {
    // Arrange.
    const entryPoints = [
      { circuitId: 'increment', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined },
      { circuitId: 'decrement', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined }
    ];

    // Act.
    const state = LedgerV9.ContractState.deserialize(await reexpressOperationsForLedger9(entryPoints));

    // Assert: strict set equality, so an entry point silently dropped fails here rather than as an
    // unresolvable circuit much later.
    expect([...state.operations()].map(String).sort()).toEqual(['decrement', 'increment']);
  });

  it('skips a blank slot rather than inventing a key for it', async () => {
    // Arrange: a declared entry point whose key the chain does not hold. Carried as `undefined`
    // rather than as empty bytes -- see the fail-closed decoding note on ContractEntryPointPojo.
    const entryPoints = [
      { circuitId: 'increment', verifierKey: LEDGER8_VERIFIER_KEY, verifierKeyHash: undefined },
      { circuitId: 'unregistered', verifierKey: undefined, verifierKeyHash: undefined }
    ];

    // Act.
    const state = LedgerV9.ContractState.deserialize(await reexpressOperationsForLedger9(entryPoints));

    // Assert: the blank slot stays blank. A caller that goes on to call `unregistered` is refused
    // by the composer, naming that circuit -- which is a better message than anything inventable here.
    expect([...state.operations()].map(String)).toEqual(['increment']);
    expect(state.operation('unregistered')).toBeUndefined();
  });

  it('refuses a registry that would answer for nothing', async () => {
    // Arrange: every declared entry point is a blank slot.
    const entryPoints = [{ circuitId: 'unregistered', verifierKey: undefined, verifierKeyHash: undefined }];

    // Act / Assert: refused here rather than handed on, because an empty registry makes the
    // composer's refusal name a circuit when the real fault is that no key was readable at all.
    await expect(reexpressOperationsForLedger9(entryPoints)).rejects.toBeInstanceOf(ComposeOptionError);
  });

  it('refuses bytes that are not a verifier key, rather than registering them', async () => {
    // Arrange: well-formed bytes of the wrong kind. The ledger's own setter validates the tag.
    const notAKey = Uint8Array.from([1, 2, 3, 4]);

    // Act / Assert: fail-closed, and the refusal comes from the ledger rather than from a check
    // restated here -- one that could drift from what the ledger actually accepts.
    await expect(
      reexpressOperationsForLedger9([{ circuitId: 'increment', verifierKey: notAKey, verifierKeyHash: undefined }])
    ).rejects.toThrow();
  });

  it('registers a byte-declared entry point under its text, because ledger-v8 decodes it to a string', async () => {
    // Arrange: the registry is keyed by name, which is safe only because ledger-v8 reads a
    // UTF-8 byte-set entry point back as a string. See "Resolving an entry point to a name" in
    // docs/verifier-keys.md and the `entryPointName` suite in v8-deploy.test.ts.
    const ledger8State = new LedgerV8.ContractState();
    ledger8State.setOperation(new TextEncoder().encode('increment'), ledger8Operation());
    const { entryPoints } = decodeContractStateWith(ledger8State.serialize(), 'v8', LedgerV8);

    // Act.
    const state = LedgerV9.ContractState.deserialize(await reexpressOperationsForLedger9(entryPoints));

    // Assert.
    expect([...state.operations()].map(String)).toEqual(['increment']);
    expect(state.operation('increment')?.verifierKey).toEqual(LEDGER8_VERIFIER_KEY);
  });

  it('collapses two entry points whose bytes decode to one name into a single operation', async () => {
    // Arrange: invalid UTF-8 is where the string decoding above stops. ledger-v8 hands both back as
    // bytes and both resolve to U+FFFD. A deploy refuses such a pair as 'deploy-ambiguous-circuit';
    // keep-state does not. Pinned as observed, not as intended.
    const ledger8State = new LedgerV8.ContractState();
    ledger8State.setOperation(Uint8Array.of(0xff), ledger8Operation());
    ledger8State.setOperation(Uint8Array.of(0xfe), ledger8Operation());
    const { entryPoints } = decodeContractStateWith(ledger8State.serialize(), 'v8', LedgerV8);

    // Act.
    const state = LedgerV9.ContractState.deserialize(await reexpressOperationsForLedger9(entryPoints));

    // Assert.
    expect(entryPoints.map(({ circuitId }) => circuitId)).toEqual(['\uFFFD', '\uFFFD']);
    expect([...state.operations()].map(String)).toEqual(['\uFFFD']);
  });
});

/**
 * Rebuilding the state a ledger 9 circuit EXECUTES against, from state ledger 10 wrote.
 *
 * The companion problem to re-expressing a registry, and the one that makes a ledger 9 artifact
 * callable on a ledger 10 head at all (#1872). After the 9 -> 10 fork the indexer serves a
 * `contract-state[v9]` envelope, and ledger 9 cannot read those bytes: unlike ledger parameters and
 * the zswap chain state, whose tags the two eras SHARE, the contract-state tag is distinct per era.
 * So the state has to be rebuilt in ledger 9's own serialization before the v9 runtime can run a
 * circuit against it.
 */
describe('rebuildLedger9ExecutableState', () => {
  const COLOUR = { tag: 'unshielded', raw: 'ab'.repeat(32) } as const;

  const ledger10Operation = (): LedgerV10.ContractOperation => {
    const operation = new LedgerV10.ContractOperation();
    operation.verifierKey = LEDGER8_VERIFIER_KEY;
    return operation;
  };

  /** A state ledger 10 wrote itself: data, a balance, and one registered entry point. */
  const ledger10State = (options?: { readonly balance?: boolean; readonly keyed?: boolean }): LedgerV10.ContractState => {
    const state = new LedgerV10.ContractState();
    state.data = new LedgerV10.ChargedState(LedgerV10.StateValue.newCell(FIELD_VALUE));
    if (options?.balance !== false) {
      state.balance = new Map([[COLOUR, 1_000n]]);
    }
    state.setOperation('increment', options?.keyed === false ? new LedgerV10.ContractOperation() : ledger10Operation());
    return state;
  };

  const rebuiltFrom = async (state: LedgerV10.ContractState): Promise<LedgerV9.ContractState> =>
    LedgerV9.ContractState.deserialize(
      await rebuildLedger9ExecutableState(decodeContractStateWith(state.serialize(), 'v10', LedgerV10))
    );

  it('keeps callable operations when a different circuit has a ledger 10 verifier key', async () => {
    const state = ledger10State();
    const operation = new LedgerV10.ContractOperation();
    const key = LEDGER8_VERIFIER_KEY.slice();
    key.set(new TextEncoder().encode('midnight:verifier-key[v8]:'));
    operation.verifierKey = key;
    state.setOperation('upgraded', operation);

    const rebuilt = await rebuiltFrom(state);

    expect(rebuilt.operation('increment')?.verifierKey).toEqual(LEDGER8_VERIFIER_KEY);
    expect(rebuilt.operation('upgraded')).toBeUndefined();
  });

  it('is handed a genuinely ledger 10 state, which is the premise of the rest', async () => {
    // Arrange / Act / Assert: if this stopped carrying the v10 envelope the suite would pass
    // while proving nothing about crossing the second fork.
    expect(tagOf(ledger10State().serialize())).toContain('midnight:contract-state[v9]:');
  });

  it('emits a LEDGER 9 state, which a ledger 9 runtime can read and a ledger 10 one cannot', async () => {
    // Act.
    const serialized = await rebuildLedger9ExecutableState(
      decodeContractStateWith(ledger10State().serialize(), 'v10', LedgerV10)
    );

    // Assert both directions: the point is not merely that ledger 9 accepts it, but that the
    // envelope genuinely changed era. One-directional assertions miss a passthrough.
    expect(tagOf(serialized)).toContain(LEDGER9_STATE_TAG);
    expect(() => LedgerV9.ContractState.deserialize(serialized)).not.toThrow();
    expect(() => LedgerV10.ContractState.deserialize(serialized)).toThrow();
  });

  it('carries the DATA across byte for byte, which is what the circuit actually runs against', async () => {
    // Arrange.
    const source = ledger10State();

    // Act.
    const rebuilt = await rebuiltFrom(source);

    // Assert: encoded-value equality, not "some data is present". A circuit executed against a
    // re-encoded state would compute from values the chain does not hold.
    expect(rebuilt.data.state.encode()).toEqual(source.data.state.encode());
  });

  it('carries the balances across, which are not part of the primary state', async () => {
    // Act.
    const rebuilt = await rebuiltFrom(ledger10State());

    // Assert: a dropped balance reads back as zero rather than as an error, so this is pinned
    // rather than left to the data assertion above.
    expect([...rebuilt.balance]).toEqual([[COLOUR, 1_000n]]);
  });

  it('carries the registry across with the key bytes unchanged', async () => {
    // Act.
    const rebuilt = await rebuiltFrom(ledger10State());

    // Assert: byte equality. The key the chain holds is what a prover resolves artifacts by.
    expect([...rebuilt.operations()].map(String)).toEqual(['increment']);
    expect(rebuilt.operation('increment')?.verifierKey).toEqual(LEDGER8_VERIFIER_KEY);
  });

  it('does NOT refuse an all-blank registry, unlike reexpressOperationsForLedger9', async () => {
    // Arrange: a declared entry point the chain holds no key for. For a REGISTRY that is nothing to
    // answer with and is refused; for a state to EXECUTE against it is simply a state.
    const source = ledger10State({ keyed: false });

    // Act.
    const rebuilt = await rebuiltFrom(source);

    // Assert: the difference between the two builders, stated outright so it cannot be "unified"
    // back into one by someone reading only the happy path.
    expect(rebuilt.data.state.encode()).toEqual(source.data.state.encode());
    expect([...rebuilt.operations()]).toEqual([]);
  });

  it('refuses a state carrying no usable balance rather than executing against zero', async () => {
    // Arrange: the pojo shape a caller could assemble by hand, with the balance missing entirely.
    const pojo = decodeContractStateWith(ledger10State().serialize(), 'v10', LedgerV10);

    // Act / Assert: fail-closed. A defaulted empty map would read as a contract holding nothing,
    // which is a wrong answer rather than a refused one.
    await expect(rebuildLedger9ExecutableState({ ...pojo, balance: undefined as never })).rejects.toBeInstanceOf(
      StateConversionFailedError
    );
  });

  it('wraps a runtime refusal as a coded error rather than leaking a bare WASM throw', async () => {
    // Arrange: well-formed bytes of the wrong kind in a key slot. The ledger's own setter
    // validates the tag, and it raises an uncoded error.
    const pojo = decodeContractStateWith(ledger10State().serialize(), 'v10', LedgerV10);
    const withBadKey = {
      ...pojo,
      entryPoints: [{ circuitId: 'increment', verifierKey: Uint8Array.of(1, 2, 3, 4), verifierKeyHash: undefined }]
    };

    // Act.
    let caught: unknown;
    try {
      await rebuildLedger9ExecutableState(withBadKey);
    } catch (error: unknown) {
      caught = error;
    }

    // Assert: coded, and the runtime's own diagnosis preserved on `cause` — which is what tells a
    // bad tag apart from truncated or empty input.
    expect(caught).toBeInstanceOf(StateConversionFailedError);
    expect((caught as StateConversionFailedError).stage).toBe('state conversion');
    expect((caught as StateConversionFailedError).cause).toBeDefined();
  });

  it('does not carry the maintenance authority, because the pojo never recorded one', async () => {
    // Arrange: an authority the rebuild could NOT produce by accident. A default-vs-default
    // comparison would pass whether or not the authority crossed, and prove nothing.
    const source = ledger10State();
    source.maintenanceAuthority = new LedgerV10.ContractMaintenanceAuthority([], 0, 7n);
    expect(source.maintenanceAuthority.counter).toBe(7n);

    // Act.
    const rebuilt = await rebuiltFrom(source);

    // Assert: pinned as a documented limit rather than discovered later by a maintenance path
    // picking this state up. It is for EXECUTING a circuit, never for signing an update.
    expect(rebuilt.maintenanceAuthority.counter).toBe(0n);
  });
});
