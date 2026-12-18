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

import { loadLedger8Protocol } from '@midnightntwrk/midnight-js-protocol';
import { UnknownLedgerEraError } from '@midnightntwrk/midnight-js-protocol/errors';
import { ContractState as Ledger9ContractState, Transaction } from '@midnightntwrk/midnight-js-protocol/v9';
import {
  ContractState as Ledger10ContractState,
  LedgerParameters as Ledger10Parameters,
  StateValue as Ledger10StateValue,
  Transaction as Transaction10,
  ZswapChainState as Ledger10ZswapChainState
} from '@midnightntwrk/midnight-js-protocol/v10';
import { ContractState as Ledger10CompactContractState } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import { LEDGER_TRANSACTION_TAGS } from '@midnightntwrk/midnight-js-protocol/version';
import { LedgerTransaction, PROVIDER_ERROR_CODES } from '@midnightntwrk/midnight-js-types';
import { describe, expect, it } from 'vitest';

import { isDeserializationError } from '../deserialization';
import {
  decodeLedger9StateValue,
  decodeLedger10StateValue,
  deserializeLedger9CompactContractState,
  deserializeLedger9ContractState,
  deserializeLedger9Parameters,
  deserializeLedger9ZswapChainState,
  deserializeLedger10CompactContractState,
  deserializeLedger10ContractState,
  deserializeLedger10Parameters,
  deserializeLedger10ZswapChainState,
  deserializeLedgerTransaction} from '../deserialization/typed-wrappers';

const garbage = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
const caller = '@midnightntwrk/midnight-js-test:typed-wrapper-fixture';

const expectThrowsDeserializationError = (
  fn: () => unknown,
  expected: { dataType: string; source: string }
): void => {
  let caught: unknown;
  try {
    fn();
  } catch (e) {
    caught = e;
  }

  expect(caught).toBeDefined();
  expect(isDeserializationError(caught)).toBe(true);
  if (isDeserializationError(caught)) {
    expect(caught.context.dataType).toBe(expected.dataType);
    expect(caught.context.source).toBe(expected.source);
    expect(caught.context.caller).toBe(caller);
  }
};

describe('typed wrappers — source attribution', () => {
  it('deserializeLedger9ContractState attributes to ledger', () => {
    expectThrowsDeserializationError(
      () => deserializeLedger9ContractState(garbage, { caller }),
      {
        dataType: 'ContractState',
        source: 'ledger'
      }
    );
  });

  it('deserializeLedger9CompactContractState attributes to compact-runtime', () => {
    expectThrowsDeserializationError(
      () => deserializeLedger9CompactContractState(garbage, { caller }),
      {
        dataType: 'ContractState',
        source: 'compact-runtime'
      }
    );
  });

  it('deserializeLedger9ZswapChainState attributes to ledger', () => {
    expectThrowsDeserializationError(
      () => deserializeLedger9ZswapChainState(garbage, { caller }),
      {
        dataType: 'ZswapChainState',
        source: 'ledger'
      }
    );
  });

  it.each(['v8', 'v9', 'v10'] as const)(
    'deserializeLedgerTransaction attributes a %s header failure to ledger, with the caller',
    async (era) => {
      const caught = await deserializeLedgerTransaction(era, garbage, { caller }).catch((e: unknown) => e);

      expect(isDeserializationError(caught)).toBe(true);
      expect(caught).toMatchObject({ context: { dataType: 'LedgerTransaction', source: 'ledger', caller } });
    }
  );

  it('deserializeLedger9Parameters attributes to ledger', () => {
    expectThrowsDeserializationError(
      () => deserializeLedger9Parameters(garbage, { caller }),
      {
        dataType: 'LedgerParameters',
        source: 'ledger'
      }
    );
  });

  it('decodeLedger9StateValue attributes to onchain-runtime (per D8)', () => {
    // EncodedStateValue is a tagged union, not bytes. Construct a deliberately
    // malformed one — the underlying StateValue.decode will throw, classifier
    // returns 'unknown' (no pattern matches a structured-data decode error).
    const malformedEncoded = { tag: 'not-a-real-tag' } as unknown as Parameters<typeof decodeLedger9StateValue>[0];

    expectThrowsDeserializationError(
      () => decodeLedger9StateValue(malformedEncoded, { caller }),
      {
        dataType: 'StateValue',
        source: 'onchain-runtime'
      }
    );
  });

  it('deserializeLedger10ContractState attributes to ledger', () => {
    expectThrowsDeserializationError(() => deserializeLedger10ContractState(garbage, { caller }), {
      dataType: 'ContractState',
      source: 'ledger'
    });
  });

  it('deserializeLedger10CompactContractState attributes to compact-runtime', () => {
    expectThrowsDeserializationError(() => deserializeLedger10CompactContractState(garbage, { caller }), {
      dataType: 'ContractState',
      source: 'compact-runtime'
    });
  });

  it('deserializeLedger10ZswapChainState attributes to ledger', () => {
    expectThrowsDeserializationError(() => deserializeLedger10ZswapChainState(garbage, { caller }), {
      dataType: 'ZswapChainState',
      source: 'ledger'
    });
  });

  it('deserializeLedger10Parameters attributes to ledger', () => {
    expectThrowsDeserializationError(() => deserializeLedger10Parameters(garbage, { caller }), {
      dataType: 'LedgerParameters',
      source: 'ledger'
    });
  });

  it('decodeLedger10StateValue attributes to onchain-runtime', () => {
    const malformedEncoded = { tag: 'not-a-real-tag' } as unknown as Parameters<typeof decodeLedger10StateValue>[0];

    expectThrowsDeserializationError(() => decodeLedger10StateValue(malformedEncoded, { caller }), {
      dataType: 'StateValue',
      source: 'onchain-runtime'
    });
  });
});

