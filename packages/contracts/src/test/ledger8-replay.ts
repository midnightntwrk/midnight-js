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
 * The ledger 8 test rig both pipeline suites share: the committed
 * recording, the engine that REPLAYS it, and the two measured transaction
 * tags.
 *
 * ## The engine here replays committed data. It never invents any.
 *
 * This package holds no ledger 8 runtime dependency — not even a development
 * one — because the real engine runs a construction guard whose whole purpose
 * is to detect a SECOND acquisition path for that runtime, and a dependency
 * here would create one. So the engine is doubled. A double built from guessed
 * shapes would test the orchestration against a fiction, so this one replays a
 * transcript recorded by REAL ledger 8 execution and committed as a
 * fixture — minted, and continuously re-verified against a live execution, by
 * `packages/protocol/src/test/era-record-coin-receiver.test.ts`.
 *
 * The replay is CONDITIONAL, which is what keeps it honest:
 * {@link createReplayEngine} refuses to hand back the recorded transcript
 * unless the state it was asked to down-convert is the very state the
 * recording was made against, and unless the circuit and arguments match.
 * That single assertion is also the strongest thing these suites prove about
 * the read path: the state reaches the engine having travelled from a
 * committed on-chain envelope, through the era facade's own `extractState`,
 * and it arrives structurally identical to what the real runtime executed on.
 *
 * Not a `*.test.ts` file, so vitest does not collect it, and it sits under
 * `test/`, which the coverage config excludes.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { ComposeCallOptions, ContractBalance, LedgerEraFacade } from '@midnightntwrk/midnight-js-protocol';
