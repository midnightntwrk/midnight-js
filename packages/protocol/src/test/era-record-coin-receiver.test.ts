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
 * Mints AND guards the three `coin-receiver-016` fixtures that a coin-moving
 * call needs downstream: a recording of the transcript the real ledger 8
 * runtime produces for `receive_coin`, and the two contract-state envelopes
 * that same call is dispatched against, one per era.
 *
 * ## Why the mint lives in a test rather than in `generators/`
 *
 * The generator scripts are plain Node `.mjs` and cannot reach
 * `executeCircuit`, which is TypeScript source inside this package; and the
 * compiled fixture module opens with `checkRuntimeVersion('0.16.0')`, so it
 * only loads where the ledger 8 alias is substituted for the bare
 * `@midnight-ntwrk/compact-runtime` specifier. Both are already solved here,
 * by `vi.mock`, which is exactly how `counter-016/increment-transcript.golden.json`
 * was minted -- "directly from `v8-execute.test.ts`'s own real execution", per
 * the fixture README. This file follows that precedent rather than inventing a
 * second provenance story.
 *
 * ## Nothing in the recorded data is substituted
 *
 * `partitionContext.block` carries the execution clock, which used to be the
 * wall clock the glue stamped -- so a recording that kept it was a different
 * file on every run, and `secondsSinceEpoch` and `lastBlockTime` had to be
 * overwritten in the result afterwards. compact-js takes the clock as an input
 * now (midnightntwrk/midnight-sdk#403), so the execution is handed
 * {@link FROZEN_SECONDS} and the recording is the runtime's own
 * output end to end. The post-hoc substitution was removed only after both
 * members were shown to be deterministic without it: neutralising it left all
 * four assertions green.
 *
 * Run with `MINT_HF_FIXTURES=1` to (re)write the three files; without it this
 * suite only guards them.
 */

import { readFileSync, writeFileSync } from 'node:fs';

import * as ocrt3 from '@midnight-ntwrk/onchain-runtime-v3';
import type * as CompactContract from '@midnightntwrk/compact-js/effect/Contract';
import * as LedgerV8 from '@midnightntwrk/ledger-v8';
import * as ledgerV9 from '@midnightntwrk/ledger-v9';
import type { ConstructorContext } from 'compact-runtime-ledger8';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { assembleCallPrototype } from '../lib/shared/assemble-call';
import type { PartitionContext } from '../lib/shared/compose-types';
import type { LedgerEra } from '../lib/shared/ledger-version';
import { runLedger8Circuit, type TranscriptPojo } from '../lib/v8/executable';
import { fixturePath, readHexFixture } from './fixtures';
import type { Assert } from './type-assertions';

// The fixture module asserts `checkRuntimeVersion('0.16.0')` against a bare
// `@midnight-ntwrk/compact-runtime` import, so the specifier is redirected to
// the ledger 8 alias for this file only -- the same redirect
// the retired `v8-execute.test.ts` and `era-partition-received-coin.test.ts` use.
vi.mock('@midnight-ntwrk/compact-runtime', async () => import('compact-runtime-ledger8'));

const CIRCUIT_ID = 'receive_coin';
const SAMPLE_COIN_PUBLIC_KEY = 'ca'.repeat(32);

// The two frozen clock values. Chosen as round numbers rather than as any real
// block's time: nothing downstream reads them for meaning, and the assertions
// below prove the composition does not depend on their being recent.
// Declared as a NUMBER and widened to BigInt, never the other way round:
// `Number(aBigInt)` is the conversion this repo rejects, and this is the
// fixture-mint path -- a later constant above `Number.MAX_SAFE_INTEGER` would
// lose precision silently and mint fixtures pinned to the wrong instant.
const FROZEN_SECONDS = 1_700_000_000;

// The coin the circuit receives. Fixed, so the recording is reproducible.
const RECEIVED_COIN = { nonce: new Uint8Array(32).fill(0x07), color: new Uint8Array(32).fill(0), value: 42n };

/**
 * THE STAND-IN VERIFIER KEY, AND IT IS A STAND-IN.
 *
 * `coin-receiver-016` ships no `keys/` -- nothing in this repo proves against
 * it -- so both state envelopes register `twin-contract`'s `increment.verifier`
 * under `receive_coin`. That key belongs to a DIFFERENT circuit. It is used
 * here only because a `ContractOperation`'s setter validates a real, tagged
 * verifier-key blob and rejects arbitrary bytes, so the slot cannot be filled
 * with a placeholder.
 */
const STAND_IN_VERIFIER_KEY = readFileSync(fixturePath('twin-contract', 'compiled', 'keys', 'increment.verifier'));

const RECORDING_PATH = fixturePath('coin-receiver-016', 'receive-coin-transcript.recording.json');
const STATE_V6_NAME = 'coin-receiver-016/state-v6-envelope.hex';
const STATE_LEDGER9_NAME = 'coin-receiver-016/state-v9.hex';
const STATE_V6_PATH = fixturePath(STATE_V6_NAME);
const STATE_LEDGER9_PATH = fixturePath(STATE_LEDGER9_NAME);

/** The slice of the compiled fixture module this suite drives. */
interface CompiledReceiverContract extends CompactContract.Contract<Record<string, never>> {
  initialState(constructorContext: ConstructorContext<Record<string, never>>): {
    currentPrivateState: Record<string, never>;
    currentContractState: { data: ocrt3.ChargedState; serialize(): Uint8Array };
  };
}

interface CompiledReceiverModule {
  readonly Contract: new (witnesses: Record<string, never>) => CompiledReceiverContract;
}

/**
 * The JSON encoding the recording uses: every non-JSON value kind is wrapped in
 * a SINGLE-KEY tagged object.
 *
 * Deliberately NOT the `` `${n}n` ``/bare-hex convention
 * `increment-transcript.golden.json` uses. That golden is only ever compared,
 * never decoded, so an encoding that cannot tell a hex-encoded byte string from
 * a string that merely looks like one costs it nothing. This recording IS
 * decoded -- and `partitionContext.block.parentBlockHash` is a genuine hex
 * STRING sitting beside genuine byte arrays -- so the encoding has to be
 * unambiguous in both directions.
 */
const encodeRecorded = (value: unknown): unknown => {
  if (typeof value === 'bigint') {
    return { __bigint: value.toString() };
  }
  if (value instanceof Uint8Array) {
    return { __bytes: Buffer.from(value).toString('hex') };
  }
  if (value instanceof Map) {
    return { __map: [...value].map(([key, entry]) => [encodeRecorded(key), encodeRecorded(entry)]) };
  }
  if (Array.isArray(value)) {
    return value.map(encodeRecorded);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, encodeRecorded(entry)]));
  }
  return value;
};

