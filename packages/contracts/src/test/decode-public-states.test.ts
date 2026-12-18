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

import { UnknownLedgerEraError } from '@midnightntwrk/midnight-js-protocol';
import { ContractState as ContractState9 } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { ContractState as ContractState10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import { LEDGER_STATE_TAGS, type LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import {
  InvalidSerializedStateError,
  type PublicStatesRead,
  SerializedContractState,
  SerializedLedgerParameters,
  SerializedZswapChainState
} from '@midnightntwrk/midnight-js-types';
import type * as MidnightJsUtils from '@midnightntwrk/midnight-js-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EraMismatchError, PublicStatesEraMismatchError } from '../errors';
import { decodeLedger9PublicStates, decodeLedger10PublicStates } from '../internal/era';
import { createMockContractAddress, publicStatesReadStub } from './test-mocks';

const decode = vi.hoisted(() => ({
  deserializeLedger9CompactContractState: vi.fn(),
  deserializeLedger9ZswapChainState: vi.fn(),
  deserializeLedger9Parameters: vi.fn(),
  deserializeLedger10CompactContractState: vi.fn(),
  deserializeLedger10ZswapChainState: vi.fn(),
  deserializeLedger10Parameters: vi.fn()
}));

vi.mock('@midnightntwrk/midnight-js-utils', async (importOriginal) => ({
  ...(await importOriginal<typeof MidnightJsUtils>()),
  ...decode
}));

const contractAddress = createMockContractAddress();
const CALLER = { caller: '@midnightntwrk/midnight-js-contracts:createUnprovenCallTx' };

const tagged = (era: LedgerEra, kind: keyof typeof LEDGER_STATE_TAGS, body: string): Uint8Array =>
  new TextEncoder().encode(`${LEDGER_STATE_TAGS[kind][era]}:${body}`);

const ledger9Read = (): PublicStatesRead => ({
  protocolVersion: 2_000_000,
  contractState: SerializedContractState.fromBytes('v9', tagged('v9', 'ContractState', 'state')),
  ledgerParameters: SerializedLedgerParameters.fromBytes('v9', tagged('v9', 'LedgerParameters', 'parameters')),
  zswapChainState: SerializedZswapChainState.fromBytes('v9', tagged('v9', 'ZswapChainState', 'zswap'))
});

const ledger10Read = (): PublicStatesRead => ({
  protocolVersion: 3_000_000,
  contractState: SerializedContractState.fromBytes('v10', tagged('v10', 'ContractState', 'state')),
  ledgerParameters: SerializedLedgerParameters.fromBytes('v10', tagged('v10', 'LedgerParameters', 'parameters')),
  zswapChainState: SerializedZswapChainState.fromBytes('v10', tagged('v10', 'ZswapChainState', 'zswap'))
});

const rejectionOf = (act: () => unknown): unknown => {
  try {
    act();
  } catch (error: unknown) {
    return error;
  }
  throw new Error('expected the call to throw');
};

// `decodeLedger9PublicStates` is async: a v10 state is rebuilt for the ledger 9 runtime, which
// loads the lazily acquired ledgers. Every refusal below is therefore a REJECTION.
const asyncRejectionOf = async (act: () => Promise<unknown>): Promise<unknown> => {
  try {
    await act();
  } catch (error: unknown) {
    return error;
  }
  throw new Error('expected the call to reject');
};

// What a serialized state made by a second installed copy of the types package looks like to this copy:
// the same fields and methods, without this copy's private field.
const fromAnotherTypesCopy = (state: { readonly era: LedgerEra; serialize(): Uint8Array }) => ({
  era: state.era,
  serialize: () => state.serialize(),
  deserialize: () => {
    throw new Error('not called: the state is rebuilt from its bytes first');
  }
});

describe('decodeLedger9PublicStates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    decode.deserializeLedger9CompactContractState.mockReturnValue('contract state');
    decode.deserializeLedger9Parameters.mockReturnValue('ledger parameters');
    decode.deserializeLedger9ZswapChainState.mockReturnValue('zswap chain state');
  });

  it('decodes each state from its own bytes and names the operation as the caller', async () => {
    const read = ledger9Read();

    const { states, composeTarget } = await decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx');

    expect(states).toEqual({
      contractState: 'contract state',
      ledgerParameters: 'ledger parameters',
      zswapChainState: 'zswap chain state'
    });
    // The era the CHAIN wrote the states in, which is where the call composes -- the one fact the
    // decoded states cannot carry, because all three are ledger 9 objects by then.
    expect(composeTarget).toEqual({ era: 'v9', ledgerParametersBytes: read.ledgerParameters.serialize() });
    expect(decode.deserializeLedger9CompactContractState).toHaveBeenCalledWith(read.contractState.serialize(), CALLER);
    expect(decode.deserializeLedger9Parameters).toHaveBeenCalledWith(read.ledgerParameters.serialize(), CALLER);
    expect(decode.deserializeLedger9ZswapChainState).toHaveBeenCalledWith(read.zswapChainState.serialize(), CALLER);
  });

  it('refuses a contract state written by the v8 ledger', async () => {
    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(publicStatesReadStub('v8'), contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(EraMismatchError);
    expect(error).toMatchObject({ reason: 'ledger8-contract-state-unsupported', code: 'MIDNIGHT_JS_C_ERA_MISMATCH' });
    expect((error as EraMismatchError).message).toContain(contractAddress);
  });

  it('refuses a record whose contract state is not a serialized state, the shape of a pre-5.0.0 provider', async () => {
    const preFiveRecord = { ...ledger9Read(), contractState: { version: 'v9', state: new Uint8Array() } };

    // @ts-expect-error the contract state is the shape a pre-5.0.0 provider served
    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(preFiveRecord, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(UnknownLedgerEraError);
    expect(error).toMatchObject({
      code: 'MIDNIGHT_JS_P_UNKNOWN_LEDGER_ERA',
      category: 'ENVIRONMENT',
      requestedVersion: undefined,
      context: 'queryZSwapAndContractState'
    });
    expect((error as UnknownLedgerEraError).message).toContain('pre-5.0.0 provider');
  });

  it.each(['ledgerParameters', 'zswapChainState'] as const)(
    'refuses %s written by another era than the contract state, before decoding anything',
    async (field) => {
      const ledger8Field = {
        ledgerParameters: SerializedLedgerParameters.fromBytes('v8', tagged('v8', 'LedgerParameters', 'parameters')),
        zswapChainState: SerializedZswapChainState.fromBytes('v8', tagged('v8', 'ZswapChainState', 'zswap'))
      }[field];
      const read = { ...ledger9Read(), [field]: ledger8Field };

      const error = await asyncRejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

      expect(error).toBeInstanceOf(PublicStatesEraMismatchError);
      expect(error).toMatchObject({
        code: 'MIDNIGHT_JS_C_PUBLIC_STATES_ERA_MISMATCH',
        contractAddress,
        field,
        expected: 'v9',
        received: 'v8'
      });
      expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
    }
  );

  it('refuses a record served without its ledger parameters', async () => {
    const { ledgerParameters: _omitted, ...withoutParameters } = ledger9Read();

    // @ts-expect-error a provider written in JavaScript can still leave the parameters out
    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(withoutParameters, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(PublicStatesEraMismatchError);
    expect(error).toHaveProperty('received', undefined);
    expect(error).toMatchObject({ field: 'ledgerParameters' });
    expect(String(error)).toContain('ledgerParameters');
  });

  it('refuses a record served without its zswap chain state', async () => {
    const { zswapChainState: _omitted, ...withoutZswap } = ledger9Read();

    // @ts-expect-error a provider written in JavaScript can still leave the zswap chain state out
    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(withoutZswap, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(PublicStatesEraMismatchError);
    expect(error).toHaveProperty('received', undefined);
    expect(error).toMatchObject({ field: 'zswapChainState' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it('decodes states made by a second installed copy of the types package, rebuilt from their bytes', async () => {
    const own = ledger9Read();
    const read = {
      protocolVersion: own.protocolVersion,
      contractState: fromAnotherTypesCopy(own.contractState),
      ledgerParameters: fromAnotherTypesCopy(own.ledgerParameters),
      zswapChainState: fromAnotherTypesCopy(own.zswapChainState)
    };

    // @ts-expect-error the states are SerializedStates of another copy of the types package
    const { states, composeTarget } = await decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx');

    expect(states).toEqual({
      contractState: 'contract state',
      ledgerParameters: 'ledger parameters',
      zswapChainState: 'zswap chain state'
    });
    // The era the CHAIN wrote the states in, which is where the call composes -- the one fact the
    // decoded states cannot carry, because all three are ledger 9 objects by then.
    expect(composeTarget).toEqual({ era: 'v9', ledgerParametersBytes: read.ledgerParameters.serialize() });
    expect(decode.deserializeLedger9CompactContractState).toHaveBeenCalledWith(own.contractState.serialize(), CALLER);
  });

  it('refuses a state from another copy of the types package whose bytes do not carry the tag of its era', async () => {
    const read = {
      ...ledger9Read(),
      contractState: { era: 'v9', kind: 'ContractState', serialize: () => tagged('v8', 'ContractState', 'state') }
    };

    // @ts-expect-error the contract state is a look-alike of another copy of the types package
    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(InvalidSerializedStateError);
    expect(error).toMatchObject({ kind: 'ContractState', era: 'v9', reason: 'tag-mismatch' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it('refuses a state of another kind in the contract-state field by its tag', async () => {
    const own = ledger9Read();
    const read = { ...own, contractState: fromAnotherTypesCopy(own.ledgerParameters) };

    // @ts-expect-error the contract-state field holds ledger parameters
    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(InvalidSerializedStateError);
    expect(error).toMatchObject({ kind: 'ContractState', era: 'v9', reason: 'tag-mismatch' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it('refuses a contract state of another kind in the ledger-parameters field by its tag', async () => {
    const own = ledger9Read();
    const read = { ...own, ledgerParameters: own.contractState };

    // @ts-expect-error the ledger-parameters field holds a contract state
    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(InvalidSerializedStateError);
    expect(error).toMatchObject({ kind: 'LedgerParameters', era: 'v9', reason: 'tag-mismatch' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it.each(['ledgerParameters', 'zswapChainState'] as const)(
    'refuses %s served in a shape that is not a serialized state as unrecognised, not as missing',
    async (field) => {
      const read = { ...ledger9Read(), [field]: { version: 'v9', state: new Uint8Array() } };

      const error = await asyncRejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

      expect(error).toBeInstanceOf(UnknownLedgerEraError);
      expect(error).toMatchObject({ context: 'queryZSwapAndContractState', requestedVersion: undefined });
      expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
    }
  );

  it('refuses a look-alike state that names an era this build does not know', async () => {
    const own = ledger9Read();
    // `v11`: the first era past this build's vocabulary. Was `v10` until that era landed, which
    // is the move to make again whenever the newest era becomes one this build does know.
    const read = { ...own, contractState: { ...fromAnotherTypesCopy(own.contractState), era: 'v11' } };

    // @ts-expect-error the contract state names an era newer than this build
    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(UnknownLedgerEraError);
    expect(error).toMatchObject({ requestedVersion: 'v11', category: 'ENVIRONMENT' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it('refuses a look-alike state whose serialize does not return bytes', async () => {
    const own = ledger9Read();
    const read = { ...own, contractState: { ...fromAnotherTypesCopy(own.contractState), serialize: () => 'not bytes' } };

    // @ts-expect-error the contract state serializes to a string
    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(InvalidSerializedStateError);
    expect(error).toMatchObject({ kind: 'ContractState', era: 'v9', reason: 'not-bytes' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });
});

// A ledger 9 contract keeps working after the 9 -> 10 fork (#1872). The indexer then serves every
// contract's state translated to v10, so the ledger 9 read path has to accept one -- and the call
// still EXECUTES on ledger 9, which is why the contract state is rebuilt rather than handed over.
describe('decodeLedger9PublicStates on a head that has crossed the ledger 10 fork', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    decode.deserializeLedger9CompactContractState.mockReturnValue('rebuilt ledger 9 contract state');
    decode.deserializeLedger9Parameters.mockReturnValue('ledger parameters');
    decode.deserializeLedger9ZswapChainState.mockReturnValue('zswap chain state');
  });

  // A REAL ledger 10 contract state, not the tag-only stub the refusal cases use: this path decodes
  // it with the v10 facade and rebuilds it for the ledger 9 runtime, so synthetic bytes would fail
  // at the decoder rather than exercise the rebuild.
  const ledger10ReadOfRealState = (): PublicStatesRead => ({
    ...ledger10Read(),
    contractState: SerializedContractState.fromBytes('v10', new ContractState10().serialize())
  });

  it('reports the head as the compose target, so the call is built by the ledger that will read it', async () => {
    const read = ledger10ReadOfRealState();

    const { composeTarget } = await decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx');

    // Both halves matter: a v9 compose target here would build a transaction the v10 head cannot
    // read, and parameters from another block would be charged against the wrong cost model.
    expect(composeTarget).toEqual({ era: 'v10', ledgerParametersBytes: read.ledgerParameters.serialize() });
  });

  it('passes a rebuilt ledger 9 state to the execution runtime', async () => {
    const read = ledger10ReadOfRealState();

    await decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx');

    expect(decode.deserializeLedger9CompactContractState).toHaveBeenCalledWith(new ContractState9().serialize(), CALLER);
  });

  it('reads the companions with the LEDGER 9 decoders, because those two tags are shared', async () => {
    const read = ledger10ReadOfRealState();

    await decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx');

    // Not the v10 decoders: the states a ledger 9 circuit executes against must be ledger 9
    // objects, and `ledger-parameters` / `zswap-ledger-state` carry the same bytes in both eras.
    expect(decode.deserializeLedger9Parameters).toHaveBeenCalledWith(read.ledgerParameters.serialize(), CALLER);
    expect(decode.deserializeLedger9ZswapChainState).toHaveBeenCalledWith(read.zswapChainState.serialize(), CALLER);
    expect(decode.deserializeLedger10Parameters).not.toHaveBeenCalled();
    expect(decode.deserializeLedger10ZswapChainState).not.toHaveBeenCalled();
  });

  it('refuses companions dated to another era than the contract state, which is a read spanning two blocks', async () => {
    const read = { ...ledger10Read(), ledgerParameters: ledger9Read().ledgerParameters };

    const error = await asyncRejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(PublicStatesEraMismatchError);
    expect(error).toMatchObject({ field: 'ledgerParameters', expected: 'v10', received: 'v9' });
  });

  it('still refuses a contract state the v8 ledger wrote, whatever the companions say', async () => {
    const error = await asyncRejectionOf(() =>
      decodeLedger9PublicStates(publicStatesReadStub('v8'), contractAddress, 'createUnprovenCallTx')
    );

    expect(error).toMatchObject({ reason: 'ledger8-contract-state-unsupported' });
  });
});

describe('decodeLedger10PublicStates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    decode.deserializeLedger10CompactContractState.mockReturnValue('contract state');
    decode.deserializeLedger10Parameters.mockReturnValue('ledger parameters');
    decode.deserializeLedger10ZswapChainState.mockReturnValue('zswap chain state');
  });

  // The decoders are selected by the era each state names, so a map keyed by any other era leaves a
  // v10 state with no decoder and every v10 call path refused.
  it('decodes each state with the v10 decoder of its kind and names the operation as the caller', () => {
    const read = ledger10Read();

    const states = decodeLedger10PublicStates(read, contractAddress, 'createUnprovenCallTx');

    expect(states).toEqual({
      contractState: 'contract state',
      ledgerParameters: 'ledger parameters',
      zswapChainState: 'zswap chain state'
    });
    expect(decode.deserializeLedger10CompactContractState).toHaveBeenCalledWith(read.contractState.serialize(), CALLER);
    expect(decode.deserializeLedger10Parameters).toHaveBeenCalledWith(read.ledgerParameters.serialize(), CALLER);
    expect(decode.deserializeLedger10ZswapChainState).toHaveBeenCalledWith(read.zswapChainState.serialize(), CALLER);
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it('refuses a contract state written by the v9 ledger', () => {
    const error = rejectionOf(() => decodeLedger10PublicStates(ledger9Read(), contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(EraMismatchError);
    expect(error).toMatchObject({ reason: 'older-contract-state-unsupported', code: 'MIDNIGHT_JS_C_ERA_MISMATCH' });
    expect((error as EraMismatchError).message).toContain(contractAddress);
    expect(decode.deserializeLedger10CompactContractState).not.toHaveBeenCalled();
  });

  it.each(['ledgerParameters', 'zswapChainState'] as const)(
    'refuses %s written by another era than the contract state, before decoding anything',
    (field) => {
      const ledger9Field = {
        ledgerParameters: SerializedLedgerParameters.fromBytes('v9', tagged('v9', 'LedgerParameters', 'parameters')),
        zswapChainState: SerializedZswapChainState.fromBytes('v9', tagged('v9', 'ZswapChainState', 'zswap'))
      }[field];
      const read = { ...ledger10Read(), [field]: ledger9Field };

      const error = rejectionOf(() => decodeLedger10PublicStates(read, contractAddress, 'createUnprovenCallTx'));

      expect(error).toBeInstanceOf(PublicStatesEraMismatchError);
      expect(error).toMatchObject({
        code: 'MIDNIGHT_JS_C_PUBLIC_STATES_ERA_MISMATCH',
        contractAddress,
        field,
        expected: 'v10',
        received: 'v9'
      });
      expect(decode.deserializeLedger10CompactContractState).not.toHaveBeenCalled();
    }
  );

  it.each(['ledgerParameters', 'zswapChainState'] as const)('refuses a record served without its %s', (field) => {
    const { [field]: _omitted, ...withoutField } = ledger10Read();

    // @ts-expect-error a provider written in JavaScript can still leave the field out
    const error = rejectionOf(() => decodeLedger10PublicStates(withoutField, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(PublicStatesEraMismatchError);
    expect(error).toMatchObject({ field, expected: 'v10' });
    expect(error).toHaveProperty('received', undefined);
  });

  it.each(['ledgerParameters', 'zswapChainState'] as const)(
    'refuses %s served in a shape that is not a serialized state as unrecognised, not as missing',
    (field) => {
      const read = { ...ledger10Read(), [field]: { version: 'v10', state: new Uint8Array() } };

      const error = rejectionOf(() => decodeLedger10PublicStates(read, contractAddress, 'createUnprovenCallTx'));

      expect(error).toBeInstanceOf(UnknownLedgerEraError);
      expect(error).toMatchObject({ context: 'queryZSwapAndContractState', requestedVersion: undefined });
      expect(decode.deserializeLedger10CompactContractState).not.toHaveBeenCalled();
    }
  );
});
