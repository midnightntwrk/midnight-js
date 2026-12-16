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
 * The FORK-CROSSING failure: an operation starts against one ledger era and the
 * network head has moved by the time its transaction is submitted.
 *
 * Two claims are under test here, and they are separable.
 *
 * The first is the decision itself — `handleSubmitRejection` — which is
 * exercised directly, because the two things it can get wrong are invisible
 * from an end-to-end run. It has to read the head AFRESH rather than reuse the
 * reading the operation started from, and it has to compare ERAS rather than
 * the raw protocol-version integers those eras are resolved from. A same-era
 * node minor bump (2_000_000 -> 2_001_000) is the case a naive integer
 * comparison reports as a fork and this one must not.
 *
 * The second is that the decision is wired into the ledger 8 pipelines at
 * `submitTx`, and that a caller who follows the remediation actually gets
 * somewhere: the re-run after the head has flipped lands on the keep-state
 * pipeline with no change to the caller's code. That half reuses the committed
 * ledger 8 recording — see `./ledger8-replay.ts` and `./v8-native.test.ts`
 * for what the replay proves and what it stands in for.
 */

import { readFileSync } from 'node:fs';
import { inspect } from 'node:util';

import type * as Protocol from '@midnightntwrk/midnight-js-protocol';
import { type LedgerEra, loadLedger8Protocol, NO_CIRCUIT } from '@midnightntwrk/midnight-js-protocol';
import { LedgerParameters } from '@midnightntwrk/midnight-js-protocol/v9';
import {
  type ContractStateAndParametersRead,
  type FinalizedTx,
  ProviderEraUnsupportedError,
  type UnboundTx,
  type UnprovenTx,
  type ZKConfigProvider
} from '@midnightntwrk/midnight-js-types';
import { CONTRACTS_ERROR_CODES, hasErrorCode } from '@midnightntwrk/midnight-js-utils';
import { assert, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ForkCrossedDuringOperationError,
  Ledger8UnconfirmedError,
  ProviderFailedError,
  SubmitRejectionUndiagnosedError,
  type SubmittedOperation} from '../errors';
import { handleSubmitRejection } from '../internal/stale-head';
import type { Ledger8CallTxOptions, Ledger8ContractProviders } from '../ledger8-contract';
import { submitCallTx } from '../submit-call-tx';
import { submitLedger8DeployTx } from '../submit-deploy-tx';
import { finalizedLike, unboundLike } from './ledger-transaction-fixtures';
import type { CoinReceiver016Contract, CoinReceiver016Module } from './ledger8-fixture-types';
import {
  type CoinReceiverRecording,
  createReplayEngine,
  hfFixturePath,
  LEDGER8_TX_TAG,
  loadCoinReceiverRecording,
  readHfHexFixture,
  txTagPrefix
} from './ledger8-replay';
import { contractStateAndParametersRead, createMockFinalizedTxData, createMockProviders } from './test-mocks';

// Both redirects are `./v8-native.test.ts`'s -- see that file for why each is
// needed. The artifact's own runtime check needs an import-time stub, and the
// ledger 8 engine acquisition is replaced so this package never acquires the
// ledger 8 runtime. Everything else on the protocol barrel stays real.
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
// The era timeline's own scheme, `node-major * 1_000_000 + node-minor * 1_000`.
const PRE_FORK_PROTOCOL_VERSION = 1_000_000;
const POST_FORK_PROTOCOL_VERSION = 2_000_000;
// The SAME era as `POST_FORK_PROTOCOL_VERSION`, one node minor release later.
// The whole point of this constant: it is a different integer and the same era.
const POST_FORK_NODE_MINOR_BUMP = 2_001_000;

// THE STAND-IN KEY -- see `./v8-native.test.ts` for the full note.
const STAND_IN_VERIFIER_KEY = Uint8Array.from(
  readFileSync(hfFixturePath('twin-contract', 'compiled', 'keys', 'increment.verifier'))
);

