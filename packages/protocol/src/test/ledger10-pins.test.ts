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

import * as ledger9 from '@midnightntwrk/ledger-v9';
import * as ledger10 from '@midnightntwrk/ledger-v10';
import { beforeAll, describe, expect, it } from 'vitest';

import { PayloadNotATransactionError, StateConversionFailedError } from '../errors';
import { extractLedger9EncodedStateValue, extractLedger10EncodedStateValue } from '../lib/era/envelope';

// Injected rather than imported by the module under test: ledger 9 is lazily loaded in the build.
const LEDGER9_CONTRACT_STATE = ledger9.ContractState;
import { deserializeTransactionAtStage, transactionStageOf } from '../transaction';
import {
  LEDGER_ERAS,
  LEDGER_STATE_KINDS,
  LEDGER_STATE_TAGS,
  LEDGER_TRANSACTION_TAGS,
  type StateKind,
  TRANSACTION_STAGES,
  type TransactionStage
} from '../version';
import type { Assert, MutuallyAssignable } from './type-assertions';

type _AlignedValueIsShared = Assert<MutuallyAssignable<ledger9.AlignedValue, ledger10.AlignedValue>>;
type _CallContextIsShared = Assert<MutuallyAssignable<ledger9.CallContext, ledger10.CallContext>>;
type _CoinCommitmentIsShared = Assert<MutuallyAssignable<ledger9.CoinCommitment, ledger10.CoinCommitment>>;
type _EffectsIsShared = Assert<MutuallyAssignable<ledger9.Effects, ledger10.Effects>>;
type _EncodedStateValueIsShared = Assert<MutuallyAssignable<ledger9.EncodedStateValue, ledger10.EncodedStateValue>>;
type _OpIsShared = Assert<MutuallyAssignable<ledger9.Op<ledger9.AlignedValue>, ledger10.Op<ledger10.AlignedValue>>>;
type _TranscriptIsShared = Assert<
  MutuallyAssignable<ledger9.Transcript<ledger9.AlignedValue>, ledger10.Transcript<ledger10.AlignedValue>>
>;
type _TokenTypeIsShared = Assert<MutuallyAssignable<ledger9.TokenType, ledger10.TokenType>>;
type _UtxoOutputIsShared = Assert<MutuallyAssignable<ledger9.UtxoOutput, ledger10.UtxoOutput>>;
type _ProvingProviderIsShared = Assert<MutuallyAssignable<ledger9.ProvingProvider, ledger10.ProvingProvider>>;

const NETWORK_ID = 'undeployed';

const inertProvingProvider: ledger10.ProvingProvider = {
  check: () => Promise.resolve([]),
  prove: () => Promise.resolve(new Uint8Array()),
  lookupKey: () => Promise.resolve(undefined)
};

const LEDGER10_TRANSACTION_TAGS: Readonly<Record<TransactionStage, string>> = {
  Unproven: 'midnight:transaction[v13](signature[v2],proof-preimage-marker[v1],embedded-fr[v1])',
  Unbound: 'midnight:transaction[v13](signature[v2],proof-marker[v1],embedded-fr[v1])',
  Finalized: 'midnight:transaction[v13](signature[v2],proof-marker[v1],pedersen-schnorr[v1])'
};

const LEDGER10_STATE_TAGS: Readonly<Record<StateKind, string>> = {
  ContractState: 'midnight:contract-state[v9]',
  LedgerParameters: 'midnight:ledger-parameters[v8]',
  ZswapChainState: 'midnight:zswap-ledger-state[v5]'
};

const ledger10StateBytes: Readonly<Record<StateKind, () => Uint8Array>> = {
  ContractState: () => new ledger10.ContractState().serialize(),
  LedgerParameters: () => ledger10.LedgerParameters.initialParameters().serialize(),
  ZswapChainState: () => new ledger10.ZswapChainState().serialize()
};

const leading = (bytes: Uint8Array, tag: string): string => new TextDecoder().decode(bytes.subarray(0, tag.length + 1));

const publicExportsOf = (ledger: object): string[] => Object.keys(ledger).filter((name) => !name.startsWith('__wbg_'));

const rejectionOf = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => undefined,
    (error: unknown) => error
  );