import { ContractOperation, ContractState } from '@midnightntwrk/midnight-js-protocol/v9';
import type { ZswapLocalState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import {
  ContractOperation as ContractOperation10,
  ContractState as ContractState10
} from '@midnightntwrk/midnight-js-protocol/v10';
import { expect } from 'vitest';

import type {
  Ledger8ConstructedState,
  Ledger8ExecutionEngine,
  Ledger8Transcript
} from '../internal/ledger8-pipeline';
import type { CoinReceiver016Coin } from './ledger8-fixture-types';
import type { Assert } from './type-assertions';

// The fixture tree lives in testkit-js because that is where it is produced and
// where the e2e suites consume it. Reached by RELATIVE path, never through
// `@midnightntwrk/testkit-js`: a dependency on that package from here would
// close a workspace cycle. `packages/protocol/src/test/fixtures.ts` reaches the
// same tree the same way.
const FIXTURES_DIR = resolve(
  fileURLToPath(new URL('../../../../', import.meta.url)),
  'testkit-js/testkit-js/src/fixtures/hf'
);

/** An absolute path inside the shared hard-fork fixture tree. */
export const hfFixturePath = (...segments: readonly string[]): string => resolve(FIXTURES_DIR, ...segments);

/**
 * Reads a hex-encoded fixture into the bytes it encodes.
 *
 * The length check is the point: `Buffer.from(text, 'hex')` stops at the first
 * non-hex character and returns the prefix it managed to decode, so a
 * truncated or hand-edited fixture would otherwise arrive as a short byte
 * string and be tested as though it were whole.
 */
export const readHfHexFixture = (...segments: readonly string[]): Uint8Array => {
  const text = readFileSync(hfFixturePath(...segments), 'utf8').trim();
  const bytes = Uint8Array.from(Buffer.from(text, 'hex'));
  if (bytes.length * 2 !== text.length) {
    throw new Error(`fixture ${segments.join('/')} is not whole hex: ${text.length} chars decoded to ${bytes.length} bytes`);
  }
  return bytes;
};

// ---------------------------------------------------------------------------
// The two transaction tags, MEASURED rather than guessed
// ---------------------------------------------------------------------------

/**
 * The exact tag LEDGER 8's `Transaction.serialize()` emits for an
 * unproven transaction.
 *
 * Measured by serializing one against the pinned ledger 8, not guessed —
 * the same literal, and the same discipline, as
 * `packages/protocol/src/test/v8-compose.test.ts`.
 *
 * Note the `[v9]`: that is the transaction OBJECT's wire-schema version and has
 * nothing to do with the ledger era. Never infer an era from a bracketed
 * version alone; compare the whole tag.
 */
export const LEDGER8_TX_TAG = 'midnight:transaction[v9](signature[v1],proof-preimage,embedded-fr[v1]):';

/**
 * The exact tag the CURRENT ledger's `Transaction.serialize()` emits for an
 * unproven transaction. Measured the same way, by serializing one.
 *
 * This is the first place in the tree the current-era literal is written down.
 * The two tags DIFFER — 71 bytes against 72, `transaction[v9]`/`signature[v1]`
 * against `transaction[v12]`/`signature[v2]` — which is what makes the tag a
 * usable corroboration of which ledger produced a transaction. The provider payload's own
 * `version` field remains the primary discriminator: it is this framework's,
 * while a tag is a ledger serialization detail that can move on a vendor bump.
 */
export const LEDGER9_TX_TAG = 'midnight:transaction[v12](signature[v2],proof-preimage,embedded-fr[v1]):';

/**
 * Reads the leading `tag.length` bytes of a serialized transaction as latin-1.
 *
 * A raw prefix slice, deliberately, and NOT `parseSerializedTag`: that parser
 * scans only the first 64 bytes and throws beyond them, while both transaction
 * tags are longer than 64.
 *
 * @param bytes The serialized transaction.
 * @param tag The tag to compare against, whose length decides how much is read.
 * @returns The prefix, as a string.
 */
export const txTagPrefix = (bytes: Uint8Array, tag: string): string =>
  Buffer.from(bytes.subarray(0, tag.length)).toString('latin1');

// ---------------------------------------------------------------------------
// The committed recording
// ---------------------------------------------------------------------------

/**
 * Decodes the recording's tagged JSON back into the values it encodes.
 *
 * The encoding wraps each non-JSON value kind in a single-key tagged object —
 * `{ __bigint }`, `{ __bytes }`, `{ __map }` — so decoding is unambiguous.
 * That matters here in a way it does not for the counter fixture's golden
 * transcript: this recording is DECODED and fed to a real ledger, and the
 * recorded partition context carries a genuine hex STRING
 * (`block.parentBlockHash`) beside genuine byte arrays, which a bare-hex
 * convention could not tell apart.
 */
const decodeRecorded = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(decodeRecorded);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  const record: Record<string, unknown> = { ...value };
  if (typeof record.__bigint === 'string') {
    return BigInt(record.__bigint);
  }
  if (typeof record.__bytes === 'string') {
    return Uint8Array.from(Buffer.from(record.__bytes, 'hex'));
  }
  if (Array.isArray(record.__map)) {
    return new Map(
      record.__map.map((entry) => {
        if (!Array.isArray(entry) || entry.length !== 2) {
          throw new Error('malformed __map entry in the ledger 8 recording');
        }
        return [decodeRecorded(entry[0]), decodeRecorded(entry[1])] as const;
      })
    );
  }
  return Object.fromEntries(Object.entries(record).map(([key, entry]) => [key, decodeRecorded(entry)]));
};

/**
 * The committed recording, decoded.
 *
 * `transcript` is typed as the pipeline's own {@link Ledger8Transcript}, which
 * is what makes a replay of it type-check where the real engine's result
 * would. That is a claim about the TYPE, not about the file — see
 * {@link loadCoinReceiverRecording} for what is actually checked at load, and
 * what is trusted instead.
 */
export interface CoinReceiverRecording {
  readonly circuitId: string;
  readonly coinPublicKey: string;
  readonly contractAddress: string;
  /** The coin the recorded execution received, in the shape the artifact takes. */
  readonly receivedCoin: CoinReceiver016Coin;
  /** The state the recorded execution ran against, as the ledger 8 runtime encoded it. */
  readonly preState: unknown;
  readonly transcript: Ledger8Transcript;
}

/**
 * Every transcript member the pipeline reads that the FIXTURE carries, as a
 * runtime list.
 *
 * The list is tied to {@link Ledger8Transcript} by the assertions below, so a
 * member added to that type fails THIS file's compilation until it is named
 * here or in {@link SynthesizedMember} — and then fails the load below until
 * the fixture carries it. Which is what makes the drift claim above checkable
 * rather than asserted.
 */
const TRANSCRIPT_MEMBERS = [
  'circuitId',
  'result',
  'input',
  'output',
  'publicTranscript',
  'privateTranscriptOutputs',
  'partitionContext',
  'privateStateAfter',
  'zswapLocalState',
  'postContractStateEncoded'
] as const;

