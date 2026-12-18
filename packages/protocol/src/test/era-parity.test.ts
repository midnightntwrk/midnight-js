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

import * as ocrt3 from '@midnight-ntwrk/onchain-runtime-v3';
import { hashVerifierKey } from '@midnightntwrk/compact-js';
import * as LedgerV8 from '@midnightntwrk/ledger-v8';
import * as ledgerV9 from '@midnightntwrk/ledger-v9';
import { describe, expect, it } from 'vitest';

import { PROTOCOL_ERROR_CODES, StateDecodeFailedError } from '../errors';
import { loadLedgerEra } from '../lib/era/load-era';
import type {
  CallTranscriptSource,
  ComposeCallOptions,
  ComposeDeployOptions,
  PartitionedCallTranscript
} from '../lib/shared/compose-types';
import type { LedgerEra } from '../lib/shared/ledger-version';
import { expectStructuredCloneable } from './clone-assertions';
import { emptyPartitionContext, fixturePath, readHexFixture } from './fixtures';

// What parity means here, and what it deliberately does NOT mean.
//
// The facade's promise is that the same scenario, run through either era,
// yields the same SHAPE: the same method names, the same result types, the same
// counts, the same entry-point names and verifier-key hashes. It is not a
// promise of byte parity, and asserting that would be asserting something
// false — the two eras serialize to different tagged formats, and
// v8-compose.test.ts pins the v8 transaction tag literally to prove the
// point. A composed transaction is therefore read back apart with the era's own
// decoder and compared structurally, never byte-for-byte across eras.
//
// The one place values ARE compared across eras is the golden pair: two
// committed states of the same contract, one written before the migration and
// one after. Those really must decode to the same data, and that is what makes
// every other comparison below meaningful.



const VERIFIER_KEY = new Uint8Array(
  readFileSync(fixturePath('twin-contract', 'compiled', 'keys', 'increment.verifier'))
);

const FIELD_ALIGNMENT: ocrt3.Alignment = [{ tag: 'atom', value: { tag: 'field' } }];
const fieldValue = (byte: number): ocrt3.AlignedValue => ({
  value: [new Uint8Array(32).fill(byte)],
  alignment: FIELD_ALIGNMENT
});
const PRE_STATE = ocrt3.StateValue.newCell(fieldValue(0x01)).encode();
const PUBLIC_TRANSCRIPT: ocrt3.Op<ocrt3.AlignedValue>[] = [{ noop: { n: 1 } }];

const NETWORK_ID = 'test-network';
const ttl = (): Date => new Date(Date.now() + 3_600_000);

/** How many calls and deploys a composed transaction carries, read back per era. */
interface TransactionShape {
  readonly intents: number;
  readonly calls: readonly {
    readonly address: string;
    readonly entryPoint: string | Uint8Array;
    /**
     * The claimed shielded receives the call's guaranteed transcript declares.
     * Read back because the partitioner starts a transcript's effects from the
     * query context it was handed, so this is where a recorded context that
     * never reached the partitioner becomes visible — on either era.
     */
    readonly claimedShieldedReceives: readonly string[];
  }[];
  readonly deployAddresses: readonly string[];
  readonly deployedStateEntryPoints: readonly (string | Uint8Array)[];
  /**
   * The hash of the verifier key each declared entry point ended up carrying.
   * Read back as well as the entry-point NAME, because an era that registered a
   * different key — or none — would produce the right names and the wrong
   * contract, and the deploy derives its address from that state.
   */
  readonly deployedVerifierKeyHashes: readonly (string | undefined)[];
}

interface EraFixture {
  /** The golden this era wrote: the same contract, before and after the migration. */
  readonly golden: string;
  /** A state declaring `increment` with a real deployed key — what a call dispatches against. */
  readonly keyedContractState: () => Uint8Array;
  /** A state declaring `increment` with a BLANK key — what a constructor produces. */
  readonly blankContractState: () => Uint8Array;
  readonly readTransaction: (bytes: Uint8Array) => TransactionShape;
  /** A payee this era samples for itself — the two eras' samplers are separate. */
  readonly samplePayee: () => Payee;
  /** The unshielded outputs each segment of a composed transaction carries. */
  readonly readUnshieldedOutputs: (bytes: Uint8Array) => SegmentedOutputs;
  /** A single-output Zswap offer serialized by this era's own ledger. */
  readonly sampleZswapOffer: () => Uint8Array;
  /** How many Zswap outputs each segment of a composed transaction carries. */
  readonly readZswapOutputCounts: (bytes: Uint8Array) => SegmentedZswapOutputCounts;
}