// The constants above are read off a real ledger 10 build, independently of the
// tables `version.ts` publishes. That is the point of this file now that `v10`
// is bound: it is the SECOND source of truth those tables are checked against,
// so a row transcribed wrongly fails here rather than at a consumer. It was
// written when no era bound ledger 10 and asserted the opposite — that nothing
// recognised these bytes — and the assertions below are those same facts read
// from the other side of the binding.
describe('ledger 10, the era this build binds', () => {
  let transactions: Record<TransactionStage, { serialize(): Uint8Array }>;

  beforeAll(async () => {
    const unproven = ledger10.Transaction.fromParts(NETWORK_ID);
    const unbound = await unproven.prove(inertProvingProvider, ledger10.CostModel.initialCostModel());
    transactions = { Unproven: unproven, Unbound: unbound, Finalized: unbound.bind() };
  });

  describe('transaction headers', () => {
    it.each(TRANSACTION_STAGES)('writes its own header for a %s transaction', (stage) => {
      const bytes = transactions[stage].serialize();

      expect(leading(bytes, LEDGER10_TRANSACTION_TAGS[stage])).toBe(`${LEDGER10_TRANSACTION_TAGS[stage]}:`);
    });

    it('is exactly the v10 row of the published transaction-tag table', () => {
      expect(LEDGER_TRANSACTION_TAGS.v10).toEqual(LEDGER10_TRANSACTION_TAGS);
    });

    it('shares no header with an older era', () => {
      const older: string[] = LEDGER_ERAS.filter((era) => era !== 'v10').flatMap((era) =>
        TRANSACTION_STAGES.map((stage) => LEDGER_TRANSACTION_TAGS[era][stage])
      );

      const shared = Object.values(LEDGER10_TRANSACTION_TAGS).filter((tag) => older.includes(tag));

      expect(shared).toEqual([]);
    });

    it.each(TRANSACTION_STAGES)('is refused when a %s transaction is decoded as ledger 9', async (stage) => {
      const bytes = transactions[stage].serialize();

      const error = await rejectionOf(deserializeTransactionAtStage('v9', stage, bytes));

      expect(error).toBeInstanceOf(PayloadNotATransactionError);
    });

    // Ledger 10 renamed the proof markers to `proof-preimage-marker` /
    // `proof-marker` (upstream #877). That is a different STEM, which the
    // suffix-stripping the marker table does for the older eras never reaches,
    // so every v10 stage read as `undefined` until the three rows were added.
    it.each(TRANSACTION_STAGES)('is read back at its own stage by the marker table for a %s transaction', (stage) => {
      const stageRead = transactionStageOf(transactions[stage]);

      expect(stageRead).toBe(stage);
    });
  });

  describe('state tags', () => {
    it.each(LEDGER_STATE_KINDS)('writes its own tag for a %s', (kind) => {
      const bytes = ledger10StateBytes[kind]();

      expect(leading(bytes, LEDGER10_STATE_TAGS[kind])).toBe(`${LEDGER10_STATE_TAGS[kind]}:`);
    });

    it('is exactly the v10 column of the published state-tag table', () => {
      expect(Object.fromEntries(LEDGER_STATE_KINDS.map((kind) => [kind, LEDGER_STATE_TAGS[kind].v10]))).toEqual(
        LEDGER10_STATE_TAGS
      );
    });

    it('tells a contract state apart from ledger 9 by tag', () => {
      expect(LEDGER10_STATE_TAGS.ContractState).not.toBe(LEDGER_STATE_TAGS.ContractState.v9);
    });

    it('cannot be told apart from ledger 9 by the tag of ledger parameters or of a zswap chain state', () => {
      expect(LEDGER10_STATE_TAGS.LedgerParameters).toBe(LEDGER_STATE_TAGS.LedgerParameters.v9);
      expect(LEDGER10_STATE_TAGS.ZswapChainState).toBe(LEDGER_STATE_TAGS.ZswapChainState.v9);
    });

    it('is refused when a contract state is read as ledger 9', () => {
      const bytes = ledger10StateBytes.ContractState();

      expect(() => extractLedger9EncodedStateValue(bytes, LEDGER9_CONTRACT_STATE)).toThrow(StateConversionFailedError);
    });

    // The mirror of the above: neither standalone reader adopts the other era's state. Each names
    // its own era on the refusal, so a caller learns which read was attempted rather than only that
    // one failed.
    it('refuses a ledger 9 contract state when read as ledger 10, naming its own era', () => {
      const bytes = new ledger9.ContractState().serialize();

      expect(() => extractLedger10EncodedStateValue(bytes)).toThrow(
        expect.objectContaining({ stage: 'v10 state read' })
      );
    });

    it('refuses a ledger 9 contract state', () => {
      const bytes = new ledger9.ContractState().serialize();

      expect(() => ledger10.ContractState.deserialize(bytes)).toThrow(LEDGER10_STATE_TAGS.ContractState);
    });

    it('reads ledger 9 ledger parameters, and ledger 9 reads its own', () => {
      const ledger9Bytes = ledger9.LedgerParameters.initialParameters().serialize();
      const ledger10Bytes = ledger10StateBytes.LedgerParameters();

      const readByLedger10 = ledger10.LedgerParameters.deserialize(ledger9Bytes).serialize();
      const readByLedger9 = ledger9.LedgerParameters.deserialize(ledger10Bytes).serialize();

      expect(readByLedger10).toEqual(ledger9Bytes);
      expect(readByLedger9).toEqual(ledger10Bytes);
    });
  });

  describe('exported names', () => {
    it('drops createProvingTransactionPayload from ledger 9 and adds nothing', () => {
      const ledger9Names = publicExportsOf(ledger9);
      const ledger10Names = publicExportsOf(ledger10);

      const dropped = ledger9Names.filter((name) => !ledger10Names.includes(name));
      const added = ledger10Names.filter((name) => !ledger9Names.includes(name));

      expect(dropped).toEqual(['createProvingTransactionPayload']);
      expect(added).toEqual([]);
    });
  });
});