// Attribution alone cannot tell a v10 wrapper apart from a v9 one with a v10 name: both refuse
// garbage the same way. These read bytes the v10 class wrote, so a wrapper bound to the wrong era's
// class fails here.
describe('ledger 10 typed wrappers', () => {
  it('deserializeLedger10ContractState reads what the v10 ledger wrote', () => {
    const state = deserializeLedger10ContractState(new Ledger10ContractState().serialize(), { caller });

    expect(state).toBeInstanceOf(Ledger10ContractState);
  });

  it('deserializeLedger10CompactContractState reads what the v10 compact runtime wrote', () => {
    const state = deserializeLedger10CompactContractState(new Ledger10CompactContractState().serialize(), { caller });

    expect(state).toBeInstanceOf(Ledger10CompactContractState);
  });

  it('deserializeLedger10ZswapChainState reads what the v10 ledger wrote', () => {
    const state = deserializeLedger10ZswapChainState(new Ledger10ZswapChainState().serialize(), { caller });

    expect(state).toBeInstanceOf(Ledger10ZswapChainState);
  });

  it('deserializeLedger10Parameters reads what the v10 ledger wrote', () => {
    const parameters = deserializeLedger10Parameters(Ledger10Parameters.initialParameters().serialize(), { caller });

    expect(parameters).toBeInstanceOf(Ledger10Parameters);
  });

  it('decodeLedger10StateValue decodes what the v10 runtime encoded', () => {
    const value = decodeLedger10StateValue(Ledger10StateValue.newNull().encode(), { caller });

    expect(value).toBeInstanceOf(Ledger10StateValue);
  });

  // The contract-state tag differs between the two eras, so each wrapper refuses the other's bytes.
  // The zswap chain state and the ledger parameters share one tag across v9 and v10 (#1865) and have
  // no such gate.
  it('refuses a contract state the v9 ledger wrote', () => {
    expectThrowsDeserializationError(
      () => deserializeLedger10ContractState(new Ledger9ContractState().serialize(), { caller }),
      { dataType: 'ContractState', source: 'ledger' }
    );
  });

  it('leaves a contract state the v10 ledger wrote to the v10 wrapper, refusing it in the v9 one', () => {
    expectThrowsDeserializationError(
      () => deserializeLedger9ContractState(new Ledger10ContractState().serialize(), { caller }),
      { dataType: 'ContractState', source: 'ledger' }
    );
  });
});


describe('deserializeLedgerTransaction', () => {
  it('returns a finalized v9 handle around the decoded transaction', async () => {
    const bytes = Transaction.fromParts('undeployed').mockProve().serialize();

    const handle = await deserializeLedgerTransaction('v9', bytes, { caller });

    expect(LedgerTransaction.isLedgerTransaction(handle)).toBe(true);
    expect([handle.era, handle.stage]).toEqual(['v9', 'Finalized']);
    expect(handle.serialize()).toEqual(bytes);
  });

  it('returns a finalized v8 handle the caller decodes with its own v8 class', async () => {
    const v8 = await loadLedger8Protocol();
    const bytes = v8.Transaction.fromParts('undeployed').mockProve().serialize();

    const handle = await deserializeLedgerTransaction('v8', bytes, { caller });

    expect([handle.era, handle.stage]).toEqual(['v8', 'Finalized']);
    expect(handle.deserialize({ v8: v8.Transaction })).toBeInstanceOf(v8.Transaction);
  });

  it('returns a finalized v10 handle around the decoded transaction', async () => {
    const bytes = Transaction10.fromParts('undeployed').mockProve().serialize();

    const handle = await deserializeLedgerTransaction('v10', bytes, { caller });

    expect(LedgerTransaction.isLedgerTransaction(handle)).toBe(true);
    expect([handle.era, handle.stage]).toEqual(['v10', 'Finalized']);
    expect(handle.serialize()).toEqual(bytes);
    expect(handle.deserialize({ v10: Transaction10 })).toBeInstanceOf(Transaction10);
  });

  it.each(['v8', 'v9', 'v10'] as const)('does not decode a %s record, so a body it cannot read is refused only when decoded', async (era) => {
    const bytes = new TextEncoder().encode(`${LEDGER_TRANSACTION_TAGS[era].Finalized}:truncated`);

    const handle = await deserializeLedgerTransaction(era, bytes, { caller });

    expect(handle.serialize()).toEqual(bytes);
    expect(() => handle.deserialize({ v8: Transaction, v9: Transaction, v10: Transaction10 })).toThrow(
      expect.objectContaining({ code: PROVIDER_ERROR_CODES.TRANSACTION_DECODE_FAILED })
    );
  });

  it('reads the bytes in the era it is given, refusing a transaction of the other era', async () => {
    const ledger9Bytes = Transaction.fromParts('undeployed').mockProve().serialize();

    const caught = await deserializeLedgerTransaction('v8', ledger9Bytes, { caller }).catch((e: unknown) => e);

    expect(isDeserializationError(caught)).toBe(true);
  });

  it('refuses an era that is not a ledger era', async () => {
    // @ts-expect-error 'v7' is not a ledger era
    const caught = await deserializeLedgerTransaction('v7', garbage, { caller }).catch((e: unknown) => e);

    expect(caught).toBeInstanceOf(UnknownLedgerEraError);
  });
});
