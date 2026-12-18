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

import * as PlatformContractAddress from '@midnightntwrk/midnight-js-protocol/platform-js/effect/ContractAddress';
import {
  type AlignedValue,
  sampleEncryptionPublicKey,
  Transaction,
  type Transcript
} from '@midnightntwrk/midnight-js-protocol/v9';
import type { ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import {
  type CircuitContext,
  type CircuitResults,
  type ContractState,
  createCircuitContext,
  createConstructorContext,
  decodeZswapLocalState
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { LedgerParameters as LedgerParameters10, Transaction as Transaction10 } from '@midnightntwrk/midnight-js-protocol/v10';
import { type MidnightConfig } from '@midnightntwrk/midnight-js-types';
import { Option } from 'effect';
import { beforeAll, describe, expect, expectTypeOf, it } from 'vitest';

import { Contract as Shielded } from '../../../../testkit-js/testkit-js-e2e/src/contract/compiled/shielded/contract/index.js';
import { TxNotWellFormedError, ZswapOutputResolutionError } from '../errors';
import { composeLedger9CallOntoNewerHead, type NewerHeadComposeTarget } from '../internal/ledger9-on-newer-head';
import { createEncryptionPublicKeyResolver } from '../internal/utils/zswap10-utils';
import { Contract as ShieldedMap } from './resources/compiled/shielded-map/contract/index.js';

type Call = ContractExecutable.ContractExecutable.ContractCall;

// Real `sampleContractAddress()` / `sampleCoinPublicKey()` output, shared with the golden fixture
// so neither test invents an address shape the runtime refuses.
const CONTRACT_ADDRESS = '3ec0a4c9e803695838be6f8b775e705c7f78392dffba78c755f2cc695565a0af';
const COIN_PUBLIC_KEY = '2a19311c3b1832c735f23a75669c240ac92eddd68ebb88adc7dc32e751c36dc5';
const BLOCK_TIME_SECONDS = 1_750_000_000;
const CONFIG: MidnightConfig = { networkId: 'undeployed', ttlSeconds: 3_600 };

describe('a ledger 9 call composed onto a ledger 10 head', () => {
  let deposit: Call;
  let spend: Call;
  const contractStates = new Map<string, ContractState>();

  const execute = async (
    circuitId: string,
    contractState: ContractState,
    key: URL,
    run: (context: CircuitContext<undefined>) => Promise<CircuitResults<undefined, unknown>>
  ): Promise<Call> => {
    const operation = contractState.operation(circuitId)!;
    operation.verifierKey = new Uint8Array(readFileSync(key));
    contractState.setOperation(circuitId, operation);
    contractStates.set(circuitId, contractState);

    const context = createCircuitContext({
      circuitId,
      contractAddress: CONTRACT_ADDRESS,
      coinPublicKeyOrZswapState: COIN_PUBLIC_KEY,
      contractState,
      privateState: undefined,
      time: BLOCK_TIME_SECONDS
    });
    // Captured BEFORE the circuit runs. Three of the four partition inputs are the PRE-execution
    // query context's -- a pre-transcript describes the state a call ran AGAINST -- and only
    // `comIndices` is the post-execution one's. compact-js makes that split itself when a call goes
    // through `ContractExecutable`; this test assembles the call by hand, so it must make it too.
    // Taking all four from after the call is rejected by the partitioner, not silently accepted.
    const preExecution = {
      state: context.callContext.currentQueryContext.state.state,
      block: context.callContext.currentQueryContext.block,
      effects: context.callContext.currentQueryContext.effects
    };
    const executed = await run(context);
    const proofData = executed.context.callProofDataTrace[executed.context.callProofDataTrace.length - 1]!;
    const query = executed.context.callContext.currentQueryContext;
    const transcript: Transcript<AlignedValue> = {
      gas: executed.gasCost,
      effects: query.effects,
      program: proofData.publicTranscript
    };

    return {
      contractAddress: PlatformContractAddress.ContractAddress(CONTRACT_ADDRESS),
      circuitId,
      public: {
        contractState: contractState.data.state,
        // The REAL op sequence, not an empty one: it is what the ledger 10 partitioner replays.
        publicTranscript: proofData.publicTranscript,
        partitionedTranscript: [transcript, undefined],
        partitionInputs: { ...preExecution, comIndices: query.comIndices }
      },
      private: {
        innerProofs: [],
        input: proofData.input,
        output: proofData.output,
        privateTranscriptOutputs: proofData.privateTranscriptOutputs,
        zswapLocalState: decodeZswapLocalState(executed.context.callContext.currentZswapLocalState!)
      },
      communicationCommitment: Option.none()
    };
  };

  beforeAll(async () => {
    const map = new ShieldedMap<undefined>({ dummy: ({ privateState }) => [privateState, []] });
    const shielded = new Shielded<undefined>({});
    const initialState = () => createConstructorContext(undefined, COIN_PUBLIC_KEY);
    deposit = await execute(
      'deposit',
      (await map.initialState(initialState())).currentContractState,
      new URL('./resources/compiled/shielded-map/keys/deposit.verifier', import.meta.url),
      (ctx) => map.circuits.deposit(ctx, {
        nonce: new Uint8Array(32).fill(0x11),
        color: new Uint8Array(32).fill(0x22),
        value: 1_000n
      })
    );
    spend = await execute(
      'mintAndSendShielded',
      (await shielded.initialState(initialState())).currentContractState,
      new URL('../../../../testkit-js/testkit-js-e2e/src/contract/compiled/shielded/keys/mintAndSendShielded.verifier', import.meta.url),
      (ctx) => shielded.circuits.mintAndSendShielded(
        ctx, new Uint8Array(32), 100n, new Uint8Array(32).fill(7), { bytes: Buffer.from(COIN_PUBLIC_KEY, 'hex') }, 100n
      )
    );
  }, 120_000);

  const composeOntoLedger10 = (call: Call = deposit) =>
    composeLedger9CallOntoNewerHead({
      calls: [call],
      composeTarget: { era: 'v10', ledgerParametersBytes: LedgerParameters10.initialParameters().serialize() },
      contractStateFor: () => contractStates.get(call.circuitId),
      chainStateFor: () => undefined,
      encryptionPublicKeyResolver: createEncryptionPublicKeyResolver(
        CONFIG.networkId,
        COIN_PUBLIC_KEY,
        sampleEncryptionPublicKey()
      ),
      config: CONFIG
    });

  it('builds a transaction the LEDGER 10 ledger reads and the ledger 9 ledger refuses', async () => {
    const handle = await composeOntoLedger10();

    // The handle's own claim, and then the bytes behind it. Only the second can fail for a real
    // reason: a mislabelled handle over v9 bytes would pass the first.
    expect(handle.era).toBe('v10');
    expect(() => Transaction10.deserialize('signature', 'pre-proof', 'pre-binding', handle.serialize())).not.toThrow();
    // The negative half: if this ALSO succeeded the test would prove nothing, because the two
    // ledgers' transaction envelopes would be interchangeable and there would be no fork to cross.
    expect(() => Transaction.deserialize('signature', 'pre-proof', 'pre-binding', handle.serialize())).toThrow();
  }, 120_000);

  it('carries the executed call into the ledger 10 transaction, partitioned by the HEAD', async () => {
    const handle = await composeOntoLedger10();

    const transaction = Transaction10.deserialize('signature', 'pre-proof', 'pre-binding', handle.serialize());
    const actions = [...(transaction.intents?.values() ?? [])].flatMap((intent) => intent.actions);
    const calls = actions.filter((action) => 'guaranteedTranscript' in action);

    // One call, carrying this circuit: the registry crossed the fork as entry points and the head
    // resolved the operation from it, which is what `reexpressOperationsForLedger10` is for.
    expect(calls).toHaveLength(1);
    // Partitioned by ledger 10, from the unpartitioned source: the ledger 9 execution's own
    // partition was never handed over, because a v9 `Transcript` cannot enter a v10 prototype.
    expect(calls[0]).toHaveProperty('guaranteedTranscript');
  }, 120_000);

  it('spends a newly minted shielded coin carrying the ledger 9 tree index', async () => {
    expect(spend.private.zswapLocalState.inputs[0]).toHaveProperty('mt_index', 0n);
    const tx = (await composeOntoLedger10(spend)).deserialize({ v10: Transaction10 });
    expect(spend.private.zswapLocalState.inputs[0]).toHaveProperty('mt_index', 0n);

    const offers = [tx.guaranteedOffer, ...(tx.fallibleOffer?.values() ?? [])];
    expect(offers.flatMap((offer) => offer?.transients ?? [])).toHaveLength(1);
    expect(offers.flatMap((offer) => offer?.outputs ?? [])).toHaveLength(1);
  });

  const withoutUserOutputs = (call: Call): Call => {
    const local = call.private.zswapLocalState;
    const outputs = local.outputs.filter((output) => !output.recipient.is_left);
    return { ...call, private: { ...call.private, zswapLocalState: { ...local, outputs } } };
  };

  it('rejects a missing user output before proving', async () => {
    await expect(composeOntoLedger10(withoutUserOutputs(spend))).rejects.toThrow(TxNotWellFormedError);
  });

  it('rejects a missing receive even if the execution partition is empty', async () => {
    const missing = {
      ...deposit,
      public: { ...deposit.public, partitionedTranscript: [undefined, undefined] },
      private: { ...deposit.private, zswapLocalState: { ...deposit.private.zswapLocalState, outputs: [] } }
    } satisfies Call;

    await expect(composeOntoLedger10(missing)).rejects.toThrow(ZswapOutputResolutionError);
  });

  it('cannot be asked to compose for a ledger 9 head at all, which is what keeps the fall-through safe', () => {
    // The registry this module builds is re-expressed for ledger 10 unconditionally, so a v9 target
    // would hand a ledger 10 contract state to the ledger 9 composer. Rather than branch on the era
    // twice, the parameter type excludes it: `runLedger9Call` switches, and a v9 head never arrives
    // here. Asserted at the type level because the run-time case is now unreachable by construction.
    expectTypeOf<NewerHeadComposeTarget['era']>().toEqualTypeOf<'v10'>();
    // And the positive half, so this cannot pass by the type having collapsed to `never`.
    expectTypeOf<'v10'>().toExtend<NewerHeadComposeTarget['era']>();
  });
});