/** How many Zswap outputs a composed transaction carries, per segment. */
interface SegmentedZswapOutputCounts {
  readonly guaranteed: number;
  readonly fallible: number;
}

/** Who a claimed unshielded spend pays, and in what. */
interface Payee {
  readonly owner: string;
  readonly token: string;
}

/** The unshielded outputs a composed transaction carries, per segment. */
interface SegmentedOutputs {
  readonly guaranteed: readonly ledgerV9.UtxoOutput[] | undefined;
  readonly fallible: readonly ledgerV9.UtxoOutput[] | undefined;
}

// Declared once against ledger-v9 and used on BOTH eras: `Transcript` and
// `Effects` are structurally identical across the two eras (the drift gate at
// the bottom of v8-executable.test.ts pins that), and `ComposeCallOptions`
// declares this shape in the ledger-v9 algebra for exactly that reason.
const payingTranscript = (payee: Payee, value: bigint): ledgerV9.Transcript<ledgerV9.AlignedValue> => ({
  gas: { readTime: 0n, computeTime: 0n, bytesWritten: 0n, bytesDeleted: 0n },
  effects: {
    claimedNullifiers: [],
    claimedShieldedReceives: [],
    claimedShieldedSpends: [],
    claimedContractCalls: [],
    shieldedMints: new Map(),
    unshieldedMints: new Map(),
    unshieldedInputs: new Map(),
    unshieldedOutputs: new Map(),
    claimedUnshieldedSpends: new Map([
      [
        [
          { tag: 'unshielded', raw: payee.token } as ledgerV9.TokenType,
          { tag: 'user', address: payee.owner } as ledgerV9.PublicAddress
        ],
        value
      ]
    ])
  },
  program: []
});

// Absent rather than a hash of nothing: hashing an empty key yields a
// real-looking digest, which is exactly the confusion `ContractEntryPointPojo`
// documents avoiding.
const hashOf = (verifierKey: Uint8Array | undefined): string | undefined =>
  verifierKey === undefined ? undefined : hashVerifierKey(verifierKey);

const GUARANTEED_PAYOUT = 42n;
const FALLIBLE_PAYOUT = 7n;

/**
 * A transcript claiming a user-addressed spend in a token type the compose path cannot
 * pay out. Built in the ledger's declared algebra like {@link payingTranscript},
 * so it reaches both eras as a caller's transcript does.
 */
const unpayableTranscript = (
  payee: Payee,
  tokenType: ledgerV9.TokenType
): ledgerV9.Transcript<ledgerV9.AlignedValue> => ({
  ...payingTranscript(payee, GUARANTEED_PAYOUT),
  effects: {
    ...payingTranscript(payee, GUARANTEED_PAYOUT).effects,
    claimedUnshieldedSpends: new Map([
      [[tokenType, { tag: 'user', address: payee.owner } as ledgerV9.PublicAddress], GUARANTEED_PAYOUT]
    ])
  }
});

const unpayableTranscriptSource = (payee: Payee, tokenType: ledgerV9.TokenType): CallTranscriptSource => ({
  kind: 'partitioned',
  guaranteed: unpayableTranscript(payee, tokenType)
});

const payingTranscriptSource = (payee: Payee): CallTranscriptSource => ({
  kind: 'partitioned',
  guaranteed: payingTranscript(payee, GUARANTEED_PAYOUT),
  fallible: payingTranscript(payee, FALLIBLE_PAYOUT)
});

