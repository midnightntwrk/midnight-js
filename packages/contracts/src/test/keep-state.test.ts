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
 * The KEEP-STATE pipeline: a previous-toolchain contract called against a
 * POST-FORK network head, composing on the current ledger.
 *
 * This is `./v8-native.test.ts`'s twin. The contract, the committed recording
 * and the pipeline are the same; what differs is which era object the pipeline
 * is handed and, consequently, which ledger tags the transaction and which payload
 * variant it hands the providers. Read the two files together — the
 * orchestration order assertion is deliberately IDENTICAL in both, because the
 * claim under test is that the two paths differ only in the era object.
 *
 * `wrapKeepStateCall` is absent from that order on purpose, and it is worth
 * saying why here of all places, since the method is named for this path: the
 * current era's own `composeCallTx` reaches exactly the same call-assembly step
 * the wrap reaches, so calling both would bind the call twice; and the wrap's
 * result is a live ledger handle, which may not cross this package boundary at
 * all. With the pipelines composed this way, `wrapKeepStateCall` consequently
 * has no consumer.
 */

import { readFileSync } from 'node:fs';

import type * as Protocol from '@midnightntwrk/midnight-js-protocol';
import {
  type ComposeCallOptions,
  type ContractBalance,
  type Ledger8CircuitOptions,
  type Ledger8Engine,
  type Ledger8EngineContract,
  type LedgerEraFacade,
  loadLedger8Protocol,
  loadLedgerEra} from '@midnightntwrk/midnight-js-protocol';
import { InvalidArgumentError, PROTOCOL_ERROR_CODES, UnknownLedgerEraError } from '@midnightntwrk/midnight-js-protocol/errors';
import { ContractState, LedgerParameters } from '@midnightntwrk/midnight-js-protocol/v9';
import {
  ContractState as ContractState10,
  LedgerParameters as LedgerParameters10
} from '@midnightntwrk/midnight-js-protocol/v10';
import { LEDGER_STATE_TAGS } from '@midnightntwrk/midnight-js-protocol/version';
import {
  type ContractStateAndParametersRead,
  type ContractStateRead,
  type FinalizedTx,
  InvalidSerializedStateError,
  LedgerTransaction,
  SerializedContractState,
  SerializedLedgerParameters,
  type UnboundTx,
  type UnprovenTx,
  type ZKConfigProvider
} from '@midnightntwrk/midnight-js-types';
import { CONTRACTS_ERROR_CODES, hasErrorCode } from '@midnightntwrk/midnight-js-utils';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  EraInvariantViolationError,
  EraMismatchError,
  IndexerInconsistencyError,
  LedgerParametersUnservedError,  NetworkVersionStateMismatchError,
  PublicStatesEraMismatchError,
  VerifierKeyMismatchError
} from '../errors';
import {
  type Ledger8ExecuteRequest,
  type Ledger8MaintenanceRequest,
  runLedger8CallPipeline
} from '../internal/ledger8-pipeline';
import { createEncryptionPublicKeyResolver } from '../internal/utils';
import type { Ledger8CallOptionsWithInitialStates, Ledger8CallTxOptions, Ledger8ContractProviders } from '../ledger8-contract';
import { submitCallTx } from '../submit-call-tx';
import { submitTx } from '../submit-tx';
import { createLedger8UnprovenCallTx, createLedger8UnprovenCallTxFromInitialStates } from '../unproven-call-tx';
import { finalizedLike, handles, unboundLike } from './ledger-transaction-fixtures';
import type { CoinReceiver016Contract, CoinReceiver016Module } from './ledger8-fixture-types';

/**
 * A minimal contract instantiation for the option-shape pins below. They are
 * about which OPTIONS the engine requires, not about any particular artifact,
 * so the narrowest contract that satisfies compact-js's constraint is used.
 */
type AnyLedger8EngineContract = Ledger8EngineContract;
import {
  type CoinReceiverRecording,
  createReplayEngine,
  hfFixturePath,
  LEDGER8_TX_TAG,
  LEDGER9_TX_TAG,
  loadCoinReceiverRecording,
  type OrchestrationLog,
  readHfHexFixture,
  recordEraCalls,
  type ReplayState,
  txTagPrefix
} from './ledger8-replay';
import { contractStateAndParametersRead, contractStateRead, createMockFinalizedTxData, createMockLedger8FinalizedTxData, createMockProviders } from './test-mocks';
import type { Assert, MutuallyAssignable } from './type-assertions';

// See `./v8-native.test.ts` for both redirects: the artifact's own runtime
// check needs an import-time stub, and the ledger 8 engine acquisition is
// replaced so this package never acquires the ledger 8 runtime. Everything else
// on the protocol barrel stays real, `loadLedgerEra` above all.
vi.mock('@midnight-ntwrk/compact-runtime', () => import('./ledger8-runtime-stub'));

const engineSlot = vi.hoisted((): { engine?: unknown } => ({}));

vi.mock('@midnightntwrk/midnight-js-protocol', async (importOriginal) => {
  const actual = await importOriginal<typeof Protocol>();
  return {
    ...actual,
    loadLedger8Engine: (): Promise<unknown> => {
      if (engineSlot.engine === undefined) {
        return Promise.reject(new Error('no replay engine installed for this test'));
      }
      return Promise.resolve(engineSlot.engine);
    }
  };
});

const CIRCUIT_ID = 'receive_coin';
const NETWORK_ID = 'undeployed';
const PRE_FORK_PROTOCOL_VERSION = 1_000_000;
const POST_FORK_PROTOCOL_VERSION = 2_000_000;

/** A node 3.x protocol version, which the resolver maps to ledger 10. */
const LEDGER10_PROTOCOL_VERSION = 3_000_000;