/**
 * The transcript members the DOUBLE mints rather than replays.
 *
 * `postContractState` is a live ledger 8 runtime handle. A recording is JSON,
 * and no JSON encoding of a WASM pointer means anything, so this member cannot
 * come from the fixture — the double answers with its own marker instead, and
 * the pipeline is generic in exactly that type so nothing is cast to make it
 * fit. Listing it here rather than dropping the drift check is what keeps a
 * member that SHOULD be recorded from quietly landing on this side.
 */
type SynthesizedMember = 'postContractState' | 'preContractState';

type TranscriptMember = (typeof TRANSCRIPT_MEMBERS)[number] | SynthesizedMember;

type _EveryMemberListed = Assert<
  [Exclude<keyof Ledger8Transcript<ReplayState>, TranscriptMember>] extends [never] ? true : false
>;
type _NoMemberInvented = Assert<
  [Exclude<TranscriptMember, keyof Ledger8Transcript<ReplayState>>] extends [never] ? true : false
>;

/**
 * Reads and decodes the committed `coin-receiver-016` transcript recording.
 *
 * ## What is checked, and what is trusted
 *
 * CHECKED at load: that the file decodes to an object, that it carries the four
 * envelope members, and that its `transcript` carries EVERY member of
 * {@link TRANSCRIPT_MEMBERS} — so a fixture that has fallen behind the
 * pipeline's `Pick` fails loudly here rather than replaying a call that
 * silently produces `undefined` where the runtime produced a value.
 * `privateStateAfter` is the member that made this necessary: it is handed
 * straight back as a call's next private state, so a recording missing it would
 * have every call store nothing over a real private state, with a green suite.
 *
 * TRUSTED: the member VALUES. They are not re-validated shape by shape, because
 * this fixture is not caller input — it is minted from a real ledger 8
 * execution and re-verified against a live one on every run of
 * `packages/protocol/src/test/era-record-coin-receiver.test.ts`, which is a
 * stronger guarantee than any structural check here could give.
 *
 * @returns The decoded recording.
 * @throws Error if the file does not decode to an object, or omits any member
 * the pipeline reads.
 */
export const loadCoinReceiverRecording = (): CoinReceiverRecording => {
  const raw: unknown = JSON.parse(
    readFileSync(hfFixturePath('coin-receiver-016', 'receive-coin-transcript.recording.json'), 'utf8')
  );
  const decoded = decodeRecorded(raw);
  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('the ledger 8 recording did not decode to an object');
  }

  const envelope: Record<string, unknown> = { ...decoded };
  for (const member of ['circuitId', 'coinPublicKey', 'contractAddress', 'receivedCoin', 'preState', 'transcript']) {
    if (!(member in envelope)) {
      throw new Error(`the ledger 8 recording omits '${member}'`);
    }
  }
  const transcript = envelope.transcript;
  if (typeof transcript !== 'object' || transcript === null) {
    throw new Error("the ledger 8 recording's 'transcript' did not decode to an object");
  }
  const transcriptMembers: Record<string, unknown> = { ...transcript };
  for (const member of TRANSCRIPT_MEMBERS) {
    if (!(member in transcriptMembers)) {
      throw new Error(
        `the ledger 8 recording's transcript omits '${member}', which the pipeline reads. Re-mint it ` +
          'with MINT_HF_FIXTURES=1 against packages/protocol/src/test/era-record-coin-receiver.test.ts.'
      );
    }
  }

  return decoded as CoinReceiverRecording;
};

/**
 * The key the doubled constructor hands back when the caller supplied none.
 *
 * The real `executeConstructor` samples one in that case and reports it,
 * because a sampled key exists nowhere else. A fixed marker here is what lets a
 * test tell "the caller's key was threaded through" from "a key was sampled" —
 * two answers a randomly sampled key would make indistinguishable.
 */
export const SAMPLED_SIGNING_KEY = 'replay-sampled-signing-key';

/**
 * The opaque marker the doubled engine hands back as a ledger 8 state.
 *
 * The pipeline is generic in that state and never looks inside it, so a marker
 * is all a replay needs — and the pipeline handing this exact object back is
 * what proves it threaded the value through rather than rebuilding one.
 */
export interface ReplayState {
  readonly replayedCircuitId: string;
}

/** Every era-facade and engine call one operation made, in the order it made them. */
export type OrchestrationLog = string[];