const ledger8Fixture: EraFixture = {
  golden: 'state-v8.hex',
  keyedContractState: () => {
    const contractState = new LedgerV8.ContractState();
    const operation = new LedgerV8.ContractOperation();
    operation.verifierKey = VERIFIER_KEY;
    contractState.setOperation('increment', operation);
    return contractState.serialize();
  },
  blankContractState: () => {
    const contractState = new LedgerV8.ContractState();
    contractState.setOperation('increment', new LedgerV8.ContractOperation());
    return contractState.serialize();
  },
  readTransaction: (bytes) => {
    const back = LedgerV8.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', bytes);
    const intents = [...(back.intents?.values() ?? [])];
    const actions = intents.flatMap((intent) => intent.actions);
    const deploys = actions.filter((action) => action instanceof LedgerV8.ContractDeploy);
    return {
      intents: intents.length,
      calls: actions
        .filter((action) => action instanceof LedgerV8.ContractCall)
        .map((call) => ({
          address: call.address,
          entryPoint: call.entryPoint,
          claimedShieldedReceives: call.guaranteedTranscript?.effects.claimedShieldedReceives ?? []
        })),
      deployAddresses: deploys.map((deploy) => deploy.address),
      deployedStateEntryPoints: deploys.flatMap((deploy) => deploy.initialState.operations()),
      deployedVerifierKeyHashes: deploys.flatMap((deploy) =>
        deploy.initialState
          .operations()
          .map((entryPoint) => hashOf(deploy.initialState.operation(entryPoint)?.verifierKey))
      )
    };
  },
  samplePayee: () => ({ owner: LedgerV8.sampleUserAddress(), token: LedgerV8.sampleRawTokenType() }),
  readUnshieldedOutputs: (bytes) => {
    const back = LedgerV8.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', bytes);
    const intents = [...(back.intents?.values() ?? [])];
    return {
      guaranteed: intents[0]?.guaranteedUnshieldedOffer?.outputs,
      fallible: intents[0]?.fallibleUnshieldedOffer?.outputs
    };
  },
  sampleZswapOffer: () => {
    const coin = LedgerV8.createShieldedCoinInfo(LedgerV8.sampleRawTokenType(), 100n);
    const output = LedgerV8.ZswapOutput.new(coin, 0, LedgerV8.sampleCoinPublicKey(), LedgerV8.sampleEncryptionPublicKey());
    return LedgerV8.ZswapOffer.fromOutput(output).serialize();
  },
  readZswapOutputCounts: (bytes) => {
    const back = LedgerV8.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', bytes);
    return {
      guaranteed: back.guaranteedOffer?.outputs.length ?? 0,
      fallible: [...(back.fallibleOffer?.values() ?? [])].reduce((total, offer) => total + offer.outputs.length, 0)
    };
  }
};

const ledger9Fixture: EraFixture = {
  golden: 'state-migrated-v9.hex',
  keyedContractState: () => {
    const contractState = new ledgerV9.ContractState();
    const operation = new ledgerV9.ContractOperation();
    operation.verifierKey = VERIFIER_KEY;
    contractState.setOperation('increment', operation);
    return contractState.serialize();
  },
  blankContractState: () => {
    const contractState = new ledgerV9.ContractState();
    contractState.setOperation('increment', new ledgerV9.ContractOperation());
    return contractState.serialize();
  },
  readTransaction: (bytes) => {
    const back = ledgerV9.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', bytes);
    const intents = [...(back.intents?.values() ?? [])];
    const actions = intents.flatMap((intent) => intent.actions);
    const deploys = actions.filter((action) => action instanceof ledgerV9.ContractDeploy);
    return {
      intents: intents.length,
      calls: actions
        .filter((action) => action instanceof ledgerV9.ContractCall)
        .map((call) => ({
          address: call.address,
          entryPoint: call.entryPoint,
          claimedShieldedReceives: call.guaranteedTranscript?.effects.claimedShieldedReceives ?? []
        })),
      deployAddresses: deploys.map((deploy) => deploy.address),
      deployedStateEntryPoints: deploys.flatMap((deploy) => deploy.initialState.operations()),
      deployedVerifierKeyHashes: deploys.flatMap((deploy) =>
        deploy.initialState
          .operations()
          .map((entryPoint) => hashOf(deploy.initialState.operation(entryPoint)?.verifierKey))
      )
    };
  },
  samplePayee: () => ({ owner: ledgerV9.sampleUserAddress(), token: ledgerV9.sampleRawTokenType() }),
  readUnshieldedOutputs: (bytes) => {
    const back = ledgerV9.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', bytes);
    const intents = [...(back.intents?.values() ?? [])];
    return {
      guaranteed: intents[0]?.guaranteedUnshieldedOffer?.outputs,
      fallible: intents[0]?.fallibleUnshieldedOffer?.outputs
    };
  },
  sampleZswapOffer: () => {
    const coin = ledgerV9.createShieldedCoinInfo(ledgerV9.sampleRawTokenType(), 100n);
    const output = ledgerV9.ZswapOutput.new(coin, 0, ledgerV9.sampleCoinPublicKey(), ledgerV9.sampleEncryptionPublicKey());
    return ledgerV9.ZswapOffer.fromOutput(output).serialize();
  },
  readZswapOutputCounts: (bytes) => {
    const back = ledgerV9.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', bytes);
    return {
      guaranteed: back.guaranteedOffer?.outputs.length ?? 0,
      fallible: [...(back.fallibleOffer?.values() ?? [])].reduce((total, offer) => total + offer.outputs.length, 0)
    };
  }
};

