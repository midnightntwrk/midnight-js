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

  it('decodes each state from its own bytes and names the operation as the caller', () => {
    const read = ledger9Read();

    const states = decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx');

    expect(states).toEqual({
      contractState: 'contract state',
      ledgerParameters: 'ledger parameters',
      zswapChainState: 'zswap chain state'
    });
    expect(decode.deserializeLedger9CompactContractState).toHaveBeenCalledWith(read.contractState.serialize(), CALLER);
    expect(decode.deserializeLedger9Parameters).toHaveBeenCalledWith(read.ledgerParameters.serialize(), CALLER);
    expect(decode.deserializeLedger9ZswapChainState).toHaveBeenCalledWith(read.zswapChainState.serialize(), CALLER);
  });

  it('refuses a contract state written by the v8 ledger', () => {
    const error = rejectionOf(() => decodeLedger9PublicStates(publicStatesReadStub('v8'), contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(EraMismatchError);
    expect(error).toMatchObject({ reason: 'ledger8-contract-state-unsupported', code: 'MIDNIGHT_JS_C_ERA_MISMATCH' });
    expect((error as EraMismatchError).message).toContain(contractAddress);
  });

  it('refuses a record whose contract state is not a serialized state, the shape of a pre-5.0.0 provider', () => {
    const preFiveRecord = { ...ledger9Read(), contractState: { version: 'v9', state: new Uint8Array() } };

    // @ts-expect-error the contract state is the shape a pre-5.0.0 provider served
    const error = rejectionOf(() => decodeLedger9PublicStates(preFiveRecord, contractAddress, 'createUnprovenCallTx'));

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
    (field) => {
      const ledger8Field = {
        ledgerParameters: SerializedLedgerParameters.fromBytes('v8', tagged('v8', 'LedgerParameters', 'parameters')),
        zswapChainState: SerializedZswapChainState.fromBytes('v8', tagged('v8', 'ZswapChainState', 'zswap'))
      }[field];
      const read = { ...ledger9Read(), [field]: ledger8Field };

      const error = rejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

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

  it('refuses a record served without its ledger parameters', () => {
    const { ledgerParameters: _omitted, ...withoutParameters } = ledger9Read();

    // @ts-expect-error a provider written in JavaScript can still leave the parameters out
    const error = rejectionOf(() => decodeLedger9PublicStates(withoutParameters, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(PublicStatesEraMismatchError);
    expect(error).toHaveProperty('received', undefined);
    expect(error).toMatchObject({ field: 'ledgerParameters' });
    expect(String(error)).toContain('ledgerParameters');
  });

  it('refuses a record served without its zswap chain state', () => {
    const { zswapChainState: _omitted, ...withoutZswap } = ledger9Read();

    // @ts-expect-error a provider written in JavaScript can still leave the zswap chain state out
    const error = rejectionOf(() => decodeLedger9PublicStates(withoutZswap, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(PublicStatesEraMismatchError);
    expect(error).toHaveProperty('received', undefined);
    expect(error).toMatchObject({ field: 'zswapChainState' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it('decodes states made by a second installed copy of the types package, rebuilt from their bytes', () => {
    const own = ledger9Read();
    const read = {
      protocolVersion: own.protocolVersion,
      contractState: fromAnotherTypesCopy(own.contractState),
      ledgerParameters: fromAnotherTypesCopy(own.ledgerParameters),
      zswapChainState: fromAnotherTypesCopy(own.zswapChainState)
    };

    // @ts-expect-error the states are SerializedStates of another copy of the types package
    const states = decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx');

    expect(states).toEqual({
      contractState: 'contract state',
      ledgerParameters: 'ledger parameters',
      zswapChainState: 'zswap chain state'
    });
    expect(decode.deserializeLedger9CompactContractState).toHaveBeenCalledWith(own.contractState.serialize(), CALLER);
  });

  it('refuses a state from another copy of the types package whose bytes do not carry the tag of its era', () => {
    const read = {
      ...ledger9Read(),
      contractState: { era: 'v9', kind: 'ContractState', serialize: () => tagged('v8', 'ContractState', 'state') }
    };

    // @ts-expect-error the contract state is a look-alike of another copy of the types package
    const error = rejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(InvalidSerializedStateError);
    expect(error).toMatchObject({ kind: 'ContractState', era: 'v9', reason: 'tag-mismatch' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it('refuses a state of another kind in the contract-state field by its tag', () => {
    const own = ledger9Read();
    const read = { ...own, contractState: fromAnotherTypesCopy(own.ledgerParameters) };

    // @ts-expect-error the contract-state field holds ledger parameters
    const error = rejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(InvalidSerializedStateError);
    expect(error).toMatchObject({ kind: 'ContractState', era: 'v9', reason: 'tag-mismatch' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it('refuses a contract state of another kind in the ledger-parameters field by its tag', () => {
    const own = ledger9Read();
    const read = { ...own, ledgerParameters: own.contractState };

    // @ts-expect-error the ledger-parameters field holds a contract state
    const error = rejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(InvalidSerializedStateError);
    expect(error).toMatchObject({ kind: 'LedgerParameters', era: 'v9', reason: 'tag-mismatch' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it.each(['ledgerParameters', 'zswapChainState'] as const)(
    'refuses %s served in a shape that is not a serialized state as unrecognised, not as missing',
    (field) => {
      const read = { ...ledger9Read(), [field]: { version: 'v9', state: new Uint8Array() } };

      const error = rejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

      expect(error).toBeInstanceOf(UnknownLedgerEraError);
      expect(error).toMatchObject({ context: 'queryZSwapAndContractState', requestedVersion: undefined });
      expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
    }
  );

  it('refuses a look-alike state that names an era this build does not know', () => {
    const own = ledger9Read();
    // `v11`: the first era past this build's vocabulary. Was `v10` until that era landed, which
    // is the move to make again whenever the newest era becomes one this build does know.
    const read = { ...own, contractState: { ...fromAnotherTypesCopy(own.contractState), era: 'v11' } };

    // @ts-expect-error the contract state names an era newer than this build
    const error = rejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(UnknownLedgerEraError);
    expect(error).toMatchObject({ requestedVersion: 'v11', category: 'ENVIRONMENT' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
  });

  it('refuses a look-alike state whose serialize does not return bytes', () => {
    const own = ledger9Read();
    const read = { ...own, contractState: { ...fromAnotherTypesCopy(own.contractState), serialize: () => 'not bytes' } };

    // @ts-expect-error the contract state serializes to a string
    const error = rejectionOf(() => decodeLedger9PublicStates(read, contractAddress, 'createUnprovenCallTx'));

    expect(error).toBeInstanceOf(InvalidSerializedStateError);
    expect(error).toMatchObject({ kind: 'ContractState', era: 'v9', reason: 'not-bytes' });
    expect(decode.deserializeLedger9CompactContractState).not.toHaveBeenCalled();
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