/** A head-version source whose readings can be scripted, and counted. */
const headSource = (...protocolVersions: readonly number[]): { queryLatestProtocolVersion: () => Promise<number> } => {
  const spy = vi.fn<() => Promise<number>>();
  for (const protocolVersion of protocolVersions) {
    spy.mockResolvedValueOnce(protocolVersion);
  }
  return { queryLatestProtocolVersion: spy };
};

/** What a provider method was handed, captured for assertion. */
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

// Minted per era, because a block's parameters are era-tagged and the path that composes reads them
// with its OWN era: a pre-fork block's go to the ledger 8 composer, a post-fork block's to the
// current one. Handing either the other's bytes is refused on the header tag.
let ledger8LedgerParameters: Uint8Array;
let currentLedgerParameters: Uint8Array;

beforeAll(async () => {
  ledger8LedgerParameters = (await loadLedger8Protocol()).LedgerParameters.initialParameters().serialize();
  currentLedgerParameters = LedgerParameters.initialParameters().serialize();
});

// Served from the same read as `raw`, and dated by the same block, as a real provider does.
const rawState = (raw: Uint8Array, protocolVersion: number): ContractStateAndParametersRead =>
  contractStateAndParametersRead(
    raw,
    protocolVersion,
    protocolVersion === PRE_FORK_PROTOCOL_VERSION ? ledger8LedgerParameters : currentLedgerParameters
  );

/**
 * A submission provider that RECORDS what it was handed and then rejects.
 *
 * Recording before rejecting is what lets each test below assert that the
 * transaction really reached `submitTx` -- that this is a submit-time failure
 * rather than a refusal raised before anything was composed.
 */
const recordThenReject = (seen: SeenPayloads, rejection: unknown) =>
  vi.fn().mockImplementation((tx: FinalizedTx) => {
    seen.submitTx = tx;
    return Promise.reject(rejection);
  });

// The contract address the direct exercises name, as a plain identifier.
// Identifiers are what a remediation may carry; decoded state and key bytes are
// not.
const OPERATION_CONTRACT_ADDRESS = '0200aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899';

const callOperation = (head: LedgerEra = 'v8'): SubmittedOperation => ({
  networkVersion: head,
  kind: 'call',
  circuitId: CIRCUIT_ID,
  contractAddress: OPERATION_CONTRACT_ADDRESS
});

const deployOperation = (head: LedgerEra = 'v8'): SubmittedOperation => ({
  networkVersion: head,
  kind: 'deploy',
  // A deploy has no circuit of its own and reports the constructor's own name.
  circuitId: 'initialState',
  contractAddress: OPERATION_CONTRACT_ADDRESS
});

const maintenanceOperation = (circuitId: string = CIRCUIT_ID, head: LedgerEra = 'v8'): SubmittedOperation => ({
  networkVersion: head,
  kind: 'maintenance',
  circuitId,
  contractAddress: OPERATION_CONTRACT_ADDRESS
});