// The eras this file runs the scenario on, and the only key space `FIXTURES`
// claims to cover. Deliberately narrower than `LedgerEra`: a fixture here is a
// golden pair plus a hand-written reader per era, so coverage is added by
// writing one, not by widening a type. `satisfies` keeps the names real eras.
const ERAS = ['v8', 'v9'] as const satisfies readonly LedgerEra[];
type ParityEra = (typeof ERAS)[number];

const FIXTURES: Readonly<Record<ParityEra, EraFixture>> = { v8: ledger8Fixture, v9: ledger9Fixture };

const callOptionsFor = (version: ParityEra): ComposeCallOptions => ({
  calls: [
    {
      contractAddress: ocrt3.dummyContractAddress(),
      circuitId: 'increment',
      contractStateBytes: FIXTURES[version].keyedContractState(),
      // Named explicitly: this test compares the two eras' assembly, not their cost models.
      ledgerParametersBytes: 'initial',
      transcript: {
        kind: 'unpartitioned',
        preState: PRE_STATE,
        publicTranscript: PUBLIC_TRANSCRIPT,
        partitionContext: emptyPartitionContext()
      },
      privateTranscriptOutputs: [],
      input: fieldValue(0x10),
      output: fieldValue(0x20)
    }
  ],
  networkId: NETWORK_ID,
  ttl: ttl()
});

const deployOptionsFor = (version: ParityEra): ComposeDeployOptions => ({
  contractStateBytes: FIXTURES[version].blankContractState(),
  verifierKeys: new Map([['increment', VERIFIER_KEY]]),
  networkId: NETWORK_ID,
  ttl: ttl()
});

const caught = (read: () => unknown): unknown => {
  try {
    read();
  } catch (error) {
    return error;
  }
  throw new Error('expected the read to throw');
};