interface RealExecution {
  readonly transcript: TranscriptPojo;
  readonly preState: ledgerV9.EncodedStateValue;
  readonly initialData: ocrt3.ChargedState;
}

const runReceiveCoin = async (): Promise<RealExecution> => {
  const { Contract } = (await import(
    /* @vite-ignore */ fixturePath('coin-receiver-016', 'compiled', 'contract', 'index.js')
  )) as CompiledReceiverModule;
  const ledger8Runtime = await import('compact-runtime-ledger8');
  const contract = new Contract({});
  const initial = contract.initialState(ledger8Runtime.createConstructorContext({}, SAMPLE_COIN_PUBLIC_KEY));


  const transcript = await runLedger8Circuit({
    contract,
    circuitId: CIRCUIT_ID,
    args: [RECEIVED_COIN],
    // Freshly constructed, so the contract holds nothing. The coin this circuit
    // receives arrives as an ARGUMENT; it is not a standing balance until a
    // later block.
    contractState: { state: initial.currentContractState.data.state.encode(), balance: new Map(), entryPoints: [] },
    address: ocrt3.dummyContractAddress(),
    coinPk: SAMPLE_COIN_PUBLIC_KEY,
    privateState: {},
    // The clock the recording is pinned to, supplied to the execution rather
    // than substituted into its result afterwards.
    nowSeconds: FROZEN_SECONDS
  });

  return {
    transcript,
    preState: transcript.preContractState.encode(),
    initialData: initial.currentContractState.data
  };
};

/**
 * The transcript members the recording carries, as an explicit shape rather
 * than an inferred one.
 *
 * The keys are spelled out so that this file, not just its consumer, fails when
 * the recorded set drifts: {@link buildRecording} declares this as its return
 * type, so omitting one of these members is a compile error here.
 */