/**
 * What a caller additionally requires the pipeline to have handed the engine.
 *
 * The four members the double checks unconditionally are the ones the recording
 * itself pins. The PRIVATE STATE is not one of them — the recording carries no
 * private state to compare against — so a test that cares about it says so
 * here. Without this the engine answered on four of six inputs, and
 * `privateState: request.privateState` could be replaced with
 * `privateState: undefined` in the pipeline with the whole suite still green:
 * the recording replays regardless, `privateStateAfter` still comes back, and
 * the write-back still happens — against a DEFAULT state.
 */
export interface ReplayExpectations {
  /** The private state the pipeline must have handed the engine. */
  readonly privateState?: unknown;
  /**
   * The BALANCE the pipeline must have handed the engine, on the state itself.
   *
   * Balances live on the contract state, not in the primary state, and the
   * ledger 8 runtime reads them only from a whole contract state. An engine
   * handed anything less executes every circuit against an empty balance, so a
   * circuit reading one back sees zero and the chain refuses the transcript it
   * produced.
   */
  readonly balance?: ContractBalance;
  /**
   * The verifier key the CONSTRUCTOR must be able to read for the recorded
   * circuit.
   *
   * compact-js's `initialize` registers a key against every entry point as it
   * builds the state, so the pipeline derives a reader from the deploy's own
   * `verifierKeys` map. Asserting what that reader answers is what pins the
   * keys written at construction and the keys the composer writes to ONE map --
   * two maps that could disagree is the failure this closes.
   */
  readonly constructorVerifierKey?: Uint8Array;
  /**
   * The private state the pipeline must have handed the CONSTRUCTOR. Separate
   * from the circuit's, because a deploy's is the caller's `initialPrivateState`
   * — `undefined` when none was supplied — where a call's is what the provider
   * held.
   */
  readonly constructorPrivateState?: unknown;
  /**
   * The constructor ARGUMENTS the pipeline must have handed the engine.
   *
   * Separate from the circuit's `args`, which the recording pins for free: the
   * recording answers whatever it is asked, so a deploy that forwarded `[]` in
   * place of the caller's arguments composed and submitted with nothing
   * failing. That is a contract seeded from default arguments, at an address
   * that cannot be deployed over.
   */
  readonly constructorArgs?: readonly unknown[];
  /**
   * The private state the CONSTRUCTOR path answers with, standing in for a
   * constructor that ADVANCED the state it was handed.
   *
   * Omitted, the double threads its input straight back, which is what the real
   * 0.16 runtime does: `{}` in gives `{}` out and `undefined` in gives
   * `undefined` out. That fidelity is also what makes this member necessary —
   * threaded through, the constructor's output and the caller's input are the
   * same value, so a test cannot pin WHICH of the two the pipeline stored.
   */
  readonly advancedConstructorPrivateState?: unknown;
  /**
   * The Zswap local state the CONSTRUCTOR path answers with. Defaults to an
   * empty one — the ordinary constructor mints nothing — so a test that wants a
   * minting constructor says so here rather than the fixture pretending to one.
   */
  readonly constructorZswapLocalState?: ZswapLocalState;
}

/**
 * Builds the engine double: it replays {@link CoinReceiverRecording}, and
 * refuses to replay anything else.
 *
 * @param recording The committed recording to replay.
 * @param log The orchestration log to append each call to.
 * @param constructedState The serialized state the constructor path replays —
 * the committed ledger 8 envelope for this same contract.
 * @param expectations What else the pipeline must have handed the engine.
 * @returns An engine satisfying the pipeline's slice at {@link ReplayState}.
 */