describe('the two ledger eras run the same scenario', () => {
  // The golden pair is the one place a cross-era VALUE comparison is legitimate:
  // the two files are the same contract's state either side of the migration, so
  // reading each through its own era must land on identical data. Everything
  // else in this file compares shape, because the eras' serializations differ by
  // design.
  it('reads the golden pair to identical state', async () => {
    const [v8, v9] = await Promise.all([loadLedgerEra('v8'), loadLedgerEra('v9')]);

    expect(v8.extractState(readHexFixture(ledger8Fixture.golden))).toEqual(
      v9.extractState(readHexFixture(ledger9Fixture.golden))
    );
  });

  it('decodes the golden pair to the same entry points and the same verifier-key hashes', async () => {
    const [v8, v9] = await Promise.all([loadLedgerEra('v8'), loadLedgerEra('v9')]);

    const fromLedger8 = v8.decodeContractState(readHexFixture(ledger8Fixture.golden));
    const fromLedger9 = v9.decodeContractState(readHexFixture(ledger9Fixture.golden));

    expect(Object.keys(fromLedger8).sort()).toEqual(Object.keys(fromLedger9).sort());
    expect(fromLedger8.entryPoints.map((entry) => entry.circuitId).sort()).toEqual(
      fromLedger9.entryPoints.map((entry) => entry.circuitId).sort()
    );
    // The hash is what a prover resolves an artifact by, so the two eras
    // disagreeing here would send the same contract to two different keys.
    const hashesByCircuit = (pojo: typeof fromLedger8): [string, string | undefined][] =>
      pojo.entryPoints.map((entry) => [entry.circuitId, entry.verifierKeyHash]);
    expect(hashesByCircuit(fromLedger8).sort()).toEqual(hashesByCircuit(fromLedger9).sort());
    expect(fromLedger8.entryPoints.every((entry) => entry.verifierKeyHash !== undefined)).toBe(true);
  });

  // Both eras partition an unpartitioned transcript themselves, so both have to
  // bridge the context the call recorded onto the query context they partition
  // against. Asserted through the composed transaction, per era: the
  // partitioner starts the transcript's effects from that context, so an era
  // that dropped it composes a call declaring nothing was received.
  it.each(ERAS)('bridges the context an unpartitioned call recorded on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const received = 'ef'.repeat(32);
    const base = callOptionsFor(version);
    const [call] = base.calls;
    if (call.transcript.kind !== 'unpartitioned') {
      throw new Error('the parity call fixture is expected to arrive unpartitioned');
    }
    const recorded = call.transcript.partitionContext;
    const options: ComposeCallOptions = {
      ...base,
      calls: [
        {
          ...call,
          transcript: {
            ...call.transcript,
            partitionContext: {
              ...recorded,
              effects: { ...recorded.effects, claimedShieldedReceives: [received] }
            }
          }
        }
      ]
    };

    const shape = FIXTURES[version].readTransaction(era.composeCallTx(options).txBytes);

    expect(shape.calls[0].claimedShieldedReceives).toEqual([received]);
  });

  it.each(ERAS)('composes one call into one intent on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const options = callOptionsFor(version);

    const shape = FIXTURES[version].readTransaction(era.composeCallTx(options).txBytes);

    expect(shape.intents).toBe(1);
    expect(shape.calls).toHaveLength(1);
    expect(shape.calls[0].address).toBe(options.calls[0].contractAddress);
    expect(shape.calls[0].entryPoint).toBe('increment');
    expect(shape.deployAddresses).toEqual([]);
  });

  // The aggregation of user-addressed unshielded payouts is not a v9
  // refinement — a call that pays a user out has to carry the offer on EITHER
  // era, or it composes into an unbalanced transaction the node rejects on
  // submission with nothing having reported a problem at composition time.
  // Asserted per era against that era's own sampled payee: the samplers are
  // separate, so the addresses are not comparable across eras, but the payout
  // the offer carries is.
  it.each(ERAS)('attaches the unshielded offer each segment pays out on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const payee = FIXTURES[version].samplePayee();
    const options = callOptionsFor(version);

    const { txBytes } = era.composeCallTx({
      ...options,
      calls: [{ ...options.calls[0], transcript: payingTranscriptSource(payee) }]
    });

    const outputs = FIXTURES[version].readUnshieldedOutputs(txBytes);
    expect(outputs.guaranteed).toEqual([{ value: GUARANTEED_PAYOUT, owner: payee.owner, type: payee.token }]);
    expect(outputs.fallible).toEqual([{ value: FALLIBLE_PAYOUT, owner: payee.owner, type: payee.token }]);
  });

  // The refusals that guard that payout, run through `composeCallTx` on BOTH
  // eras rather than against a hand-built literal. Both are transcript faults,
  // so the transcript makes a real WASM round-trip on the way in: a vendor bump
  // that renamed a token-type discriminant would leave a unit test on a literal
  // green and drop the payout here.
  it.each(ERAS)('refuses a dust payout to a user address on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const payee = FIXTURES[version].samplePayee();
    const options = callOptionsFor(version);

    expect(() =>
      era.composeCallTx({
        ...options,
        calls: [{ ...options.calls[0], transcript: unpayableTranscriptSource(payee, { tag: 'dust' }) }]
      })
    ).toThrowError(
      expect.objectContaining({
        code: PROTOCOL_ERROR_CODES.COMPOSE_FAILED,
        stage: 'call-dust-payout',
        version,
        circuitId: 'increment'
      })
    );
  });

  it.each(ERAS)('refuses a shielded payout to a user address on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const payee = FIXTURES[version].samplePayee();
    const options = callOptionsFor(version);

    expect(() =>
      era.composeCallTx({
        ...options,
        calls: [
          { ...options.calls[0], transcript: unpayableTranscriptSource(payee, { tag: 'shielded', raw: payee.token }) }
        ]
      })
    ).toThrowError(
      expect.objectContaining({
        code: PROTOCOL_ERROR_CODES.COMPOSE_FAILED,
        stage: 'call-unsupported-payout',
        version,
        circuitId: 'increment'
      })
    );
  });

  // A partitioned source carrying neither half type-checks, and composing it
  // would claim a circuit ran while recording nothing. Both eras pass a
  // caller-supplied pair straight through, so both must refuse this one.
  it.each(ERAS)('refuses a partitioned transcript carrying neither half on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const options = callOptionsFor(version);

    expect(() =>
      era.composeCallTx({
        ...options,
        calls: [{ ...options.calls[0], transcript: { kind: 'partitioned' } }]
      })
    ).toThrowError(
      expect.objectContaining({
        code: PROTOCOL_ERROR_CODES.COMPOSE_FAILED,
        stage: 'call-transcript-empty',
        version,
        circuitId: 'increment'
      })
    );
  });

  it.each(ERAS)('composes a deploy whose returned address is the one the transaction carries on %s', async (version) => {
    const era = await loadLedgerEra(version);

    const result = era.composeDeployTx(deployOptionsFor(version));

    const shape = FIXTURES[version].readTransaction(result.txBytes);
    expect(shape.intents).toBe(1);
    expect(shape.calls).toEqual([]);
    expect(shape.deployAddresses).toEqual([result.contractAddress]);
    expect(shape.deployedStateEntryPoints).toEqual(['increment']);
    // The KEY crossed, not just its name: both eras must register the very key
    // the caller supplied, or the deployed contract cannot verify a call and
    // its address does not match the caller's artifacts.
    expect(shape.deployedVerifierKeyHashes).toEqual([hashVerifierKey(VERIFIER_KEY)]);
  });

  // Parity of the happy path is the easy half. A caller writing era-agnostic
  // code also has to be able to handle a refusal the same way on both eras, so
  // the coded refusals for a malformed envelope are pinned per era too.
  // Both read methods have to fail the same way. They did not: extractState
  // raised StateConversionFailedError, which carries no `version` and names a
  // down-conversion stage the caller never asked for, while decodeContractState
  // raised StateDecodeFailedError. A caller could not write one handler.
  it.each(ERAS)('reports an unreadable envelope the same way from both read methods on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const unreadable = new Uint8Array([1, 2, 3]);

    const fromExtract = caught(() => era.extractState(unreadable));
    const fromDecode = caught(() => era.decodeContractState(unreadable));

    for (const error of [fromExtract, fromDecode]) {
      expect(error).toBeInstanceOf(StateDecodeFailedError);
      expect(error).toMatchObject({ code: PROTOCOL_ERROR_CODES.STATE_DECODE_FAILED, version });
      expect((error as StateDecodeFailedError).cause).toBeDefined();
    }
  });

  it.each(ERAS)('refuses an empty network id with the same coded error on %s', async (version) => {
    const era = await loadLedgerEra(version);

    expect(() => era.composeCallTx({ ...callOptionsFor(version), networkId: '' })).toThrowError(
      expect.objectContaining({ code: PROTOCOL_ERROR_CODES.COMPOSE_OPTION_INVALID, option: 'networkId', version })
    );
  });

  it.each(ERAS)('refuses an invalid ttl with the same coded error on %s', async (version) => {
    const era = await loadLedgerEra(version);

    expect(() => era.composeCallTx({ ...callOptionsFor(version), ttl: new Date('not-a-date') })).toThrowError(
      expect.objectContaining({ code: PROTOCOL_ERROR_CODES.COMPOSE_OPTION_INVALID, option: 'ttl', version })
    );
  });

  // The two eras are interchangeable for a coin-moving call: BOTH read the
  // caller's offer bytes and carry the resulting offer into the transaction.
  // They were not — the v8 path refused the option outright — and a caller whose
  // circuit moved coins could compose it on one era only.
  it.each(ERAS)('carries a supplied Zswap offer into the transaction on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const fixture = FIXTURES[version];

    const { txBytes } = era.composeCallTx({
      ...callOptionsFor(version),
      zswapOffer: () => ({ guaranteedBytes: fixture.sampleZswapOffer(), fallibleBytes: fixture.sampleZswapOffer() })
    });

    expect(fixture.readZswapOutputCounts(txBytes)).toEqual({ guaranteed: 1, fallible: 1 });
  });

  it.each(ERAS)('refuses unreadable Zswap offer bytes with the same coded error on %s', async (version) => {
    const era = await loadLedgerEra(version);

    expect(() =>
      era.composeCallTx({ ...callOptionsFor(version), zswapOffer: () => ({ guaranteedBytes: new Uint8Array([1, 2, 3]) }) })
    ).toThrowError(
      expect.objectContaining({ code: PROTOCOL_ERROR_CODES.COMPOSE_OPTION_INVALID, option: 'zswapOffer', version })
    );
  });

  // The offer is the LAST thing either call leg reads, which only stays true if
  // it is read after the unshielded payout is aggregated off the assembled
  // intent. Both of those steps throw, so a call carrying an unpayable payout
  // AND unreadable offer bytes is the one input that can tell the two orders
  // apart -- each single-fault check above triggers only one of them and stays
  // green either way.
  it.each(ERAS)('names the unshielded payout ahead of unreadable offer bytes on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const payee = FIXTURES[version].samplePayee();
    const options = callOptionsFor(version);

    expect(() =>
      era.composeCallTx({
        ...options,
        calls: [
          { ...options.calls[0], transcript: unpayableTranscriptSource(payee, { tag: 'shielded', raw: payee.token }) }
        ],
        zswapOffer: () => ({ guaranteedBytes: new Uint8Array([1, 2, 3]) })
      })
    ).toThrowError(
      expect.objectContaining({
        code: PROTOCOL_ERROR_CODES.COMPOSE_FAILED,
        stage: 'call-unsupported-payout',
        version,
        circuitId: 'increment'
      })
    );
  });

  // Each of the checks above passes exactly one bad option, which is why the
  // eras could report a DIFFERENT option for the same input while both of those
  // stayed green: the v8 path used to reach its own era-specific refusals before
  // the envelope was looked at, so an empty network id lost to a Zswap offer on
  // v8 and won on v9. A caller writing one error-handling path across both eras
  // has to see the same option named first for the same options object.
  it.each(ERAS)('names the envelope first when a second option is also bad on %s', async (version) => {
    const era = await loadLedgerEra(version);

    expect(() =>
      era.composeCallTx({
        ...callOptionsFor(version),
        networkId: '',
        zswapOffer: () => ({ guaranteedBytes: new Uint8Array([0xff, 0xff]) })
      })
    ).toThrowError(
      expect.objectContaining({ code: PROTOCOL_ERROR_CODES.COMPOSE_OPTION_INVALID, option: 'networkId', version })
    );
  });

  it.each(ERAS)('names the envelope first on a deploy with a second bad option on %s', async (version) => {
    const era = await loadLedgerEra(version);
    const { verifierKeys: _omitted, ...rest } = deployOptionsFor(version);

    expect(() => era.composeDeployTx({ ...rest, ttl: new Date('not-a-date') })).toThrowError(
      expect.objectContaining({ code: PROTOCOL_ERROR_CODES.COMPOSE_OPTION_INVALID, option: 'ttl', version })
    );
  });

  // The boundary rule, MECHANISED: only plain data crosses the facade. A
  // `wasm-bindgen` handle is a plain object whose only own property is a
  // `__wbg_ptr` number, so it clones WITHOUT throwing -- "did not throw" is
  // therefore no evidence at all, and the previous form of this test asserted
  // exactly that. `expectStructuredCloneable` rejects a handle by walking the
  // value's own structure for that pointer property; read its doc for what the
  // walk does and does not reach. See ADR-0010.
  it.each(ERAS)('returns only structured-cloneable data from every %s method', async (version) => {
    const era = await loadLedgerEra(version);
    const golden = readHexFixture(FIXTURES[version].golden);

    expectStructuredCloneable(era.extractState(golden));
    expectStructuredCloneable(era.decodeContractState(golden));
    expectStructuredCloneable(era.composeCallTx(callOptionsFor(version)));
    expectStructuredCloneable(era.composeDeployTx(deployOptionsFor(version)));
  });

  // Guards the guard: if this ever FAILS, `expectStructuredCloneable` has
  // stopped distinguishing a handle from plain data and every use of it above
  // has quietly become a no-op.
  //
  // `plainResult` is plain data -- the test named 'returns only
  // structured-cloneable data from every %s method', directly above, asserts
  // exactly that -- and the pointer field is hand-built, not produced by a real
  // WASM handle. This exercises a COLLAPSED-HANDLE SHAPE, i.e. what a live
  // handle degrades to after `structuredClone` already ran (see
  // `clone-assertions.ts`), not rejection of a live handle end to end. The
  // stand-in is faithful for the check under test because `__wbg_ptr` is an OWN
  // property on a LIVE wasm-bindgen instance too, so the `hasOwnProperty` test
  // the walk relies on fires identically on either shape.
  //
  // The MESSAGE is asserted, not merely "something threw": a bare `.toThrow()`
  // is equally satisfied by a vitest AssertionError or by a TypeError raised
  // somewhere else entirely, which would let the handle walk be completely dead
  // while this test stayed green.
  it('rejects a collapsed-handle shape, which the previous "does not throw" form accepted', async () => {
    const era = await loadLedgerEra('v9');
    const plainResult = era.composeDeployTx(deployOptionsFor('v9'));
    const withCollapsedHandleShape = { ...plainResult, leaked: { __wbg_ptr: 1232224 } };

    expect(() => structuredClone(withCollapsedHandleShape)).not.toThrow();
    expect(() => expectStructuredCloneable(withCollapsedHandleShape)).toThrowError(
      /carries a WASM handle \(own `__wbg_ptr`\) at value\.leaked$/
    );
  });

  // `Object.entries(new Set([handle]))` is `[]`, so a `Set` walked by the generic own-property
  // catch-all reports no members at all and a handle behind one passes silently. The walk carries
  // an explicit `Set` branch for exactly this, mirroring its `Map` branch; this is what goes red if
  // that branch is removed.
  it('rejects a handle behind a Set, which an own-property catch-all cannot see', async () => {
    const era = await loadLedgerEra('v9');
    const plainResult = era.composeDeployTx(deployOptionsFor('v9'));
    const withHandleInASet = { ...plainResult, leaked: new Set([{ __wbg_ptr: 1232224 }]) };

    expect(() => structuredClone(withHandleInASet)).not.toThrow();
    expect(() => expectStructuredCloneable(withHandleInASet)).toThrowError(
      /carries a WASM handle \(own `__wbg_ptr`\) at value\.leaked<set entry 0>$/
    );
  });

  // The `Map` half of the same hole, and the half that matters more: `Object.entries(new Map(...))`
  // is `[]` exactly as it is for a `Set`, but unlike `Set` a `Map` is a shape these methods really
  // do return -- `claimedUnshieldedSpends` and `verifierKeys` above are both maps. Without these
  // two the walk's `Map` branch could be deleted and every suite would stay green.
  //
  // Both halves the branch emits are pinned, because it enumerates keys AND values: a handle used
  // as a key is as much of a leak as one used as a value, and only the value half would be caught
  // by a branch that walked `map.values()` alone.
  it('rejects a handle behind a Map value, the shape these methods really return', async () => {
    const era = await loadLedgerEra('v9');
    const plainResult = era.composeDeployTx(deployOptionsFor('v9'));
    const withHandleAsMapValue = { ...plainResult, leaked: new Map([['increment', { __wbg_ptr: 1232224 }]]) };

    expect(() => structuredClone(withHandleAsMapValue)).not.toThrow();
    expect(() => expectStructuredCloneable(withHandleAsMapValue)).toThrowError(
      /carries a WASM handle \(own `__wbg_ptr`\) at value\.leaked<map value 0>$/
    );
  });

  it('rejects a handle used as a Map key', async () => {
    const era = await loadLedgerEra('v9');
    const plainResult = era.composeDeployTx(deployOptionsFor('v9'));
    const withHandleAsMapKey = { ...plainResult, leaked: new Map([[{ __wbg_ptr: 1232224 }, 'increment']]) };

    expect(() => structuredClone(withHandleAsMapKey)).not.toThrow();
    expect(() => expectStructuredCloneable(withHandleAsMapKey)).toThrowError(
      /carries a WASM handle \(own `__wbg_ptr`\) at value\.leaked<map key 0>$/
    );
  });

  // Both eras hand the offer factory the same split for the same call, and
  // answer with it. The ledger 8 CALL pipeline depends on exactly this: it can
  // only route a Zswap coin once it holds the split, and the factory is the
  // only place that split is ever offered.
  it.each(ERAS)('hands %s the same partition to route against, and answers with it', async (version) => {
    // Arrange.
    const era = await loadLedgerEra(version);
    const routed: PartitionedCallTranscript[] = [];

    // Act.
    const result = era.composeCallTx({
      ...callOptionsFor(version),
      zswapOffer: (partitions) => {
        routed.push(...partitions);
        return {};
      }
    });

    // Assert: this fixture's program is wholly guaranteed on both eras. Pinned
    // in both directions -- a factory handed an empty pair would satisfy a
    // one-sided check and route every coin into the guaranteed segment.
    expect(routed).toHaveLength(1);
    const [guaranteed, fallible] = routed[0];
    expect(guaranteed).toBeDefined();
    expect(fallible).toBeUndefined();
    expect(result.partitions).toEqual(routed);
  });

  it.each(ERAS)('exposes the same method names on %s', async (version) => {
    const era = await loadLedgerEra(version);

    expect(Object.keys(era).sort()).toEqual([
      'composeCallTx',
      'composeDeployTx',
      'decodeContractState',
      'extractState',
      'version'
    ]);
  });
});