// THE STAND-IN KEY -- see `./v8-native.test.ts` for the full note. The
// byte-match below passes ONLY because both sides use the same stand-in:
// `coin-receiver-016` has no verifier key of its own in this repo.
const STAND_IN_VERIFIER_KEY = Uint8Array.from(
  readFileSync(hfFixturePath('twin-contract', 'compiled', 'keys', 'increment.verifier'))
);

interface SeenPayloads {
  proveTx?: UnprovenTx;
  balanceTx?: UnboundTx;
  submitTx?: FinalizedTx;
  /** What `proveTx` answered with, so the next stage can be checked against it. */
  proven?: UnboundTx;
  /** What `balanceTx` answered with. */
  balanced?: FinalizedTx;
}

type Ledger8Providers = Ledger8ContractProviders<CoinReceiver016Contract, typeof CIRCUIT_ID> & {
  readonly seen: SeenPayloads;
};

// Served from the SAME read as `raw`, which is what a real provider does and what the pipeline
// now requires. The initial parameters stand in for the content -- a chain serves different
// numbers -- but they are the CURRENT era's bytes, which is what dates them to this block.
const rawState = (raw: Uint8Array, protocolVersion: number): ContractStateAndParametersRead =>
  contractStateAndParametersRead(raw, protocolVersion, LedgerParameters.initialParameters().serialize());

/**
 * The post-SECOND-fork record: a ledger 8 envelope still served, on a block ledger 10 dates. Built
 * through the same helper as every other read here — v9 and v10 share a `ledger-parameters` tag, so
 * the block is what dates these parameters, and the helper now does that for both eras.
 */
const rawLedger10State = (raw: Uint8Array): ContractStateAndParametersRead =>
  contractStateAndParametersRead(raw, LEDGER10_PROTOCOL_VERSION, LedgerParameters10.initialParameters().serialize());

/**
 * A record whose parameters are dated to an era the block cannot have served. No honest provider
 * builds one — `contractStateAndParametersRead` dates parameters by the block, as the indexer
 * provider does — so the era is named here explicitly, which is what makes this the mismatch the
 * pipeline's own guard is asked about rather than one the record builder would have caught.
 */
const parametersOfAnotherEra = (
  raw: Uint8Array,
  protocolVersion: number,
  ledgerParameters: Uint8Array,
  parametersEra: 'v8' | 'v9' | 'v10'
): ContractStateAndParametersRead => ({
  ...contractStateRead(raw, protocolVersion),
  ledgerParameters: SerializedLedgerParameters.fromBytes(parametersEra, ledgerParameters)
});

/**
 * The same record with the block's parameters missing, which is what a `PublicDataProvider` written
 * in JavaScript, out of reach of the provider types, can still produce.
 */
const rawStateWithoutParameters = (raw: Uint8Array, protocolVersion: number): ContractStateRead =>
  contractStateRead(raw, protocolVersion);

