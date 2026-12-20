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
 * The ERA RULES a contract-scoped transaction runs under.
 *
 * A scope is a single chain snapshot: the first read pins a block and every
 * later call in the scope reuses it. The era belongs with that discipline, so
 * it is resolved ONCE, when the scope is created, and never re-resolved per
 * merged call — a scope that read the head twice could compose half its calls
 * against each answer, which is the one thing a batched transaction must not
 * do.
 *
 * `withContractScopedTransaction` runs the scope of the era the head is on. The
 * functions bound to one era refuse a head of the other before the scope body
 * runs; the ledger 8 scope itself is covered by `./ledger8-scope.test.ts`.
 */
import type * as Protocol from '@midnightntwrk/midnight-js-protocol';
import { LEDGER_ERAS, type LedgerEra } from '@midnightntwrk/midnight-js-protocol';
import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import { LedgerParameters, ZswapChainState } from '@midnightntwrk/midnight-js-protocol/v9';
import type { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { ContractState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { Intent, Transaction } from '@midnightntwrk/midnight-js-protocol/v10';
import { type AnyProvableCircuitId, LedgerTransaction } from '@midnightntwrk/midnight-js-types';
import { CONTRACTS_ERROR_CODES, hasErrorCode } from '@midnightntwrk/midnight-js-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EraMismatchError, NetworkVersionReadFailedError } from '../errors';
import { resolveArtifactEra } from '../internal/era';
import {
  assertScopeAdmitsLedger8Call,
  CacheStates,
  scopedTransaction,
  ScopeEra,
  scopeStateCacheOf,
  TransactionContextImpl,
  TypeId
} from '../internal/transaction';
import { submitCallTx } from '../submit-call-tx';
import { submitLedger9Payload, submitLedger10Payload } from '../submit-tx';
import { withContractScopedTransaction, withLedger8ContractScopedTransaction, withLedger9ContractScopedTransaction } from '../transaction';
import { createLedger9UnprovenCallTx,type Ledger9CallTxOptions } from '../unproven-call-tx';
import {
  createMockCompiledContract,
  createMockContractAddress,
  createMockFinalizedTxData,
  createMockLedger10FinalizedTxData,
  createMockProviders,
  createMockUnprovenCallTxData,
  publicStatesReadStub
} from './test-mocks';

vi.mock('../unproven-call-tx');
vi.mock('../submit-tx');

/**
 * Every era acquisition this file's flows attempt, and an optional era to make
 * FAIL.
 *
 * Acquiring an era is a lazy runtime load -- for the pre-fork era it reaches
 * the `/v8` subpath and instantiates that ledger's WASM -- so a scope refusal
 * that runs after the acquisition both pays for it and depends on it
 * succeeding. `ledger-v8` is a hard dependency of `packages/protocol`, so the
 * load always succeeds here unless it is made to fail, which is exactly why
 * this slot exists: without it no test in this repository can tell the two
 * orders apart.
 */
const eraLoadSlot = vi.hoisted((): { readonly acquired: string[]; rejectFor?: string } => ({ acquired: [] }));

vi.mock('@midnightntwrk/midnight-js-protocol', async (importOriginal) => {
  const actual = await importOriginal<typeof Protocol>();
  return {
    ...actual,
    loadLedgerEra: (version: LedgerEra): Promise<Protocol.LedgerEraFacade> => {
      eraLoadSlot.acquired.push(version);
      if (version === eraLoadSlot.rejectFor) {
        // The shape the real acquisition fails with when the lazy subpath
        // cannot be loaded -- a bundler that pruned it, or a runtime that
        // cannot instantiate its WASM.
        return Promise.reject(new Error(`/${version} could not be acquired`));
      }
      return actual.loadLedgerEra(version);
    }
  };
});

// The era timeline's own scheme, `node-major * 1_000_000 + node-minor * 1_000`.
const PRE_FORK_PROTOCOL_VERSION = 1_000_000;
const POST_FORK_PROTOCOL_VERSION = 2_000_000;
// The SAME era as `POST_FORK_PROTOCOL_VERSION`, one node minor release later.
const POST_FORK_NODE_MINOR_BUMP = 2_001_000;

describe('per-scope era resolution', () => {
  let providers: ReturnType<typeof createMockProviders>;
  let compiledContract: CompiledContract.CompiledContract<Contract.Any, unknown, never>;
  let contractAddress: ReturnType<typeof createMockContractAddress>;

  beforeEach(() => {
    vi.clearAllMocks();
    eraLoadSlot.acquired.length = 0;
    eraLoadSlot.rejectFor = undefined;
    providers = createMockProviders();
    compiledContract = createMockCompiledContract();
    contractAddress = createMockContractAddress();
    vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(createMockUnprovenCallTxData());
    vi.mocked(submitLedger9Payload).mockResolvedValue(createMockFinalizedTxData());
  });

  const callOptions = (): Ledger9CallTxOptions<Contract.Any, AnyProvableCircuitId> => ({
    compiledContract,
    contractAddress,
    circuitId: 'testCircuit' as AnyProvableCircuitId,
    args: ['arg1']
  });

  const onPostForkHead = (protocolVersion = POST_FORK_PROTOCOL_VERSION): void => {
    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(protocolVersion);
  };

  it('refuses an invalid config before reading the head era', async () => {
    const invalid = { ...providers, config: { networkId: 'undeployed', ttlSeconds: 0 } };
    const fn = vi.fn();

    await expect(withContractScopedTransaction(invalid, fn)).rejects.toThrow(InvalidArgumentError);
    expect(invalid.publicDataProvider.queryLatestProtocolVersion).not.toHaveBeenCalled();
    expect(fn).not.toHaveBeenCalled();
  });

  it('passes the InvalidArgumentError of a scope that submitted no calls through unchanged', async () => {
    onPostForkHead();

    const error = await withContractScopedTransaction(providers, async () => undefined).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(InvalidArgumentError);
    expect(error).toHaveProperty('message', 'No calls were submitted.');
  });

  const withErrorLog = () => {
    const error = vi.fn();
    return { logged: { ...providers, loggerProvider: { error, isLevelEnabled: () => true } }, error };
  };

  it('passes an uncoded failure of the submit step through unchanged and logs it with the scope name', async () => {
    // Arrange
    onPostForkHead();
    const failure = new Error('node unreachable');
    vi.mocked(submitLedger9Payload).mockRejectedValue(failure);
    const { logged, error: logError } = withErrorLog();

    // Act
    const error = await withContractScopedTransaction(
      logged,
      async (txCtx) => {
        await submitCallTx(logged, callOptions(), txCtx);
      },
      { scopeName: 'myScope' }
    ).catch((e: unknown) => e);

    // Assert
    expect(error).toBe(failure);
    expect(logError).toHaveBeenCalledExactlyOnceWith({ err: failure, scopeName: 'myScope', phase: 'submitting' }, "Scoped transaction 'myScope' failed while submitting: Error: node unreachable");
    expect(logError.mock.calls[0]?.[0]?.err).toBe(failure);
  });

  it('logs a coded failure of the submit step too, and passes it through unchanged', async () => {
    // Arrange
    onPostForkHead();
    const failure = new NetworkVersionReadFailedError('network version read failed');
    vi.mocked(submitLedger9Payload).mockRejectedValue(failure);
    const { logged, error: logError } = withErrorLog();

    // Act
    const error = await withContractScopedTransaction(
      logged,
      async (txCtx) => {
        await submitCallTx(logged, callOptions(), txCtx);
      },
      { scopeName: 'myScope' }
    ).catch((e: unknown) => e);

    // Assert
    expect(error).toBe(failure);
    expect(logError).toHaveBeenCalledExactlyOnceWith({ err: failure, scopeName: 'myScope', phase: 'submitting' }, "Scoped transaction 'myScope' failed while submitting: NetworkVersionReadFailedError: network version read failed");
    expect(logError.mock.calls[0]?.[0]?.err).toBe(failure);
  });

  it('passes a failure of the submit step through unchanged when the logger itself throws', async () => {
    // Arrange
    onPostForkHead();
    const failure = new Error('node unreachable');
    vi.mocked(submitLedger9Payload).mockRejectedValue(failure);
    const logged = {
      ...providers,
      loggerProvider: {
        error: () => {
          throw new Error('logger down');
        },
        isLevelEnabled: () => true
      }
    };

    // Act
    const error = await withContractScopedTransaction(logged, async (txCtx) => {
      await submitCallTx(logged, callOptions(), txCtx);
    }).catch((e: unknown) => e);

    // Assert
    expect(error).toBe(failure);
  });

  it('passes a foreign coded failure of the submit step through unchanged', async () => {
    // Arrange
    onPostForkHead();
    const failure = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    vi.mocked(submitLedger9Payload).mockRejectedValue(failure);

    // Act
    const error = await withContractScopedTransaction(providers, async (txCtx) => {
      await submitCallTx(providers, callOptions(), txCtx);
    }).catch((e: unknown) => e);

    // Assert
    expect(error).toBe(failure);
  });

  it('passes a failure raised inside the scope through unchanged and logs it with the scope name', async () => {
    // Arrange
    onPostForkHead();
    const failure = new Error('witness refused');
    const { logged, error: logError } = withErrorLog();

    // Act
    const error = await withContractScopedTransaction(
      logged,
      async () => {
        throw failure;
      },
      { scopeName: 'myScope' }
    ).catch((e: unknown) => e);

    // Assert
    expect(error).toBe(failure);
    expect(logError).toHaveBeenCalledExactlyOnceWith({ err: failure, scopeName: 'myScope', phase: 'executing' }, "Scoped transaction 'myScope' failed while executing: Error: witness refused");
    expect(logError.mock.calls[0]?.[0]?.err).toBe(failure);
  });

  it('resolves the head era ONCE per scope, however many calls are merged into it', async () => {
    onPostForkHead();

    await withContractScopedTransaction(providers, async (txCtx) => {
      await submitCallTx(providers, callOptions(), txCtx);
      await submitCallTx(providers, callOptions(), txCtx);
    });

    // ONE head read for the whole scope, not one per merged call. Two reads
    // could answer differently mid-scope and leave the batched transaction
    // composed half against each era.
    expect(providers.publicDataProvider.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
    expect(createLedger9UnprovenCallTx).toHaveBeenCalledTimes(2);
    expect(submitLedger9Payload).toHaveBeenCalledTimes(1);
  });

  it('refuses a ledger 9 scope on a PRE-FORK head, before the scope body runs at all', async () => {
    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(PRE_FORK_PROTOCOL_VERSION);
    const body = vi.fn(async () => undefined);

    let caught: unknown;
    try {
      await withLedger9ContractScopedTransaction(providers, body);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(EraMismatchError);
    expect((caught as EraMismatchError).reason).toBe('scope-era-mismatch');
    // The CODE, not only the class: a consumer that cannot import this
    // package's classes branches on `code`.
    expect(hasErrorCode(caught, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
    expect((caught as EraMismatchError).message).toContain("'v8'");
    // Refused at CREATION: the body never ran, so no circuit was executed and
    // no private state was touched on a scope that could never be submitted.
    expect(body).not.toHaveBeenCalled();
    expect(createLedger9UnprovenCallTx).not.toHaveBeenCalled();
    expect(submitLedger9Payload).not.toHaveBeenCalled();
  });

  // A ledger 9 scope RUNS on a ledger 10 head: its calls execute on ledger 9 and are composed by
  // the head, which is what keeps a ledger 9 contract working across the fork (#1872). What is
  // still refused is a ledger 10 scope CONTEXT, which no scope produces.
  describe('a scope on a LEDGER 10 head', () => {
    const LEDGER10_PROTOCOL_VERSION = 3_000_000;

    const onLedger10Head = (): void => {
      providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(LEDGER10_PROTOCOL_VERSION);
    };

    it.each([
      ['withContractScopedTransaction', (body: () => Promise<void>) => withContractScopedTransaction(providers, body)],
      [
        'withLedger9ContractScopedTransaction',
        (body: () => Promise<void>) => withLedger9ContractScopedTransaction(providers, body)
      ]
    ])('runs %s rather than refusing it', async (_name, act) => {
      onLedger10Head();
      const body = vi.fn(async () => undefined);

      // The scope runs the body and then refuses for the ORDINARY reason -- no calls were made --
      // which is the pre-fork behaviour. An era refusal would never have reached the body.
      const error = await act(body).catch((e: unknown) => e);

      expect(body).toHaveBeenCalledTimes(1);
      expect(error).toBeInstanceOf(InvalidArgumentError);
      expect(error).toHaveProperty('message', 'No calls were submitted.');
    });

    it('refuses a ledger 8 scope before entering its body and points to the routing scope', async () => {
      onLedger10Head();
      const body = vi.fn(async () => undefined);

      await expect(withLedger8ContractScopedTransaction(providers, body)).rejects.toMatchObject({
        reason: 'scope-era-mismatch',
        message: expect.stringContaining('withContractScopedTransaction')
      });
      expect(body).not.toHaveBeenCalled();
    });

    it('merges two ledger 9 calls, reads their running state and submits one ledger 10 transaction', async () => {
      onLedger10Head();
      const read = publicStatesReadStub('v10', LEDGER10_PROTOCOL_VERSION);
      const states = {
        contractState: new ContractState(),
        ledgerParameters: LedgerParameters.initialParameters(),
        zswapChainState: new ZswapChainState()
      };
      const call = createMockUnprovenCallTxData();
      const tx = Transaction.fromParts('undeployed', undefined, undefined, Intent.new(new Date(Date.now() + 600_000)));
      const unprovenTx = LedgerTransaction.seal('v10', 'Unproven', tx);
      vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue({ ...call, private: { ...call.private, unprovenTx } });
      vi.mocked(submitLedger10Payload).mockResolvedValue(createMockLedger10FinalizedTxData());

      const result = await withContractScopedTransaction(providers, async (ctx) => {
        scopeStateCacheOf(ctx)![CacheStates](
          states, { era: 'v10', ledgerParametersBytes: read.ledgerParameters.serialize() }, read, { contractAddress }, 'block'
        );
        await submitCallTx(providers, callOptions(), ctx);
        expect(ctx.getCurrentStates()?.contractState.era).toBe('v9');
        await submitCallTx(providers, callOptions(), ctx);
        expect(ctx.getCurrentStates()?.contractState.serialize()).toEqual(states.contractState.serialize());
        expect(ctx.getCurrentStates()?.ledgerParameters.era).toBe('v10');
      });

      expect(result).toMatchObject({ era: 'v9', public: { era: 'v10' } });
      expect(submitLedger9Payload).not.toHaveBeenCalled();
      expect(submitLedger10Payload).toHaveBeenCalledTimes(1);
      const submitted = vi.mocked(submitLedger10Payload).mock.calls[0]![1].unprovenTx;
      expect(submitted.era).toBe('v10');
      expect(submitted.deserialize({ v10: Transaction }).intents?.size).toBe(2);
    });

    it('acquires the ledger 10 era for the scope, not ledger 9', async () => {
      onLedger10Head();

      await withContractScopedTransaction(providers, async () => undefined).catch(() => undefined);

      expect(eraLoadSlot.acquired).toEqual(['v10']);
    });

    it('still refuses a ledger 10 scope CONTEXT, which no scope produces', async () => {
      onLedger10Head();
      // Carries the context BRAND as well as the era: `readScopeEra` answers `undefined` for a
      // plain object, which would read as options rather than as a context.
      const ledger10Context = { [TypeId]: TypeId, [ScopeEra]: 'v10' } as unknown as Parameters<
        typeof withContractScopedTransaction
      >[2];

      const caught = await withContractScopedTransaction(providers, async () => undefined, ledger10Context).catch(
        (error: unknown) => error
      );

      expect(caught).toBeInstanceOf(EraMismatchError);
      expect((caught as EraMismatchError).reason).toBe('ledger10-scopes-unsupported');
      expect(hasErrorCode(caught, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
    });
  });

  it('refuses a ledger 9 scope on a PRE-FORK head WITHOUT acquiring that era, and still refuses when the acquisition would fail', async () => {
    // The refusal has to be decided from the HEAD READING alone. Acquiring the
    // era first would make a current-era-only dApp -- the caller the lazy
    // pre-fork subpath exists for -- pay to instantiate a ledger it will never
    // use, and would replace this refusal with an acquisition failure whenever
    // that subpath cannot be loaded. Then the caller is told to acquire the
    // ledger 8 runtime, which is the wrong instruction for it, and never sees
    // the two-way remediation at all.
    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(PRE_FORK_PROTOCOL_VERSION);
    eraLoadSlot.rejectFor = 'v8';

    let caught: unknown;
    try {
      await withLedger9ContractScopedTransaction(providers, async () => undefined);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(EraMismatchError);
    expect((caught as EraMismatchError).reason).toBe('scope-era-mismatch');
    expect(hasErrorCode(caught, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
    // NOTHING was acquired: not the era it refuses, and not any other.
    expect(eraLoadSlot.acquired).toEqual([]);
  });

  it('acquires the head era exactly once on a post-fork head, after admitting the scope', async () => {
    // The mirror of the test above, so "refuse before acquiring" does not
    // become "never acquire": the era a scope RUNS on is still acquired, once,
    // and the previous task's threading still gets a real facade.
    onPostForkHead();

    await withContractScopedTransaction(providers, async (txCtx) => {
      await submitCallTx(providers, callOptions(), txCtx);
    });

    expect(eraLoadSlot.acquired).toEqual(['v9']);
  });

  it('names the refused function, the head era and the function that follows the head', async () => {
    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(PRE_FORK_PROTOCOL_VERSION);

    let caught: unknown;
    try {
      await withLedger9ContractScopedTransaction(providers, async () => undefined);
    } catch (error) {
      caught = error;
    }

    const message = (caught as Error).message;
    expect(message).toContain('Function: withLedger9ContractScopedTransaction.');
    expect(message).toContain("Network version: 'v8'.");
    expect(message).toContain('Use withContractScopedTransaction');
  });

  it('admits a scope on a post-fork head, unchanged from before these era rules', async () => {
    onPostForkHead();

    const finalized = await withContractScopedTransaction(providers, async (txCtx) => {
      await submitCallTx(providers, callOptions(), txCtx);
    });

    expect(finalized.public.status).toBe('SucceedEntirely');
    expect(submitLedger9Payload).toHaveBeenCalledTimes(1);
  });

  it('admits a scope on a post-fork head reported by a LATER node minor release: eras decide, not integers', async () => {
    // 2_001_000 is a different integer from 2_000_000 and the same ledger era.
    // A scope gate written against the integer would refuse an ordinary node
    // upgrade.
    onPostForkHead(POST_FORK_NODE_MINOR_BUMP);

    const finalized = await withContractScopedTransaction(providers, async (txCtx) => {
      await submitCallTx(providers, callOptions(), txCtx);
    });

    expect(finalized.public.status).toBe('SucceedEntirely');
  });

  it('NESTS into a transaction context passed as its third argument, rather than opening a fresh scope', async () => {
    // A JavaScript caller can pass a context here -- the parameter is declared
    // as options, and the entry point accepted a context before these era rules
    // by nesting into it. Reading it as an options bag would open a FRESH scope
    // and submit, on its own, the transaction the caller believed was nested:
    // the same "silently ran outside the scope it was handed" failure the
    // mixed-era refusal exists to stop, one path over.
    onPostForkHead();

    // Exercised through the internal entry the public one forwards to, whose
    // third parameter names both shapes -- so this is the same code path a
    // JavaScript caller reaches, without a cast to fake the argument.
    const outer = new TransactionContextImpl<Contract.Any, AnyProvableCircuitId>(providers, undefined);
    await scopedTransaction(providers, async (txCtx) => {
      // The very context that was handed in, not a fresh one.
      expect(txCtx).toBe(outer);
      await submitCallTx(providers, callOptions(), txCtx);
    }, outer);

    // NOTHING was submitted: the outer scope owns the submission, exactly as
    // before. A fresh scope would have submitted here.
    expect(submitLedger9Payload).not.toHaveBeenCalled();
    // And no head read either -- a nested call inherits the outer scope's one
    // reading rather than taking a second.
    expect(providers.publicDataProvider.queryLatestProtocolVersion).not.toHaveBeenCalled();
  });

  const SCOPE_ENTRY_POINTS = [
    ['withContractScopedTransaction', withContractScopedTransaction],
    ['withLedger9ContractScopedTransaction', withLedger9ContractScopedTransaction]
  ] as const;

  it('withLedger9ContractScopedTransaction reads the head once and breadcrumbs it before refusing a pre-fork head', async () => {
    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(PRE_FORK_PROTOCOL_VERSION);
    const debug = vi.fn();
    const body = vi.fn(async () => undefined);

    const rejection = await withLedger9ContractScopedTransaction(
      { ...providers, loggerProvider: { debug, isLevelEnabled: () => true } },
      body
    ).catch((error: unknown) => error);

    expect(rejection).toMatchObject({ reason: 'scope-era-mismatch' });
    expect(providers.publicDataProvider.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
    expect(debug.mock.calls.map(([breadcrumb]) => breadcrumb.decision)).toEqual(['network-version-read']);
    expect(body).not.toHaveBeenCalled();
  });

  it.each(SCOPE_ENTRY_POINTS)('%s reads the head once on a post-fork head and submits the scope', async (_name, scoped) => {
    onPostForkHead();

    await scoped(providers, async (txCtx) => {
      await submitCallTx(providers, callOptions(), txCtx);
    });

    expect(providers.publicDataProvider.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
    expect(submitLedger9Payload).toHaveBeenCalledTimes(1);
  });

  it.each(SCOPE_ENTRY_POINTS)('%s nests into a context passed as its third argument without a head read', async (_name, scoped) => {
    onPostForkHead();
    const outer = new TransactionContextImpl<Contract.Any, AnyProvableCircuitId>(providers, undefined);

    await scoped(
      providers,
      async (txCtx) => {
        expect(txCtx).toBe(outer);
        await submitCallTx(providers, callOptions(), txCtx);
      },
      // @ts-expect-error the parameter is declared as options; a JavaScript caller can still pass a context
      outer
    );

    expect(providers.publicDataProvider.queryLatestProtocolVersion).not.toHaveBeenCalled();
    expect(submitLedger9Payload).not.toHaveBeenCalled();
  });

  it('carries the era it resolved on the scope, so nothing downstream re-reads the head', async () => {
    onPostForkHead();

    let seen: unknown;
    await withContractScopedTransaction(providers, async (txCtx) => {
      seen = txCtx;
      await submitCallTx(providers, callOptions(), txCtx);
    });

    expect(seen).toBeInstanceOf(TransactionContextImpl);
    const resolvedEra = (seen as TransactionContextImpl<Contract.Any, AnyProvableCircuitId>).resolvedEra;
    expect(resolvedEra?.head).toBe('v9');
    expect(resolvedEra?.headProtocolVersion).toBe(POST_FORK_PROTOCOL_VERSION);
  });
});

describe('the era ordering the forward-only fork guard relies on', () => {
  it('lists the ledger eras in chronological order, oldest first', () => {
    // `LEDGER_ERAS` is declared oldest-first, and the fork-crossing guard
    // reads a MOVE DIRECTION off that index. Pinned here rather than assumed:
    // an era inserted out of order would silently invert the direction test and
    // make a backwards head move read as a forward fork crossing.
    expect([...LEDGER_ERAS]).toEqual<readonly LedgerEra[]>(['v8', 'v9', 'v10']);
  });
});

describe('a ledger 8 call handed a scope', () => {
  // A ledger 8 artifact, in the shape `resolveArtifactEra` recognises: own
  // `impureCircuits`, and an `initialState` that is a SYNCHRONOUS function.
  // Asserted below rather than assumed, so this fixture cannot drift into the
  // current-era path and make the negative vacuous.
  const ledger8Contract = {
    impureCircuits: { ledger8Circuit: (): void => undefined },
    initialState: (): Record<string, never> => ({})
  };

  const ledger8CallOptions = () => ({
    compiledContract: ledger8Contract,
    contractAddress: createMockContractAddress(),
    circuitId: 'ledger8Circuit',
    args: []
  });

  it('is the shape the era dispatch calls ledger 8', async () => {
    // Paired with the artifact declaration a ledger 8 bundle carries, because the shape alone no
    // longer decides the era -- it only says which declaration is consulted.
    const declaringLedger8 = { getArtifactRuntimeVersion: async (): Promise<string> => '0.16.0' };

    await expect(resolveArtifactEra(ledger8Contract, declaringLedger8)).resolves.toBe('v8');
  });

  it('is REFUSED rather than silently run outside the scope it was handed', () => {
    const providers = createMockProviders();
    const scope = new TransactionContextImpl<Contract.Any, AnyProvableCircuitId>(providers);

    let caught: unknown;
    try {
      assertScopeAdmitsLedger8Call('ledger8Circuit', scope, 'submitCallTx');
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(EraMismatchError);
    expect((caught as EraMismatchError).reason).toBe('ledger8-call-in-scope');
    expect(hasErrorCode(caught, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
    expect((caught as EraMismatchError).message).toContain('ledger8Circuit');
    expect((caught as EraMismatchError).circuitId).toBe('ledger8Circuit');
    // The remediation has to say where the call CAN go, because the caller's
    // batching intent cannot be honoured either way.
    expect((caught as Error).message).toContain('submitCallTx');
  });

  it('runs normally when it was handed no scope at all', () => {
    expect(() => assertScopeAdmitsLedger8Call('ledger8Circuit', undefined, 'submitCallTx')).not.toThrow();
  });

  it('DELIVERS that refusal with its code intact, through the scope that raised it', async () => {
    // The only place this refusal can be raised is inside a scope callback, so
    // surviving that delivery is the whole of its value. Asserted end-to-end
    // rather than at the throw site: a scope that rebuilt the refusal as a bare
    // Error would still pass the direct exercise above, while every reachable
    // caller got something `hasErrorCode` cannot see.
    const providers = createMockProviders();
    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(POST_FORK_PROTOCOL_VERSION);
    // The bundle has to declare the LEDGER 8 toolchain for this call to reach the scope refusal at
    // all: the shared mock set is the current-era one, and an artifact whose declaration disagrees
    // with its shape is refused at the era decision, before any scope is consulted.
    providers.zkConfigProvider.getArtifactRuntimeVersion = vi.fn().mockResolvedValue('0.16.0');
    eraLoadSlot.rejectFor = undefined;

    let caught: unknown;
    try {
      await withContractScopedTransaction(providers, async (txCtx) => {
        // @ts-expect-error -- the ledger 8 overload admits only a ledger 8
        // scope, which is what makes this reachable from JavaScript only. The
        // directive PINS that claim: an overload that started accepting a
        // ledger 9 scope here would fail this line rather than silently widen the API.
        await submitCallTx(providers, ledger8CallOptions(), txCtx);
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(EraMismatchError);
    expect((caught as EraMismatchError).reason).toBe('ledger8-call-in-scope');
    expect(hasErrorCode(caught, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
    expect((caught as EraMismatchError).message).toContain('ledger8Circuit');
    expect((caught as EraMismatchError).circuitId).toBe('ledger8Circuit');
  });

  it.each([
    ['null', null],
    ['a string', 'not-a-context'],
    ['a plain object', { scopeName: 'looks-like-options' }]
  ])('reports %s passed as the third argument as a BAD ARGUMENT, not as a mixed-era scope', (_label, bad) => {
    // A JavaScript caller's stray third argument is a mistake to fix, not a
    // batching conflict. Telling it that this circuit "cannot join a
    // contract-scoped transaction" would name a scope it never had.
    let caught: unknown;
    try {
      assertScopeAdmitsLedger8Call('ledger8Circuit', bad, 'submitCallTx');
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(InvalidArgumentError);
    expect(caught).not.toBeInstanceOf(EraMismatchError);
    expect((caught as Error).message).toContain('is not a transaction context');
    // And it says where a real one comes from, so the mistake is fixable.
    expect((caught as Error).message).toContain('withContractScopedTransaction');
  });
});

describe('where the two fork-window behaviours meet', () => {
  // A ledger 9 scope refused on a pre-fork head never reaches the stale-head
  // diagnosis: it is refused before any submission exists, so it must fail as a
  // scope-era refusal, never as a stale head.
  it('refuses a ledger 9 scope on a pre-fork head as an era refusal, never as a stale head', async () => {
    const providers = createMockProviders();
    providers.publicDataProvider.queryLatestProtocolVersion = vi
      .fn()
      .mockResolvedValueOnce(PRE_FORK_PROTOCOL_VERSION)
      .mockResolvedValue(POST_FORK_PROTOCOL_VERSION);

    let caught: unknown;
    try {
      await withLedger9ContractScopedTransaction(providers, async () => undefined);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(EraMismatchError);
    expect((caught as EraMismatchError).reason).toBe('scope-era-mismatch');
    // The head is read ONCE. Nothing re-reads it looking for a fork, because
    // there is no submission to diagnose -- the scope was refused before one
    // could exist.
    expect(providers.publicDataProvider.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
  });
});