export const createReplayEngine = (
  recording: CoinReceiverRecording,
  log: OrchestrationLog,
  constructedState?: Uint8Array,
  expectations?: ReplayExpectations
): Ledger8ExecutionEngine<ReplayState> => ({
  executeCircuit: (options): Promise<Ledger8Transcript<ReplayState>> => {
    log.push('engine.executeCircuit');
    expect(options.circuitId).toBe(recording.circuitId);
    expect(options.args).toEqual([recording.receivedCoin]);
    expect(options.coinPk).toBe(recording.coinPublicKey);
    // THE REPLAY CONDITION, and unconditional again. The recording is only
    // replayed for the state it was recorded against, so this double cannot
    // answer for a state the real runtime never ran on. Made opt-in during the
    // compact-js migration, which is how a pipeline feeding the wrong state
    // stayed green.
    expect(options.contractState.state).toEqual(recording.preState);
    // The CONTRACT the pipeline threaded through, not merely that one was
    // passed: an engine handed some other object would otherwise replay
    // happily, because the recording answers regardless of what it is given.
    // `provableCircuits` is the map the REAL engine indexes -- asserting on
    // `impureCircuits` instead would pass for a contract whose two maps
    // disagree, which is precisely what the real engine would refuse.
    expect(Object.keys((options.contract as { readonly provableCircuits: object }).provableCircuits)).toContain(
      recording.circuitId
    );
    // The real engine puts this on `block.ownAddress`, and the node re-runs the
    // transcript against it. The recorded context supplies one regardless of
    // what the pipeline passed, so without this an ABSENT or malformed address
    // replays green. It is checked for shape rather than compared against the
    // recording: a call made through a fresh deploy handle legitimately runs at
    // the address that deploy minted, not the one the recording was made at.
    expect(options.address).toMatch(/^[0-9a-f]{64}$/i);
    if (expectations !== undefined && 'privateState' in expectations) {
      expect(options.privateState).toEqual(expectations.privateState);
    }
    if (expectations !== undefined && 'balance' in expectations) {
      expect(options.contractState.balance).toEqual(expectations.balance);
    }
    // The post-call state the real engine answers with is a live handle; the
    // double mints markers DISTINCT from each other, so a test can tell the
    // state a call bound to from the state it ended on.
    return Promise.resolve({
      ...recording.transcript,
      preContractState: { replayedCircuitId: recording.circuitId },
      postContractState: { replayedCircuitId: `${recording.circuitId}:post` }
    });
  },
  // Reimplemented rather than delegated, deliberately: these suites test the
  // ORDER an operation touches the era and the engine in, and this package
  // holds no ledger 8 runtime dependency to delegate through. The real
  // conversion is tested where it lives, in
  // `packages/protocol/src/test/v9-operations.test.ts`.
  reexpressOperationsForLedger9: (entryPoints): Uint8Array => {
    log.push('engine.reexpressOperationsForLedger9');
    const state = new ContractState();
    for (const entryPoint of entryPoints) {
      if (entryPoint.verifierKey === undefined) {
        continue;
      }
      const operation = new ContractOperation();
      operation.verifierKey = entryPoint.verifierKey;
      state.setOperation(entryPoint.circuitId, operation);
    }
    return state.serialize();
  },
  // The ledger 10 twin, built the same way from the ledger 10 runtime: a ledger 8 artifact
  // keeping state under a ledger 10 head needs its entry points re-expressed by the ledger the
  // head is on, not by ledger 9.
  reexpressOperationsForLedger10: (entryPoints): Uint8Array => {
    log.push('engine.reexpressOperationsForLedger10');
    const state = new ContractState10();
    for (const entryPoint of entryPoints) {
      if (entryPoint.verifierKey === undefined) {
        continue;
      }
      const operation = new ContractOperation10();
      operation.verifierKey = entryPoint.verifierKey;
      state.setOperation(entryPoint.circuitId, operation);
    }
    return state.serialize();
  },
  // Nothing in the recording is a maintenance update, so the double refuses one rather than
  // inventing bytes; the maintenance suites install their own engine.
  composeMaintenanceTx: (): Promise<Uint8Array> => {
    log.push('engine.composeMaintenanceTx');
    return Promise.reject(new Error('the replay engine has no recorded maintenance update'));
  },
  executeConstructor: async (options): Promise<Ledger8ConstructedState> => {
    log.push('engine.executeConstructor');
    // Read rather than ignored: the real engine reads it for every entry point
    // the constructor declares, and a pipeline that handed over a reader nobody
    // exercised would look identical here.
    expect(options.coinPk).toBe(recording.coinPublicKey);
    // The real `runLedger8Constructor` refuses a key that is not 32 bytes of
    // hex, by name and before anything runs. A double that took any string
    // would let a pipeline forward a `0x`-prefixed or bech32 key and stay green.
    if (options.signingKey !== undefined && !/^[0-9a-fA-F]{64}$/.test(options.signingKey)) {
      throw new Error(`the signing key '${options.signingKey}' is not the 32 bytes of hex the ledger 8 era reads`);
    }
    const registered = await options.verifierKeys(recording.circuitId);
    // AS STRICT AS THE REAL ENGINE, and unconditionally so. compact-js's
    // `initialize` refuses a circuit the reader answers nothing for, before a
    // state is built at all. A double that accepted one would let a pipeline
    // ship an unanswerable key map and still look green here -- which is the
    // "test double absorbed the consequence" trap this suite exists to close.
    if (registered === undefined) {
      throw new Error(`the verifier-key reader answered for no key for circuit '${recording.circuitId}'`);
    }
    if (expectations?.constructorVerifierKey !== undefined) {
      expect(registered).toEqual(expectations.constructorVerifierKey);
    }
    if (constructedState === undefined) {
      throw new Error('this replay engine was not given a constructed state to replay');
    }
    if (expectations !== undefined && 'constructorPrivateState' in expectations) {
      expect(options.privateState).toEqual(expectations.constructorPrivateState);
    }
    if (expectations !== undefined && 'constructorArgs' in expectations) {
      expect(options.args).toEqual(expectations.constructorArgs);
    }
    return Promise.resolve({
      // Sampled when the caller named none, exactly as the real engine does.
      signingKey: options.signingKey ?? SAMPLED_SIGNING_KEY,
      // The committed ledger 8 envelope for this same contract, which is a
      // real serialized ledger 8 `ContractState` built from the real
      // constructor's own primary state. It already DECLARES `receive_coin`, so
      // a deploy composed from it must be given a key map naming exactly that
      // entry point — which is the validation the deploy composition performs.
      contractState: { serialize: (): Uint8Array => constructedState },
      // Threaded back, as the real 0.16 runtime threads it: a constructor that
      // writes no private state hands its input out again, so `undefined` in is
      // `undefined` out and not an empty object conjured by the double.
      privateState:
        expectations !== undefined && 'advancedConstructorPrivateState' in expectations
          ? expectations.advancedConstructorPrivateState
          : options.privateState,
      zswapLocalState: expectations?.constructorZswapLocalState ?? {
        coinPublicKey: recording.coinPublicKey,
        currentIndex: 0n,
        inputs: [],
        outputs: []
      }
    });
  }
});