interface RecordedTranscript {
  readonly circuitId: string;
  readonly result: unknown;
  readonly input: unknown;
  readonly output: unknown;
  readonly publicTranscript: unknown;
  readonly privateTranscriptOutputs: unknown;
  readonly partitionContext: unknown;
  readonly privateStateAfter: unknown;
  readonly zswapLocalState: unknown;
  readonly postContractStateEncoded: unknown;
}

/** The recording file's own shape. Every member is the real execution's output. */
interface RecordingFile {
  readonly documentation: string;
  readonly circuitId: string;
  readonly coinPublicKey: string;
  readonly contractAddress: string;
  readonly receivedCoin: unknown;
  readonly preState: unknown;
  readonly transcript: RecordedTranscript;
}

// The recorded member set is tied to the runtime's own transcript type at
// COMPILE time: `RecordedTranscript` must name a member for every member of
// `TranscriptPojo` except the two that carry live ledger 8 runtime handles
// (`preContractState`, `postContractState`), which cannot be serialized at all.
// A member added to `TranscriptPojo` fails this, which is what stops the
// recording drifting behind the runtime.
type SerializableTranscriptMember = Exclude<
  keyof TranscriptPojo,
  'preContractState' | 'postContractState'
>;
type _EveryMemberRecorded = Assert<
  [Exclude<SerializableTranscriptMember, keyof RecordedTranscript>] extends [never] ? true : false
>;
type _NoMemberInvented = Assert<
  [Exclude<keyof RecordedTranscript, SerializableTranscriptMember>] extends [never] ? true : false
>;

const buildRecording = (execution: RealExecution): RecordingFile => {
  const { transcript, preState } = execution;
  return {
    documentation:
      'Recording of the transcript the real ledger 8 (compact-runtime@0.16) runtime produces for ' +
      "coin-receiver-016's receive_coin circuit, minted by real execution from " +
      'packages/protocol/src/test/era-record-coin-receiver.test.ts. Values are tagged: {"__bigint"}, ' +
      '{"__bytes"} (lower-case hex) and {"__map"}. NO member is substituted: the execution clock is an ' +
      'input, pinned to partitionContext.block.secondsSinceEpoch, so every value here is the runtime\'s ' +
      'own output. Regenerate with MINT_HF_FIXTURES=1.',
    circuitId: transcript.circuitId,
    coinPublicKey: SAMPLE_COIN_PUBLIC_KEY,
    contractAddress: ocrt3.dummyContractAddress(),
    receivedCoin: encodeRecorded(RECEIVED_COIN),
    preState: encodeRecorded(preState),
    transcript: {
      circuitId: transcript.circuitId,
      result: encodeRecorded(transcript.result),
      input: encodeRecorded(transcript.input),
      output: encodeRecorded(transcript.output),
      publicTranscript: encodeRecorded(transcript.publicTranscript),
      privateTranscriptOutputs: encodeRecorded(transcript.privateTranscriptOutputs),
      partitionContext: encodeRecorded(transcript.partitionContext),
      // The post-state in the form that can be recorded at all. The HANDLE
      // beside it cannot: a WASM pointer means nothing outside the module that
      // minted it, which is why the two handle members are excluded above.
      postContractStateEncoded: encodeRecorded(transcript.postContractStateEncoded),
      // Recorded, not omitted: a consumer replaying this transcript hands
      // `privateStateAfter` straight back to its caller as the call's next
      // private state, so a recording without it would replay every call as
      // producing no private state at all. This contract declares none, so the
      // real value is an empty object -- which is still a value, and still
      // exercises the write-back.
      privateStateAfter: encodeRecorded(transcript.privateStateAfter),
      zswapLocalState: encodeRecorded(transcript.zswapLocalState)
    }
  };
};

/** The ledger 8 (`contract-state[v6]`) envelope the v8-native path dispatches against. */
const mintV6Envelope = (execution: RealExecution): Uint8Array => {
  const contractState = new ocrt3.ContractState();
  contractState.data = execution.initialData;
  const operation = new ocrt3.ContractOperation();
  operation.verifierKey = STAND_IN_VERIFIER_KEY;
  contractState.setOperation(CIRCUIT_ID, operation);
  return contractState.serialize();
};