describe('handleSubmitRejection (the fork-crossing decision, exercised directly)', () => {
  // A rejection in the shape `submitTx` actually produces: the sanitizing
  // wrapper has already rebuilt the provider's failure onto `cause`, which is
  // what this handler receives and what it re-throws unchanged when the head
  // has not moved.
  const wrappedRejection = (): ProviderFailedError =>
    new ProviderFailedError('submitTx', CIRCUIT_ID, new Error('Error: node refused the transaction'));

  it('reads the head AFRESH and refuses with the two-step remediation, in order, when the era flipped', async () => {
    const pdp = headSource(POST_FORK_PROTOCOL_VERSION);
    const rejection = wrappedRejection();

    let caught: unknown;
    try {
      await handleSubmitRejection(pdp, callOperation(), rejection);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ForkCrossedDuringOperationError);
    expect(hasErrorCode(caught, CONTRACTS_ERROR_CODES.FORK_CROSSED_DURING_OPERATION)).toBe(true);
    expect((caught as ForkCrossedDuringOperationError).startEra).toBe('v8');
    expect((caught as ForkCrossedDuringOperationError).freshEra).toBe('v9');
    expect((caught as ForkCrossedDuringOperationError).kind).toBe('call');
    // THE FRESH READ, asserted as a read and not merely as an outcome: the
    // whole decision is worthless if the handler compares the era the operation
    // started from against itself.
    expect(pdp.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);

    // BOTH remediation steps, and in order. The order is the remediation: a
    // caller who re-runs first can end up having submitted the same call twice.
    const message = (caught as Error).message;
    expect(message).toMatch(/did not.*finalize|not finalize/);
    expect(message).toMatch(/re-run/);
    expect(message.search(/did not.*finalize|not finalize/)).toBeLessThan(message.search(/re-run/));

    // The rejection is not lost behind the diagnosis.
    expect((caught as { readonly cause?: unknown }).cause).toBe(rejection);
  });

  it('NAMES the contract and the circuit, so the first remediation step can actually be followed', async () => {
    // "Verify the transaction did not finalize" is not an instruction a dApp
    // with several calls in flight and one error handler can act on unless the
    // error says which contract and which entry point. Both are identifiers,
    // which the privacy rule allows in a message.
    const pdp = headSource(POST_FORK_PROTOCOL_VERSION);

    let caught: unknown;
    try {
      await handleSubmitRejection(pdp, callOperation(), wrappedRejection());
    } catch (error) {
      caught = error;
    }

    expect((caught as ForkCrossedDuringOperationError).contractAddress).toBe(OPERATION_CONTRACT_ADDRESS);
    expect((caught as ForkCrossedDuringOperationError).circuitId).toBe(CIRCUIT_ID);
    // On the error AND in the text: a caller reading a log rather than catching
    // the class has to be able to follow the same instruction.
    expect((caught as Error).message).toContain(OPERATION_CONTRACT_ADDRESS);
    expect((caught as Error).message).toContain(CIRCUIT_ID);
  });

  it('names the composed address on a DEPLOY, which is the address a second attempt would not reuse', async () => {
    const pdp = headSource(POST_FORK_PROTOCOL_VERSION);

    let caught: unknown;
    try {
      await handleSubmitRejection(pdp, deployOperation(), wrappedRejection());
    } catch (error) {
      caught = error;
    }

    expect((caught as ForkCrossedDuringOperationError).contractAddress).toBe(OPERATION_CONTRACT_ADDRESS);
    expect((caught as Error).message).toContain(OPERATION_CONTRACT_ADDRESS);
    // A deploy mints a fresh nonce, so "just deploy again" is how a caller ends
    // up with two contracts on chain. The text has to say so.
    expect((caught as Error).message).toMatch(/fresh nonce|different address/);
  });

  it('does NOT claim a fork when the head moved BACKWARDS, and says what to check instead', async () => {
    // An indexer rolled back to an earlier snapshot, or a provider repointed at
    // another network. An era only ever moves forward on a real chain, so a
    // backwards reading is not a fork crossing and a message saying the network
    // crossed the fork would be false. Inequality alone cannot tell the two
    // apart, which is why the guard compares direction.
    const pdp = headSource(PRE_FORK_PROTOCOL_VERSION);
    const rejection = wrappedRejection();

    let caught: unknown;
    try {
      await handleSubmitRejection(pdp, callOperation('v9'), rejection);
    } catch (error) {
      caught = error;
    }

    expect(caught).not.toBeInstanceOf(ForkCrossedDuringOperationError);
    expect(caught).toBeInstanceOf(SubmitRejectionUndiagnosedError);
    expect((caught as SubmitRejectionUndiagnosedError).reason).toBe('network-version-went-backwards');
    expect((caught as Error).message).not.toMatch(/crossed the ledger fork/);
    // Same restraint as the indexer-inconsistency refusal: never assert a fork
    // nothing observed establishes, and point at the read surface instead.
    expect((caught as Error).message).toContain('indexer');
    expect((caught as SubmitRejectionUndiagnosedError).errors).toEqual([rejection]);
  });

  it('gives a DEPLOY its own message, pointing at the runtime-deploy chapter rather than at a re-run', async () => {
    const callPdp = headSource(POST_FORK_PROTOCOL_VERSION);
    const deployPdp = headSource(POST_FORK_PROTOCOL_VERSION);

    let caughtCall: unknown;
    let caughtDeploy: unknown;
    try {
      await handleSubmitRejection(callPdp, callOperation(), wrappedRejection());
    } catch (error) {
      caughtCall = error;
    }
    try {
      await handleSubmitRejection(deployPdp, deployOperation(), wrappedRejection());
    } catch (error) {
      caughtDeploy = error;
    }

    expect(caughtDeploy).toBeInstanceOf(ForkCrossedDuringOperationError);
    expect((caughtDeploy as ForkCrossedDuringOperationError).kind).toBe('deploy');
    const deployMessage = (caughtDeploy as Error).message;
    // A deploy cannot be re-run at all once the head has crossed: the ledger 8
    // era has no post-fork deployment. So the second step is a different step,
    // and the two messages must not be the same text.
    expect(deployMessage).toMatch(/did not.*finalize|not finalize/);
    expect(deployMessage).toContain('runtime-deploy chapter');
    expect(deployMessage).not.toMatch(/re-run/);
    expect(deployMessage).not.toBe((caughtCall as Error).message);
  });

  it('gives a MAINTENANCE update its own message: verify first, then recompile, never re-run', async () => {
    // Arrange
    const pdp = headSource(POST_FORK_PROTOCOL_VERSION);

    // Act
    const caught = await handleSubmitRejection(pdp, maintenanceOperation(), wrappedRejection()).catch(
      (error: unknown) => error
    );

    // Assert
    expect(caught).toBeInstanceOf(ForkCrossedDuringOperationError);
    if (!(caught instanceof ForkCrossedDuringOperationError)) throw caught;
    expect(caught.kind).toBe('maintenance');
    expect(caught.message).toContain(OPERATION_CONTRACT_ADDRESS);
    expect(caught.message).toContain(`'${CIRCUIT_ID}'`);
    expect(caught.message.indexOf('did not finalize')).toBeGreaterThan(-1);
    expect(caught.message.indexOf('did not finalize')).toBeLessThan(caught.message.indexOf('recompile'));
    expect(caught.message).not.toMatch(/re-run/);
  });

  it('names no circuit in the MAINTENANCE message for an authority replacement', async () => {
    // Arrange
    const pdp = headSource(POST_FORK_PROTOCOL_VERSION);

    // Act
    const caught = await handleSubmitRejection(pdp, maintenanceOperation(NO_CIRCUIT), wrappedRejection()).catch(
      (error: unknown) => error
    );

    // Assert
    expect(caught).toBeInstanceOf(ForkCrossedDuringOperationError);
    expect((caught as Error).message).not.toContain(NO_CIRCUIT);
    expect((caught as Error).message).toContain('maintenance authority');
  });

  it.each([
    [
      'network-version-read-failed',
      { queryLatestProtocolVersion: vi.fn().mockRejectedValue(new Error('indexer unreachable')) },
      maintenanceOperation(NO_CIRCUIT)
    ],
    ['network-version-went-backwards', headSource(PRE_FORK_PROTOCOL_VERSION), maintenanceOperation(NO_CIRCUIT, 'v9')]
  ])('calls a MAINTENANCE update by its name when the rejection cannot be diagnosed (%s)', async (_reason, pdp, operation) => {
    // Act
    const caught = await handleSubmitRejection(pdp, operation, wrappedRejection()).catch(
      (error: unknown) => error
    );

    // Assert
    expect(caught).toBeInstanceOf(SubmitRejectionUndiagnosedError);
    expect((caught as Error).message).toMatch(/^This maintenance update was built/);
    expect((caught as Error).message).not.toContain(NO_CIRCUIT);
    expect((caught as Error).message).not.toMatch(/\bcall\b/);
  });

  it('RE-THROWS the rejection unchanged when a fresh read reports the same era', async () => {
    const pdp = headSource(POST_FORK_PROTOCOL_VERSION);
    const rejection = wrappedRejection();

    await expect(handleSubmitRejection(pdp, callOperation('v9'), rejection)).rejects.toBe(rejection);
    expect(pdp.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
    // The original failure travels on `cause`, already sanitized by the provider-call
    // wrapper -- the handler adds no second wrapping layer of its own.
    expect(rejection.cause).toBeInstanceOf(Error);
  });

  it('treats a same-era node MINOR bump as no fork: ERAS are compared, never the raw integers', async () => {
    // The case a naive integer comparison gets wrong. 2_000_000 and 2_001_000
    // are different readings of the SAME ledger era -- one node minor release
    // apart -- so nothing about this rejection says the network forked.
    const pdp = headSource(POST_FORK_NODE_MINOR_BUMP);
    const rejection = wrappedRejection();

    await expect(handleSubmitRejection(pdp, callOperation('v9'), rejection)).rejects.toBe(rejection);
    expect(pdp.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
  });

  it("keeps this framework's own coded refusals unwrapped, and makes no head read for one", async () => {
    // A provider that does not serve the pre-fork era refuses on the way IN.
    // That is not fork evidence, a caller narrowing on it must keep seeing it,
    // and asking the network about it would be a round trip for nothing.
    const pdp = headSource(POST_FORK_PROTOCOL_VERSION);
    const refusal = new ProviderEraUnsupportedError('submitTx', 'v8', ['v9']);

    await expect(handleSubmitRejection(pdp, callOperation(), refusal)).rejects.toBe(refusal);
    expect(pdp.queryLatestProtocolVersion).not.toHaveBeenCalled();
  });

  it('makes NO fork claim about a rejection carrying no registered code at all', async () => {
    // Nothing uncoded is evidence of a fork. The sanitizing wrapper normally
    // guarantees a code, so this case fires when the sanitizer ITSELF failed --
    // and it fires during a fork window, the only time the head moves at all.
    // Diagnosing it would attach a confident "the network crossed the fork"
    // verdict, and a two-step on-chain reconciliation, to a failure that has
    // nothing to do with the fork.
    const pdp = headSource(POST_FORK_PROTOCOL_VERSION);
    const uncoded = new Error('sanitizing the provider rejection threw');

    await expect(handleSubmitRejection(pdp, callOperation(), uncoded)).rejects.toBe(uncoded);
    expect(pdp.queryLatestProtocolVersion).not.toHaveBeenCalled();
  });

  it('loses NEITHER failure when the fresh head read itself rejects', async () => {
    const transportFailure = new Error('indexer unreachable');
    const pdp = { queryLatestProtocolVersion: vi.fn().mockRejectedValue(transportFailure) };
    const rejection = wrappedRejection();

    let caught: unknown;
    try {
      await handleSubmitRejection(pdp, callOperation(), rejection);
    } catch (error) {
      caught = error;
    }

    // Whether the head moved is now UNRESOLVED, so neither failure may be
    // dropped: the submit rejection is what happened, and the failed head read
    // is why it cannot be diagnosed.
    expect(caught).not.toBeInstanceOf(AggregateError);
    expect(caught).toBeInstanceOf(SubmitRejectionUndiagnosedError);
    expect((caught as SubmitRejectionUndiagnosedError).errors).toEqual([rejection, transportFailure]);
    // And the proximate failure is on `cause` too, so a consumer that only
    // walks cause chains still learns why no diagnosis was made.
    expect((caught as { readonly cause?: unknown }).cause).toBe(transportFailure);
    expect((caught as Error).message).toContain('could not be read again');
    expect((caught as SubmitRejectionUndiagnosedError).reason).toBe('network-version-read-failed');
  });

  it('keeps the AggregateError shape after leaving AggregateError', async () => {
    const networkVersionReadFailure = new Error('indexer unreachable');
    const pdp = { queryLatestProtocolVersion: vi.fn().mockRejectedValue(networkVersionReadFailure) };
    const rejection = wrappedRejection();

    const error = await handleSubmitRejection(pdp, callOperation(), rejection).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SubmitRejectionUndiagnosedError);
    expect(error).not.toBeInstanceOf(AggregateError);
    if (!(error instanceof SubmitRejectionUndiagnosedError)) throw error;
    expect(error.errors).toEqual([rejection, networkVersionReadFailure]);
    expect(error.cause).toBe(networkVersionReadFailure);
    expect([error.code, error.category]).toEqual(['MIDNIGHT_JS_C_SUBMIT_REJECTION_UNDIAGNOSED', 'UNCERTAIN']);
  });

  it('CARRIES A REGISTERED CODE when it cannot diagnose, so a retry handler does not intermittently escalate', async () => {
    // A node rejection and an unreachable indexer are the same network, so they
    // correlate. Without a code of its own, one and the same node rejection
    // would reach a handler branching on `hasErrorCode` as a coded provider failure
    // when the indexer answered, and as an uncoded error when it did
    // not -- retrying in one case and escalating in the other.
    const rejection = wrappedRejection();
    const readFailed = { queryLatestProtocolVersion: vi.fn().mockRejectedValue(new Error('indexer unreachable')) };
    const movedBack = headSource(PRE_FORK_PROTOCOL_VERSION);

    const caught: unknown[] = [];
    for (const [pdp, operation] of [
      [readFailed, callOperation()],
      [movedBack, callOperation('v9')]
    ] as const) {
      try {
        await handleSubmitRejection(pdp, operation, rejection);
      } catch (error) {
        caught.push(error);
      }
    }

    expect(caught).toHaveLength(2);
    for (const error of caught) {
      expect(hasErrorCode(error, CONTRACTS_ERROR_CODES.SUBMIT_REJECTION_UNDIAGNOSED)).toBe(true);
      // The code is its OWN, never copied off `errors[0]` -- copying would make
      // one error report two different codes depending on which failure came
      // first.
      expect(hasErrorCode(error, CONTRACTS_ERROR_CODES.PROVIDER_FAILED)).toBe(false);
      // And it is in the registry, so `hasErrorCode(e)` with no argument
      // recognises it as one of this framework's own.
      expect(hasErrorCode(error)).toBe(true);
    }
  });
});

describe('the fork-crossing failure through the ledger 8 entry points', () => {
  let recording: CoinReceiverRecording;
  let contract: CoinReceiver016Contract;
  let v6Envelope: Uint8Array;

  beforeAll(async () => {
    recording = loadCoinReceiverRecording();
    v6Envelope = readHfHexFixture('coin-receiver-016', 'state-v6-envelope.hex');
    const module: CoinReceiver016Module = await import(
      /* @vite-ignore */ hfFixturePath('coin-receiver-016', 'compiled', 'contract', 'index.js')
    );
    contract = new module.Contract({});
  });

  beforeEach(() => {
    engineSlot.engine = createReplayEngine(loadCoinReceiverRecording(), [], v6Envelope);
  });

  /** A ledger 8 provider set on a PRE-FORK head, with the three transaction methods recorded. */
  const preForkProviders = (): Ledger8Providers => {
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

    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(PRE_FORK_PROTOCOL_VERSION);
    providers.publicDataProvider.queryContractState = vi
      .fn()
      .mockResolvedValue(rawState(v6Envelope, PRE_FORK_PROTOCOL_VERSION));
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
      return Promise.resolve('ledger8-tx-id');
    });

    return { ...providers, seen };
  };

  const callOptions = (): Ledger8CallTxOptions<CoinReceiver016Contract, typeof CIRCUIT_ID> => ({
    compiledContract: contract,
    contractAddress: recording.contractAddress,
    circuitId: CIRCUIT_ID,
    args: [recording.receivedCoin]
  });

  it('refuses a call whose submit was rejected after the fork landed, naming both remediation steps', async () => {
    const providers = preForkProviders();
    // The fork window, in the order it happens: the operation resolves a
    // pre-fork head, composes and proves against it, and the node has crossed
    // by the time the transaction arrives.
    providers.publicDataProvider.queryLatestProtocolVersion = vi
      .fn()
      .mockResolvedValueOnce(PRE_FORK_PROTOCOL_VERSION)
      .mockResolvedValue(POST_FORK_PROTOCOL_VERSION);
    providers.midnightProvider.submitTx = recordThenReject(
      providers.seen,
      new Error('node refused the transaction')
    );

    let caught: unknown;
    try {
      await submitCallTx(providers, callOptions());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ForkCrossedDuringOperationError);
    expect((caught as ForkCrossedDuringOperationError).startEra).toBe('v8');
    expect((caught as ForkCrossedDuringOperationError).freshEra).toBe('v9');
    // The identifiers come from the operation the ENTRY POINT actually ran,
    // which is what proves they are threaded rather than defaulted.
    expect((caught as ForkCrossedDuringOperationError).circuitId).toBe(CIRCUIT_ID);
    expect((caught as ForkCrossedDuringOperationError).contractAddress).toBe(recording.contractAddress);
    expect((caught as Error).message).toContain(recording.contractAddress);
    expect((caught as Error).message).toMatch(/did not.*finalize|not finalize/);
    expect((caught as Error).message).toMatch(/re-run/);
    // Two head reads and no more: one for the routing, one on the rejection.
    expect(providers.publicDataProvider.queryLatestProtocolVersion).toHaveBeenCalledTimes(2);
    // The transaction really did reach `submitTx` -- this is a submit-time
    // failure, not a refusal before anything was composed.
    expect(providers.seen.proveTx?.era).toBe('v8');
    expect(providers.seen.submitTx).toBe(providers.seen.balanced);
  });

  it('SANITIZES the rejection it carries: no transaction or witness material survives onto the error', async () => {
    const providers = preForkProviders();
    // A node rejection of the shape that actually leaks: its message quotes the
    // serialized transaction it was handed, and it keeps the request body on an
    // own property the way an HTTP client does. Both are built from REAL
    // fixture material, so the assertion below is about the bytes this very
    // call carried.
    const leakedNonceHex = Buffer.from(recording.receivedCoin.nonce).toString('hex');
    const leakedStateHex = Buffer.from(v6Envelope).toString('hex');
    const rejection = new Error(`node rejected transaction ${leakedStateHex} with witness nonce ${leakedNonceHex}`);
    Object.assign(rejection, { response: { data: { tx: leakedStateHex, nonce: leakedNonceHex } } });
    providers.publicDataProvider.queryLatestProtocolVersion = vi
      .fn()
      .mockResolvedValueOnce(PRE_FORK_PROTOCOL_VERSION)
      .mockResolvedValue(POST_FORK_PROTOCOL_VERSION);
    providers.midnightProvider.submitTx = vi.fn().mockRejectedValue(rejection);

    let caught: unknown;
    try {
      await submitCallTx(providers, callOptions());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ForkCrossedDuringOperationError);
    // SERIALIZED the way a logger would serialize it -- own properties, cause
    // chain and all -- and then checked for the fixture bytes. This assertion
    // is what keeps the sanitization true across the extra wrapping layer the
    // fork diagnosis adds.
    const serialized = inspect(caught, { depth: null, showHidden: true });
    expect(serialized).not.toContain(leakedStateHex);
    expect(serialized).not.toContain(leakedNonceHex);
    // And the check is not vacuous: those bytes really are in the raw rejection.
    expect(inspect(rejection, { depth: null })).toContain(leakedStateHex);
    // Still diagnostic: the redaction marker says where material was removed.
    expect(serialized).toContain('[redacted]');
  });

  it('gives a ledger 8 DEPLOY rejected across the fork the runtime-deploy remediation', async () => {
    const providers = preForkProviders();
    providers.publicDataProvider.queryLatestProtocolVersion = vi
      .fn()
      .mockResolvedValueOnce(PRE_FORK_PROTOCOL_VERSION)
      .mockResolvedValue(POST_FORK_PROTOCOL_VERSION);
    providers.midnightProvider.submitTx = vi.fn().mockRejectedValue(new Error('node refused the transaction'));
    providers.zkConfigProvider.getVerifierKeys = vi.fn().mockResolvedValue([[CIRCUIT_ID, STAND_IN_VERIFIER_KEY]]);

    let caught: unknown;
    try {
      await submitLedger8DeployTx(providers, { compiledContract: contract });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Ledger8UnconfirmedError);
    const forkCrossed = (caught as Ledger8UnconfirmedError).cause;
    expect(forkCrossed).toBeInstanceOf(ForkCrossedDuringOperationError);
    expect((forkCrossed as ForkCrossedDuringOperationError).kind).toBe('deploy');
    expect((forkCrossed as Error).message).toContain('runtime-deploy chapter');
    expect((forkCrossed as Error).message).not.toMatch(/re-run/);
    // The address the composition MINTED, read off the deploy record rather
    // than off anything the caller supplied -- a deploy supplies none.
    const { contractAddress } = forkCrossed as ForkCrossedDuringOperationError;
    expect(contractAddress).toMatch(/^[0-9a-f]+$/);
    expect((forkCrossed as Error).message).toContain(`'${String(contractAddress)}'`);
    expect((caught as Ledger8UnconfirmedError).contractAddress).toBe(contractAddress);
  });

  it('re-running after the flip lands on the KEEP-STATE pipeline, with no change to the call', async () => {
    // The integration that makes the fork-window story true rather than
    // asserted: it ties this task's stale-head diagnosis to the previous task's
    // era dispatch. The remediation says "re-run", and this is the re-run --
    // the same options object, against the same providers, once their head has
    // crossed.
    const providers = preForkProviders();
    providers.publicDataProvider.queryLatestProtocolVersion = vi
      .fn()
      .mockResolvedValueOnce(PRE_FORK_PROTOCOL_VERSION)
      .mockResolvedValue(POST_FORK_PROTOCOL_VERSION);
    providers.midnightProvider.submitTx = recordThenReject(
      providers.seen,
      new Error('node refused the transaction')
    );

    await expect(submitCallTx(providers, callOptions())).rejects.toBeInstanceOf(ForkCrossedDuringOperationError);
    // The transaction the pre-fork attempt built was composed by the LEDGER 8
    // ledger, which is what makes the second attempt a different composition
    // rather than a retry of the same bytes.
    const preForkComposed = providers.seen.proveTx;
    assert(preForkComposed !== undefined);
    expect(preForkComposed.era).toBe('v8');
    expect(txTagPrefix(preForkComposed.serialize(), LEDGER8_TX_TAG)).toBe(LEDGER8_TX_TAG);

    // THE RE-RUN. Nothing has called this contract since the fork, and an indexer older than
    // 4.4.0-rc.6 serves such a contract untranslated (midnight-indexer #1605) -- so `raw` is still
    // the very same ledger 8 envelope, which is precisely what sends the re-run down the
    // keep-state path.
    //
    // What does move is the BLOCK the read is dated by. `queryContractState` answers as of the
    // chain tip, so once the head has crossed, the record it returns carries a post-fork
    // `protocolVersion` and that block's post-fork ledger parameters. Re-dating it here rather than
    // re-serving the pre-fork record is not a convenience: a record dated before the fork, served
    // after it, is a shape no chain produces, and keeping it would have this test assert against
    // parameters the current-era composer cannot read. Nothing in the caller's code changes.
    providers.publicDataProvider.queryContractState = vi
      .fn()
      .mockResolvedValue(rawState(v6Envelope, POST_FORK_PROTOCOL_VERSION));
    providers.midnightProvider.submitTx = vi.fn().mockImplementation((tx: FinalizedTx) => {
      providers.seen.submitTx = tx;
      return Promise.resolve('keep-state-tx-id');
    });

    const finalized = await submitCallTx(providers, callOptions());

    expect(finalized.circuitId).toBe(CIRCUIT_ID);
    expect(providers.publicDataProvider.watchForTxData).toHaveBeenCalledWith('keep-state-tx-id');
    // The keep-state path: an ORDINARY current-era transaction carrying a
    // ledger 8 call, so it is passed to the providers as a v9 handle.
    expect(providers.seen.proveTx?.era).toBe('v9');
    expect(providers.seen.balanceTx).toBe(providers.seen.proven);
    expect(providers.seen.submitTx).toBe(providers.seen.balanced);
  });
});