describe('the keep-state pipeline (previous-toolchain contract, post-fork head)', () => {
  let recording: CoinReceiverRecording;
  let contract: CoinReceiver016Contract;
  let currentEra: LedgerEraFacade;
  let ledger8Era: LedgerEraFacade;
  let ledger9Envelope: Uint8Array;
  let v6Envelope: Uint8Array;

  beforeAll(async () => {
    recording = loadCoinReceiverRecording();
    ledger9Envelope = readHfHexFixture('coin-receiver-016', 'state-v9.hex');
    v6Envelope = readHfHexFixture('coin-receiver-016', 'state-v6-envelope.hex');
    const module: CoinReceiver016Module = await import(
      /* @vite-ignore */ hfFixturePath('coin-receiver-016', 'compiled', 'contract', 'index.js')
    );
    contract = new module.Contract({});
    currentEra = await loadLedgerEra('v9');
    ledger8Era = await loadLedgerEra('v8');
  });

  beforeEach(() => {
    engineSlot.engine = createReplayEngine(loadCoinReceiverRecording(), []);
  });

  const postForkProviders = (envelope: Uint8Array): Ledger8Providers => {
    const zkConfigProvider: ZKConfigProvider<typeof CIRCUIT_ID> = {
      getArtifactRuntimeVersion: vi.fn().mockResolvedValue('0.16.0'),
      // Declares no on-chain runtime line, which is how a pre-compactc-0.38 artifact set
      // resolves: from `runtime-version` alone.
      getArtifactOnchainRuntimeVersion: vi.fn().mockResolvedValue(undefined),
      getVerifierKeys: vi.fn(),
      getZKIR: vi.fn(),
      getProverKey: vi.fn(),
      getVerifierKey: vi.fn().mockResolvedValue(STAND_IN_VERIFIER_KEY),
      get: vi.fn(),
      asKeyMaterialProvider: vi.fn()
    };
    const providers: Ledger8ContractProviders<CoinReceiver016Contract, typeof CIRCUIT_ID> = {
      ...createMockProviders(),
      zkConfigProvider
    };
    const seen: SeenPayloads = {};

    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(POST_FORK_PROTOCOL_VERSION);
    providers.publicDataProvider.queryContractState = vi
      .fn()
      .mockResolvedValue(rawState(envelope, POST_FORK_PROTOCOL_VERSION));
    providers.publicDataProvider.watchForTxData = vi.fn().mockResolvedValue(createMockFinalizedTxData());
    providers.walletProvider.getCoinPublicKey = (): string => recording.coinPublicKey;
    providers.proofProvider.proveTx = vi.fn().mockImplementation(async (tx: UnprovenTx) => {
      seen.proveTx = tx;
      seen.proven = await unboundLike(tx);
      return seen.proven;
    });
    providers.walletProvider.balanceTx = vi.fn().mockImplementation(async (tx: UnboundTx) => {
      seen.balanceTx = tx;
      seen.balanced = await finalizedLike(tx);
      return seen.balanced;
    });
    providers.midnightProvider.submitTx = vi.fn().mockImplementation((tx: FinalizedTx) => {
      seen.submitTx = tx;
      return Promise.resolve('keep-state-tx-id');
    });

    return { ...providers, seen };
  };

  const callOptions = (): Ledger8CallTxOptions<CoinReceiver016Contract, typeof CIRCUIT_ID> => ({
    compiledContract: contract,
    contractAddress: recording.contractAddress,
    circuitId: CIRCUIT_ID,
    args: [recording.receivedCoin]
  });

  it('composes the recorded call on the CURRENT ledger, in the same fixed order as the ledger 8 path', async () => {
    const log: OrchestrationLog = [];
    let composed: ComposeCallOptions | undefined;
    const providers = postForkProviders(v6Envelope);

    const result = await runLedger8CallPipeline<ReplayState>({
      era: recordEraCalls(currentEra, log, (options) => {
        composed = options;
      }),
      ledger8Era: recordEraCalls(ledger8Era, log),
      engine: createReplayEngine(recording, log),
      publicDataProvider: providers.publicDataProvider,
      head: 'v9',
      contract,
      contractAddress: recording.contractAddress,
      circuitId: CIRCUIT_ID,
      args: [recording.receivedCoin],
      coinPublicKey: recording.coinPublicKey,
      privateState: {},
      localVerifierKey: STAND_IN_VERIFIER_KEY,
      networkId: NETWORK_ID,
      ttl: new Date(Date.now() + 3_600_000),
      encryptionPublicKey: createEncryptionPublicKeyResolver(
        NETWORK_ID,
        recording.coinPublicKey,
        providers.walletProvider.getEncryptionPublicKey()
      )
    });

    // IDENTICAL to the ledger 8 path's order, which is the claim: the two paths
    // differ only in which era object they are handed. `wrapKeepStateCall` is
    // not in it -- see this file's own header for why. The transcript crosses
    // UNPARTITIONED: the composer draws the split once and hands it back through
    // the offer factory, so there is no second split to disagree with it.
    // The order is the ledger 8 path's, plus the one step that only keep-state
    // needs. Read the ERAS in it, not just the names: the two reads are the
    // LEDGER 8 era's -- it is the only one that can read these bytes -- and
    // everything after execution is the CURRENT era's. That split IS
    // keep-state, and the log NAMES the era for each step, so this pins which
    // one served it rather than only the order they ran in.
    expect(log).toEqual([
      'era.v8.extractState',
      'era.v8.decodeContractState',
      'engine.executeCircuit',
      // The re-expression step sits between these two and is NOT logged: it is a plain import,
      // not an engine method, so the replay double cannot see it. The assertions below pin it
      // by deserializing the registry the composer was handed, which names its era outright.
      'era.v9.composeCallTx',
      // The CURRENT era's, inside its own composition: the split is drawn by the
      // era that composes, so the offer is routed against the same pair the
      // composer used. Pre-fork that is the ledger 8 era; here the two differ,
      // which is why the era is pinned.
      'era.v9.zswapOffer'
    ]);
    expect(composed?.calls).toHaveLength(1);
    expect(composed?.calls[0]?.transcript.kind).toBe('unpartitioned');

    // NOT the chain's own bytes: the current composer cannot deserialize a
    // ledger 8 envelope at all. What it gets is the operation registry
    // re-expressed in its own era...
    const registry = composed?.calls[0]?.contractStateBytes;
    expect(registry).toBeDefined();
    expect(registry).not.toBe(v6Envelope);

    // ...carrying the SAME verifier key the chain holds, which is what makes
    // the re-expression faithful rather than a substitution.
    const chainKey = ledger8Era.decodeContractState(v6Envelope).entryPoints.find(
      (entryPoint) => entryPoint.circuitId === CIRCUIT_ID
    )?.verifierKey;
    expect(chainKey).toBeDefined();
    expect(ContractState.deserialize(registry!).operation(CIRCUIT_ID)?.verifierKey).toEqual(chainKey);

    // The CURRENT era tagged this one, and the ledger 8 tag does not match it.
    expect(result.unprovenTx.era).toBe('v9');
    expect(txTagPrefix(result.unprovenTx.serialize(), LEDGER9_TX_TAG)).toBe(LEDGER9_TX_TAG);
    expect(txTagPrefix(result.unprovenTx.serialize(), LEDGER8_TX_TAG)).not.toBe(LEDGER8_TX_TAG);
  });

  it('re-expresses the registry for the LEDGER 10 era when the head has crossed the second fork', async () => {
    const log: OrchestrationLog = [];
    let composed: ComposeCallOptions | undefined;
    const providers = postForkProviders(v6Envelope);
    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(LEDGER10_PROTOCOL_VERSION);
    providers.publicDataProvider.queryContractState = vi.fn().mockResolvedValue(rawLedger10State(v6Envelope));
    const ledger10Era = await loadLedgerEra('v10');

    const result = await runLedger8CallPipeline<ReplayState>({
      era: recordEraCalls(ledger10Era, log, (options) => {
        composed = options;
      }),
      ledger8Era: recordEraCalls(ledger8Era, log),
      engine: createReplayEngine(recording, log),
      publicDataProvider: providers.publicDataProvider,
      head: 'v10',
      contract,
      contractAddress: recording.contractAddress,
      circuitId: CIRCUIT_ID,
      args: [recording.receivedCoin],
      coinPublicKey: recording.coinPublicKey,
      privateState: {},
      localVerifierKey: STAND_IN_VERIFIER_KEY,
      networkId: NETWORK_ID,
      ttl: new Date(Date.now() + 3_600_000),
      encryptionPublicKey: createEncryptionPublicKeyResolver(
        NETWORK_ID,
        recording.coinPublicKey,
        providers.walletProvider.getEncryptionPublicKey()
      )
    });

    // The registry the composer was handed is a LEDGER 10 contract state: re-expressed for the head
    // that will read it, not for the era one fork back.
    const registry = composed?.calls[0]?.contractStateBytes;
    expect(registry).toBeDefined();
    expect(() => ContractState10.deserialize(registry!)).not.toThrow();
    expect(() => ContractState.deserialize(registry!)).toThrow();

    expect(result.unprovenTx.era).toBe('v10');
  });

  it('carries the recorded coin movement in the GUARANTEED segment here too', async () => {
    const log: OrchestrationLog = [];
    const providers = postForkProviders(v6Envelope);

    const result = await runLedger8CallPipeline<ReplayState>({
      era: currentEra,
      ledger8Era,
      engine: createReplayEngine(recording, log),
      publicDataProvider: providers.publicDataProvider,
      head: 'v9',
      contract,
      contractAddress: recording.contractAddress,
      circuitId: CIRCUIT_ID,
      args: [recording.receivedCoin],
      coinPublicKey: recording.coinPublicKey,
      privateState: {},
      localVerifierKey: STAND_IN_VERIFIER_KEY,
      networkId: NETWORK_ID,
      ttl: new Date(Date.now() + 3_600_000),
      encryptionPublicKey: createEncryptionPublicKeyResolver(
        NETWORK_ID,
        recording.coinPublicKey,
        providers.walletProvider.getEncryptionPublicKey()
      )
    });

    // GUARANTEED because this recording's ops PARTITION that way, not because
    // the path cannot route: this path resolves the split before it builds the
    // offer too. See the ledger 8 path's 'routes a coin the partition places in
    // the fallible half' for the other direction.
    expect(result.guaranteedZswapOfferBytes).toBeInstanceOf(Uint8Array);
    expect(result.fallibleZswapOfferBytes).toBeUndefined();
  });

  // The balance is the one part of the chain state the down-converted value
  // cannot carry: it lives beside `.data` on the ledger's own `ContractState`.
  // Without this the engine ran every circuit against an empty balance, and the
  // only thing that caught it was the node refusing the resulting transcript.
  //
  // THE HOLDING IS STUBBED ONTO THE DECODER, and both halves of that matter.
  // The committed envelope holds NOTHING -- every `.hex` fixture in this repo
  // does -- so an expectation read off it would be an empty map, and the
  // regression this test is named for, a pipeline hard-coding `new Map()`,
  // would satisfy it. And the expected map is written HERE as a literal rather
  // than taken from `decodeContractState`, because deriving it from the very
  // function the pipeline calls would satisfy the assertion whatever that
  // function returned. What is under test is the PIPELINE's carrying, so the
  // decoder is the place to stub; that the real decoder reads a real ledger 8
  // balance is `shared-contract-state.test.ts`'s claim, not this one's.
  it('hands the engine the contract balance the chain state declares, not an empty one', async () => {
    const log: OrchestrationLog = [];
    const providers = postForkProviders(v6Envelope);
    const heldColour = { tag: 'unshielded', raw: 'ab'.repeat(32) } as const;
    const held: ContractBalance = new Map([[heldColour, 1_000n]]);
    const ledger8EraHolding: LedgerEraFacade = {
      ...ledger8Era,
      decodeContractState: (raw) => ({ ...ledger8Era.decodeContractState(raw), balance: held })
    };

    await runLedger8CallPipeline<ReplayState>({
      era: currentEra,
      ledger8Era: ledger8EraHolding,
      engine: createReplayEngine(recording, log, undefined, { balance: held }),
      publicDataProvider: providers.publicDataProvider,
      head: 'v9',
      contract,
      contractAddress: recording.contractAddress,
      circuitId: CIRCUIT_ID,
      args: [recording.receivedCoin],
      coinPublicKey: recording.coinPublicKey,
      privateState: {},
      localVerifierKey: STAND_IN_VERIFIER_KEY,
      networkId: NETWORK_ID,
      ttl: new Date(Date.now() + 3_600_000),
      encryptionPublicKey: createEncryptionPublicKeyResolver(
        NETWORK_ID,
        recording.coinPublicKey,
        providers.walletProvider.getEncryptionPublicKey()
      )
    });

    // The engine double asserts the VALUE as it receives it; this pins that the
    // step ran at all, so a double that was never called cannot read as a pass.
    expect(log).toContain('engine.executeCircuit');
  });

  it('REFUSES a finalized record from the era the head it composed on had already left', async () => {
    const providers = postForkProviders(v6Envelope);
    // The keep-state direction of the same guard. This flow ran the LEDGER 8
    // pipeline against a POST-FORK head, so the transaction was composed and
    // submitted as `'v9'` and can only have been recorded as `'v9'`. A `'v8'`
    // record here is the read surface answering for an era the chain has left.
    //
    // Note what is NOT being asserted: that `era` and `version` must agree.
    // They legitimately disagree on this path -- `era: 'v8'` with
    // `version: 'v9'` IS keep-state, and the happy path below relies on it.
    // What must agree is the record and the HEAD the operation resolved.
    providers.publicDataProvider.watchForTxData = vi
      .fn()
      .mockResolvedValue(createMockLedger8FinalizedTxData());

    const rejection = await submitCallTx(providers, callOptions()).then(
      () => undefined,
      (error: unknown) => error
    );

    expect(rejection).toBeInstanceOf(EraInvariantViolationError);
    expect(hasErrorCode(rejection, CONTRACTS_ERROR_CODES.ERA_INVARIANT_VIOLATION)).toBe(true);
    expect((rejection as EraInvariantViolationError).method).toBe('watchForTxData');
    expect((rejection as EraInvariantViolationError).expected).toBe('v9');
    expect((rejection as EraInvariantViolationError).circuitId).toBe(CIRCUIT_ID);
  });

  it('completes a call through the unchanged submitCallTx, reading the head ONCE and the state ONCE', async () => {
    const providers = postForkProviders(v6Envelope);

    const finalized = await submitCallTx(providers, callOptions());

    expect(finalized.circuitId).toBe(CIRCUIT_ID);
    expect(providers.publicDataProvider.watchForTxData).toHaveBeenCalledWith('keep-state-tx-id');
    expect(providers.publicDataProvider.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
    expect(providers.publicDataProvider.queryContractState).toHaveBeenCalledTimes(1);
  });

  it('createLedger8UnprovenCallTx builds a v9 keep-state handle that submitTx submits on this head', async () => {
    const providers = postForkProviders(v6Envelope);

    const built = await createLedger8UnprovenCallTx(providers, callOptions());
    const record = await submitTx(providers, { unprovenTx: built.private.unprovenTx, circuitId: CIRCUIT_ID });

    expect(built.era).toBe('v8');
    expect(built.private.unprovenTx.era).toBe('v9');
    expect(providers.seen.proveTx).toBe(built.private.unprovenTx);
    expect(record.era).toBe('v9');
  });

  describe('createLedger8UnprovenCallTxFromInitialStates', () => {
    const fromStates = async (
      providers: Ledger8Providers,
      states: Pick<
        Ledger8CallOptionsWithInitialStates<CoinReceiver016Contract, typeof CIRCUIT_ID>,
        'head' | 'initialContractState' | 'ledgerParameters'
      >
    ) =>
      createLedger8UnprovenCallTxFromInitialStates(
        providers.zkConfigProvider,
        {
          ...callOptions(),
          ...states,
          coinPublicKey: recording.coinPublicKey,
          config: { networkId: NETWORK_ID, ttlSeconds: 3600 }
        },
        providers.walletProvider.getEncryptionPublicKey()
      );

    const ledger9Parameters = () => SerializedLedgerParameters.fromBytes('v9', LedgerParameters.initialParameters().serialize());

    it('builds a v9 keep-state handle from a ledger 8 state the caller read, reading nothing from the network', async () => {
      const providers = postForkProviders(v6Envelope);

      const built = await fromStates(providers, {
        head: 'v9',
        initialContractState: SerializedContractState.fromBytes('v8', v6Envelope),
        ledgerParameters: ledger9Parameters()
      });

      expect(built.era).toBe('v8');
      expect(built.private.unprovenTx.era).toBe('v9');
      expect(built.private.result).toStrictEqual(recording.transcript.result);
      expect(providers.publicDataProvider.queryLatestProtocolVersion).not.toHaveBeenCalled();
      expect(providers.publicDataProvider.queryContractState).not.toHaveBeenCalled();
      expect(providers.proofProvider.proveTx).not.toHaveBeenCalled();
    });

    it('builds a v9 handle from a ledger 9 state the caller read', async () => {
      const providers = postForkProviders(ledger9Envelope);

      const built = await fromStates(providers, {
        head: 'v9',
        initialContractState: SerializedContractState.fromBytes('v9', ledger9Envelope),
        ledgerParameters: ledger9Parameters()
      });

      expect(built.private.unprovenTx.era).toBe('v9');
    });

    it('refuses a ledger 9 state on a ledger 8 head as a caller mistake, not a fork crossing', async () => {
      const providers = postForkProviders(ledger9Envelope);

      const rejection = await fromStates(providers, {
        head: 'v8',
        initialContractState: SerializedContractState.fromBytes('v9', ledger9Envelope),
        ledgerParameters: ledger9Parameters()
      }).catch((error: unknown) => error);

      expect(rejection).toBeInstanceOf(InvalidArgumentError);
      expect((rejection as InvalidArgumentError).message).toContain('options.initialContractState');
      expect((rejection as InvalidArgumentError).message).toContain('options.head');
      expect(providers.publicDataProvider.queryLatestProtocolVersion).not.toHaveBeenCalled();
      expect(providers.zkConfigProvider.getVerifierKey).not.toHaveBeenCalled();
    });

    it('refuses a head that names no ledger era before comparing it with the state', async () => {
      const providers = postForkProviders(v6Envelope);

      const rejection = await fromStates(providers, {
        // @ts-expect-error - a JavaScript caller that left the head out
        head: undefined,
        initialContractState: SerializedContractState.fromBytes('v8', v6Envelope),
        ledgerParameters: ledger9Parameters()
      }).catch((error: unknown) => error);

      expect(rejection).toBeInstanceOf(UnknownLedgerEraError);
      expect(providers.zkConfigProvider.getVerifierKey).not.toHaveBeenCalled();
    });

    it('refuses ledger parameters of another era than the head, before the circuit runs', async () => {
      const providers = postForkProviders(v6Envelope);
      const { LedgerParameters: Ledger8Parameters } = await loadLedger8Protocol();
      const log: OrchestrationLog = [];
      engineSlot.engine = createReplayEngine(recording, log);

      const rejection = await fromStates(providers, {
        head: 'v9',
        initialContractState: SerializedContractState.fromBytes('v8', v6Envelope),
        ledgerParameters: SerializedLedgerParameters.fromBytes('v8', Ledger8Parameters.initialParameters().serialize())
      }).catch((error: unknown) => error);

      expect(rejection).toBeInstanceOf(PublicStatesEraMismatchError);
      expect(log).not.toContain('engine.executeCircuit');
    });

    const callFromStatesWith = (providers: Ledger8Providers, states: Record<string, unknown>): Promise<unknown> =>
      Reflect.apply(createLedger8UnprovenCallTxFromInitialStates, undefined, [
        providers.zkConfigProvider,
        {
          ...callOptions(),
          head: 'v9',
          ledgerParameters: ledger9Parameters(),
          ...states,
          coinPublicKey: recording.coinPublicKey,
          config: { networkId: NETWORK_ID, ttlSeconds: 3600 }
        },
        providers.walletProvider.getEncryptionPublicKey()
      ]);

    it('refuses a state from another types copy labelled with an era its bytes do not carry', async () => {
      const providers = postForkProviders(ledger9Envelope);
      const mislabelled = { era: 'v8', serialize: () => ledger9Envelope };

      const rejection = await callFromStatesWith(providers, { initialContractState: mislabelled }).catch((error: unknown) => error);

      expect(rejection).toBeInstanceOf(InvalidSerializedStateError);
      expect(providers.zkConfigProvider.getVerifierKey).not.toHaveBeenCalled();
    });

    it('accepts states made by a second installed copy of the types package', async () => {
      const providers = postForkProviders(v6Envelope);
      const fromAnotherTypesCopy = (state: { readonly era: string; serialize(): Uint8Array }) => ({
        era: state.era,
        serialize: () => state.serialize()
      });

      const built = await callFromStatesWith(providers, {
        initialContractState: fromAnotherTypesCopy(SerializedContractState.fromBytes('v8', v6Envelope)),
        ledgerParameters: fromAnotherTypesCopy(ledger9Parameters())
      });

      expect(built).toMatchObject({ era: 'v8', private: { unprovenTx: { era: 'v9' } } });
    });

    it.each([
      ['initialContractState', () => ContractState.deserialize(ledger9Envelope)],
      ['ledgerParameters', () => LedgerParameters.initialParameters()]
    ] as const)('refuses a decoded object in place of %s before the circuit runs', async (field, decoded) => {
      const providers = postForkProviders(v6Envelope);
      const log: OrchestrationLog = [];
      engineSlot.engine = createReplayEngine(recording, log);

      const rejection = await callFromStatesWith(providers, {
        initialContractState: SerializedContractState.fromBytes('v8', v6Envelope),
        [field]: decoded()
      }).catch((error: unknown) => error);

      expect(rejection).toBeInstanceOf(InvalidArgumentError);
      expect(rejection).toMatchObject({ message: expect.stringMatching(new RegExp(`^options\\.${field} is not a Serialized`)) });
      expect(log).not.toContain('engine.executeCircuit');
    });

    it('refuses a state whose era this build does not know as an unknown ledger era', async () => {
      const providers = postForkProviders(v6Envelope);
      const fromNewerTypesCopy = { era: 'v11', serialize: () => v6Envelope };

      const rejection = await callFromStatesWith(providers, { initialContractState: fromNewerTypesCopy }).catch(
        (error: unknown) => error
      );

      expect(rejection).toBeInstanceOf(UnknownLedgerEraError);
      expect(rejection).toMatchObject({ requestedVersion: 'v11' });
      expect(providers.zkConfigProvider.getVerifierKey).not.toHaveBeenCalled();
    });

    it('refuses forged bytes behind a valid tag with a coded error before the circuit runs', async () => {
      const providers = postForkProviders(v6Envelope);
      const log: OrchestrationLog = [];
      engineSlot.engine = createReplayEngine(recording, log);
      const forged = SerializedContractState.fromBytes('v8', new TextEncoder().encode(`${LEDGER_STATE_TAGS.ContractState.v8}:forged`));

      const rejection = await callFromStatesWith(providers, { initialContractState: forged }).catch((error: unknown) => error);

      expect(rejection).toMatchObject({ code: PROTOCOL_ERROR_CODES.STATE_DECODE_FAILED, category: 'INTEGRITY' });
      expect(log).not.toContain('engine.executeCircuit');
    });

    it('refuses a state of another kind before the circuit runs', async () => {
      const providers = postForkProviders(v6Envelope);

      const rejection = await callFromStatesWith(providers, { initialContractState: ledger9Parameters() }).catch(
        (error: unknown) => error
      );

      expect(rejection).toBeInstanceOf(InvalidSerializedStateError);
      expect(rejection).toMatchObject({ kind: 'ContractState', reason: 'tag-mismatch' });
    });
  });

  it('passes the providers.config TTL to the wallet on the current-era path', async () => {
    const providers = { ...postForkProviders(v6Envelope), config: { networkId: 'undeployed', ttlSeconds: 30 } };
    const before = Date.now();

    await submitCallTx(providers, callOptions());

    const ttl = vi.mocked(providers.walletProvider.balanceTx).mock.calls[0]?.[1];
    expect(ttl?.getTime()).toBeGreaterThanOrEqual(before + 30_000);
    expect(ttl?.getTime()).toBeLessThanOrEqual(Date.now() + 30_000);
  });

  it('hands every provider method a v9 handle', async () => {
    const providers = postForkProviders(v6Envelope);

    await submitCallTx(providers, callOptions());

    // The handle's era names the LEDGER RUNTIME that produced the transaction, not
    // the toolchain that produced the contract. A keep-state transaction is an
    // ordinary current-era transaction that happens to carry a ledger 8
    // call, so it crosses as a v9 handle. Sealing it `'v8'` would claim the
    // ledger 8 runtime built it, which is false.
    expect(LedgerTransaction.isLedgerTransaction(providers.seen.proveTx)).toBe(true);
    expect(providers.seen.proveTx?.era).toBe('v9');
    expect(providers.seen.proveTx?.stage).toBe('Unproven');
    // THE CHAIN: `balanceTx` must receive exactly what `proveTx` answered, and
    // `submitTx` exactly what `balanceTx` answered. The stand-in answers are in
    // the era they were handed, so an era assertion on them would hold by
    // construction.
    expect(providers.seen.balanceTx).toBe(providers.seen.proven);
    expect(providers.seen.submitTx).toBe(providers.seen.balanced);
  });

  it('refuses a provider that answers this current-era flow in the ledger 8 era', async () => {
    const providers = postForkProviders(v6Envelope);
    // A broken or mis-pointed provider: it accepted a v9 handle and answered
    // with a v8 one. Nothing in the provider method types ties a provider's
    // output era to its input era, so this is checked rather than assumed.
    providers.proofProvider.proveTx = vi.fn().mockResolvedValue(await handles.v8.Unbound());

    let caught: unknown;
    try {
      await submitCallTx(providers, callOptions());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(EraInvariantViolationError);
    expect((caught as EraInvariantViolationError).method).toBe('proveTx');
    expect((caught as EraInvariantViolationError).circuitId).toBe(CIRCUIT_ID);
    expect((caught as EraInvariantViolationError).expected).toBe('v9');
  });

  it('refuses when the head reading has fallen behind the state it fetched, and says re-running fixes it', async () => {
    const providers = postForkProviders(ledger9Envelope);
    // The fork-window case: the operation started from a pre-fork head reading
    // and then fetched a post-fork state. A FRESH head read agrees with the
    // state, so the first reading was merely stale.
    providers.publicDataProvider.queryLatestProtocolVersion = vi
      .fn()
      .mockResolvedValueOnce(PRE_FORK_PROTOCOL_VERSION)
      .mockResolvedValue(POST_FORK_PROTOCOL_VERSION);

    let caught: unknown;
    try {
      await submitCallTx(providers, callOptions());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(NetworkVersionStateMismatchError);
    expect((caught as NetworkVersionStateMismatchError).networkVersion).toBe('v8');
    expect((caught as NetworkVersionStateMismatchError).stateEra).toBe('v9');
    // The re-read is the second head read, and it happens ONLY on a
    // disagreement -- which is why the happy path above reads the head once.
    expect(providers.publicDataProvider.queryLatestProtocolVersion).toHaveBeenCalledTimes(2);
  });

  it('refuses, differently, when the disagreement survives a fresh head read', async () => {
    const providers = postForkProviders(ledger9Envelope);
    // The head is confirmed, so the served state and the served head cannot
    // both describe one chain. A fault in what was served, not a stale reading
    // this client can correct -- and deliberately not reported as a fork in
    // progress, which nothing here establishes.
    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(PRE_FORK_PROTOCOL_VERSION);

    let caught: unknown;
    try {
      await submitCallTx(providers, callOptions());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(IndexerInconsistencyError);
    expect((caught as IndexerInconsistencyError).networkVersion).toBe('v8');
    expect((caught as IndexerInconsistencyError).stateEra).toBe('v9');
  });

  it('refuses to compose when the read surface served no ledger parameters, before proving', async () => {
    // The pipeline HAS a read surface -- it just read the state -- so absent parameters are a
    // provider that did not serve them, not a caller that cannot read the chain. Substituting the
    // ledger's initial parameters here would partition the transcript against a cost model the
    // chain does not run, and the node would refuse the guaranteed segment for running out of gas
    // AFTER the caller had paid for proving. The sentinel exists for callers with no read surface;
    // this caller must not reach it by accident.
    const providers = postForkProviders(v6Envelope);
    providers.publicDataProvider.queryContractState = vi
      .fn()
      .mockResolvedValue(rawStateWithoutParameters(v6Envelope, POST_FORK_PROTOCOL_VERSION));

    const log: OrchestrationLog = [];
    let caught: unknown;
    try {
      await runLedger8CallPipeline<ReplayState>({
        era: recordEraCalls(currentEra, log),
        ledger8Era: recordEraCalls(ledger8Era, log),
        engine: createReplayEngine(recording, log),
        publicDataProvider: providers.publicDataProvider,
        head: 'v9',
        contract,
        contractAddress: recording.contractAddress,
        circuitId: CIRCUIT_ID,
        args: [recording.receivedCoin],
        coinPublicKey: recording.coinPublicKey,
        privateState: {},
        localVerifierKey: STAND_IN_VERIFIER_KEY,
        networkId: NETWORK_ID,
        ttl: new Date(Date.now() + 3_600_000),
        encryptionPublicKey: createEncryptionPublicKeyResolver(
          NETWORK_ID,
          recording.coinPublicKey,
          providers.walletProvider.getEncryptionPublicKey()
        )
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(LedgerParametersUnservedError);
    expect((caught as LedgerParametersUnservedError).contractAddress).toBe(recording.contractAddress);
    // Refused before the era was ever asked to compose, which is what makes this cheap rather than
    // a wasted proof.
    expect(log).not.toContain('era.composeCallTx');
    expect(providers.proofProvider.proveTx).not.toHaveBeenCalled();
  });

  it('refuses to compose against ledger parameters of another era than the head, before proving', async () => {
    const providers = postForkProviders(v6Envelope);
    const ledger8Parameters = (await loadLedger8Protocol()).LedgerParameters.initialParameters().serialize();
    providers.publicDataProvider.queryContractState = vi
      .fn()
      .mockResolvedValue(parametersOfAnotherEra(v6Envelope, POST_FORK_PROTOCOL_VERSION, ledger8Parameters, 'v8'));

    const log: OrchestrationLog = [];
    let caught: unknown;
    try {
      await runLedger8CallPipeline<ReplayState>({
        era: recordEraCalls(currentEra, log),
        ledger8Era: recordEraCalls(ledger8Era, log),
        engine: createReplayEngine(recording, log),
        publicDataProvider: providers.publicDataProvider,
        head: 'v9',
        contract,
        contractAddress: recording.contractAddress,
        circuitId: CIRCUIT_ID,
        args: [recording.receivedCoin],
        coinPublicKey: recording.coinPublicKey,
        privateState: {},
        localVerifierKey: STAND_IN_VERIFIER_KEY,
        networkId: NETWORK_ID,
        ttl: new Date(Date.now() + 3_600_000),
        encryptionPublicKey: createEncryptionPublicKeyResolver(
          NETWORK_ID,
          recording.coinPublicKey,
          providers.walletProvider.getEncryptionPublicKey()
        )
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(PublicStatesEraMismatchError);
    expect(caught).toMatchObject({
      contractAddress: recording.contractAddress,
      field: 'ledgerParameters',
      expected: 'v9',
      received: 'v8'
    });
    expect(log).not.toContain('era.composeCallTx');
    expect(providers.proofProvider.proveTx).not.toHaveBeenCalled();
  });

  it('calls a MIGRATED contract again, whose state is current-era but whose keys are still ledger 8 keys', async () => {
    // The second post-fork call, which is the whole point of keep-state being
    // more than one shot. The first call migrated the envelope from ledger 8 to
    // current-era; the ledger copies the ledger 8 verifier keys across
    // unchanged, so the caller's ledger 8 artifacts are still the right ones
    // for this contract. Measured on the committed goldens: a real migrated
    // 8-to-9 state carries the SAME `midnight:verifier-key[v6]:` bytes its
    // pre-migration form did, and the current-era decoder reads them.
    const providers = postForkProviders(ledger9Envelope);

    const finalized = await submitCallTx(providers, callOptions());

    expect(finalized.circuitId).toBe(CIRCUIT_ID);
    // Proved and submitted, not merely accepted by the reader: the point is that the call
    // COMPLETES, not that one check stopped refusing.
    expect(providers.proofProvider.proveTx).toHaveBeenCalledTimes(1);
    expect(providers.publicDataProvider.watchForTxData).toHaveBeenCalledWith('keep-state-tx-id');
    // Read with the CURRENT decoder, which is the only way these bytes decode at all: the ledger 8
    // decoder refuses a `contract-state[v8]` envelope on the tag.
    expect(providers.publicDataProvider.queryContractState).toHaveBeenCalledTimes(1);
  });

  it('refuses a current-era state whose key is not the one the local artifact carries', async () => {
    // The negative the envelope check used to stand in for, now asked of the
    // signal that actually answers it. A contract deployed with current-toolchain
    // artifacts holds a key these ledger 8 artifacts cannot match, and the
    // refusal has to name that rather than the envelope -- which, after a
    // migration, says nothing about which artifacts the contract was built from.
    const providers = postForkProviders(ledger9Envelope);
    providers.zkConfigProvider.getVerifierKey = vi.fn().mockResolvedValue(Uint8Array.from([0x01, 0x02, 0x03]));

    let caught: unknown;
    try {
      await submitCallTx(providers, callOptions());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(EraMismatchError);
    expect(caught).toMatchObject({ reason: 'ledger8-artifact-on-ledger9-contract', code: 'MIDNIGHT_JS_C_ERA_MISMATCH' });
    expect((caught as EraMismatchError).message).toContain(recording.contractAddress);
    expect((caught as EraMismatchError).contractAddress).toBe(recording.contractAddress);
    expect((caught as EraMismatchError).cause).toBeInstanceOf(VerifierKeyMismatchError);
    // Refused before anything is paid for: a proof against a key the chain does
    // not hold is rejected on submission, which is the late failure this
    // ordering exists to prevent.
    expect(providers.proofProvider.proveTx).not.toHaveBeenCalled();
  });

  it('refuses before any provider round trip when no contract is deployed at the address', async () => {
    const providers = postForkProviders(v6Envelope);
    providers.publicDataProvider.queryContractState = vi.fn().mockResolvedValue(null);

    await expect(submitCallTx(providers, callOptions())).rejects.toMatchObject({
      name: 'ContractNotFoundError',
      code: CONTRACTS_ERROR_CODES.CONTRACT_NOT_FOUND,
      message: `No contract deployed at contract address '${recording.contractAddress}'`
    });
    expect(providers.proofProvider.proveTx).not.toHaveBeenCalled();
  });
});

// `Ledger8ExecutionEngine.executeCircuit` uses METHOD syntax deliberately, so
// its parameters compare BIVARIANTLY: the real engine satisfies the slice
// whether or not `Ledger8ExecuteRequest` declares every option the engine
// requires. Dropping a member from the interface would leave the pipeline
// compiling while it silently stopped passing one, and the only thing between
// that and #1345 recurring would be the engine's own runtime guard.
//
// Whole-interface assignability is NOT the pin: `Ledger8ExecuteRequest.contract`
// is deliberately the wider slice, so the request is not assignable to the
// engine's options and never was. What has to hold is that the request NAMES
// every option the engine REQUIRES, and agrees with it on the one this file is
// about -- which is `contractState`, because the balance rides beside the
// primary state on that one value.
type RequiredKeys<T> = { [K in keyof T]-?: object extends Pick<T, K> ? never : K }[keyof T];

type _RequestNamesEveryEngineOption = Assert<
  [
    Exclude<
      RequiredKeys<Ledger8CircuitOptions<AnyLedger8EngineContract, undefined>>,
      keyof Ledger8ExecuteRequest
    >
  ] extends [never]
    ? true
    : false
>;
type _RequestAgreesOnTheState = Assert<
  MutuallyAssignable<
    Ledger8ExecuteRequest['contractState'],
    Ledger8CircuitOptions<AnyLedger8EngineContract, undefined>['contractState']
  >
>;
// And on the CONTRACT. ONE-directional deliberately: the request is narrower
// than what the engine accepts, and what has to hold is that the value this
// package threads SATISFIES the engine -- not that the two are interchangeable.
//
// This is the pin the era boundary did not have. `compiledContract` was `unknown` on the
// request side, so the two packages could and did disagree about what a ledger 8
// contract is, and the engine failed only at run time with a message naming
// neither the contract nor the real cause.
type _RequestContractSatisfiesTheEngine = Assert<
  Ledger8ExecuteRequest['contract'] extends Ledger8EngineContract ? true : false
>;
// The same pin for the maintenance request, whole: every member it threads has to be one the
// engine's own request accepts, the contract above all.
type _MaintenanceRequestSatisfiesTheEngine = Assert<
  Ledger8MaintenanceRequest extends Parameters<Ledger8Engine['composeMaintenanceTx']>[0] ? true : false
>;