/** The current-era (`contract-state[v8]`) envelope the keep-state path dispatches against. */
const mintLedger9Envelope = (execution: RealExecution): Uint8Array => {
  const contractState = new ledgerV9.ContractState();
  contractState.data = new ledgerV9.ChargedState(ledgerV9.StateValue.decode(execution.preState));
  const operation = new ledgerV9.ContractOperation();
  operation.verifierKey = STAND_IN_VERIFIER_KEY;
  contractState.setOperation(CIRCUIT_ID, operation);
  return contractState.serialize();
};

// The eras this file assembles against, and the only key space
// `ASSEMBLE_PER_ERA` claims to cover. Deliberately narrower than `LedgerEra`:
// each row is a thunk written against one era's own module, so coverage is
// added by writing one. `satisfies` keeps the names real eras.
const ERAS = ['v8', 'v9'] as const satisfies readonly LedgerEra[];

// One assembly per era, each against its own module and its own state, because
// the two `ContractState` types are distinct nominal WASM classes -- the same
// reason `era-partition-received-coin.test.ts` writes a thunk per era.
const ASSEMBLE_PER_ERA: Readonly<
  Record<
    (typeof ERAS)[number],
    (transcript: TranscriptPojo, partitionContext: PartitionContext, preState: ledgerV9.EncodedStateValue) => unknown
  >
> = {
  v8: (transcript, partitionContext, preState) => {
    const contractState = LedgerV8.ContractState.deserialize(readHexFixture(STATE_V6_NAME));
    return assembleCallPrototype(LedgerV8, {
      circuitId: CIRCUIT_ID,
      contractAddress: ocrt3.dummyContractAddress(),
      // Named explicitly: these thunks compare era ASSEMBLY, not cost models.
      ledgerParametersBytes: 'initial',
      transcript: { kind: 'unpartitioned', preState, publicTranscript: transcript.publicTranscript, partitionContext },
      privateTranscriptOutputs: transcript.privateTranscriptOutputs,
      input: transcript.input,
      output: transcript.output,
      operations: contractState,
      stage: 'call-operation',
      version: 'v8'
    });
  },
  v9: (transcript, partitionContext, preState) => {
    const contractState = ledgerV9.ContractState.deserialize(readHexFixture(STATE_LEDGER9_NAME));
    return assembleCallPrototype(ledgerV9, {
      circuitId: CIRCUIT_ID,
      contractAddress: ocrt3.dummyContractAddress(),
      // Named explicitly: these thunks compare era ASSEMBLY, not cost models.
      ledgerParametersBytes: 'initial',
      transcript: { kind: 'unpartitioned', preState, publicTranscript: transcript.publicTranscript, partitionContext },
      privateTranscriptOutputs: transcript.privateTranscriptOutputs,
      input: transcript.input,
      output: transcript.output,
      operations: contractState,
      stage: 'call-operation',
      version: 'v9'
    });
  }
};

describe('coin-receiver-016 fixtures: minted by real ledger 8 execution, then guarded', () => {
  let execution: RealExecution;

  beforeAll(async () => {
    execution = await runReceiveCoin();

    if (process.env.MINT_HF_FIXTURES === '1') {
      writeFileSync(RECORDING_PATH, `${JSON.stringify(buildRecording(execution), null, 2)}\n`, 'utf8');
      writeFileSync(STATE_V6_PATH, `${Buffer.from(mintV6Envelope(execution)).toString('hex')}\n`, 'utf8');
      writeFileSync(STATE_LEDGER9_PATH, `${Buffer.from(mintLedger9Envelope(execution)).toString('hex')}\n`, 'utf8');
    }
  });

  it('the committed recording is byte-for-byte what a live execution produces', () => {
    const committed: unknown = JSON.parse(readFileSync(RECORDING_PATH, 'utf8'));

    expect(buildRecording(execution)).toEqual(committed);
  });

  it('the committed envelopes are the ones a live execution mints', () => {
    expect(Buffer.from(readHexFixture(STATE_V6_NAME)).toString('hex')).toBe(
      Buffer.from(mintV6Envelope(execution)).toString('hex')
    );
    expect(Buffer.from(readHexFixture(STATE_LEDGER9_NAME)).toString('hex')).toBe(
      Buffer.from(mintLedger9Envelope(execution)).toString('hex')
    );
  });

  it.each(ERAS)('the recording still composes on %s', (version) => {
    expect(ASSEMBLE_PER_ERA[version](execution.transcript, execution.transcript.partitionContext, execution.preState)).toBeDefined();
  });
});