/**
 * Wraps a real era facade so every call onto it is logged, without changing
 * what it does.
 *
 * The era objects `loadLedgerEra` hands out are FROZEN, so they cannot be
 * spied on in place; and they must stay real, because the whole point of these
 * suites is that the recorded transcript composes on a genuine ledger. A
 * delegating wrapper is what gives the orchestration order an observable trace
 * while leaving every answer the era's own.
 *
 * Built as a plain object literal satisfying {@link LedgerEraFacade} rather than as a
 * proxy or a cast, so the compiler checks the wrapper against the very
 * interface the pipeline consumes.
 *
 * @param era The real era facade.
 * @param log The orchestration log to append each call to. Entries name the
 * era that served the call (`era.v8.composeCallTx`), so a test spanning both
 * eras can pin WHICH one ran each step and not merely the step order.
 * @param onComposeCall Optional inspection of the call options, run before the
 * era composes them.
 * @returns A facade that logs and delegates.
 */
export const recordEraCalls = (
  era: LedgerEraFacade,
  log: OrchestrationLog,
  onComposeCall?: (options: ComposeCallOptions) => void,
  onZswapOffer?: (offers: { readonly guaranteedBytes?: Uint8Array; readonly fallibleBytes?: Uint8Array }) => void
): LedgerEraFacade => ({
  version: era.version,
  extractState: (raw) => {
    log.push(`era.${era.version}.extractState`);
    return era.extractState(raw);
  },
  decodeContractState: (raw) => {
    log.push(`era.${era.version}.decodeContractState`);
    return era.decodeContractState(raw);
  },
  composeCallTx: (options) => {
    log.push(`era.${era.version}.composeCallTx`);
    onComposeCall?.(options);
    const { zswapOffer } = options;
    if (zswapOffer === undefined) {
      return era.composeCallTx(options);
    }
    // Logged like every other era call, so a test can count how often the offer is
    // built: the composer resolves the split once and calls back once, and a
    // second entry here would mean that stopped being true.
    return era.composeCallTx({
      ...options,
      zswapOffer: (partitions) => {
        log.push(`era.${era.version}.zswapOffer`);
        const offers = zswapOffer(partitions);
        onZswapOffer?.(offers);
        return offers;
      }
    });
  },
  composeDeployTx: (options) => {
    log.push(`era.${era.version}.composeDeployTx`);
    return era.composeDeployTx(options);
  }
});
