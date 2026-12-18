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
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { type LedgerEra, UnknownLedgerEraError } from '@midnightntwrk/midnight-js-protocol';
import type { ContractStateRead } from '@midnightntwrk/midnight-js-types';
import {
  CONTRACTS_ERROR_CODES,
  DeserializationError,
  errorCategory,
  hasErrorCode,
  UTILS_ERROR_CODES
} from '@midnightntwrk/midnight-js-utils';
import { beforeAll, describe, expect, it, type Mock, vi } from 'vitest';

import {
  EraMismatchError,
  type EraMismatchReason,
  IndexerInconsistencyError,
  NetworkVersionStateMismatchError
} from '../errors';
import {
  assertEraCompatible,
  decodeLedger9ContractState,
  ERA_PAIRING,
  type EraPairing,
  resolveArtifactEra,
  resolveContractStateEra,
  resolveOperationEra
} from '../internal/era';
import { NEITHER_ERA_CONTRACT_MESSAGE } from '../ledger8-contract';
import { contractStateRead, createMockCompiledContract } from './test-mocks';

// The shared hard-fork fixture tree. Reached by relative path rather than through a package
// dependency: `testkit-js` depends on `midnight-js-contracts`, so declaring it as a dependency
// here would close a workspace cycle. `packages/protocol/src/test/fixtures.ts` and
// `ledger8-contract.test.ts` reach the same tree the same way.
const FIXTURES_DIR = resolve(fileURLToPath(new URL('../../../../', import.meta.url)), 'testkit-js/testkit-js/src/fixtures/hf');

const readHexFixture = (name: string): Uint8Array =>
  Uint8Array.from(Buffer.from(readFileSync(resolve(FIXTURES_DIR, name), 'utf8').trim(), 'hex'));

// The registered symbol `@midnightntwrk/compact-js` brands its `CompiledContract` prototype
// with. Spelled out rather than imported, so the assertion below is about the literal key and
// keeps holding if the vendor moves where the constant is exported from.
const COMPILED_CONTRACT_BRAND = Symbol.for('compact-js/CompiledContract');

const SHIELDED_MAP_MODULE = './resources/compiled/shielded-map/contract/index.js';

interface RawCurrentEraContract {
  readonly impureCircuits: Readonly<Record<string, unknown>>;
  initialState(options: unknown): Promise<unknown>;
}

const rawState = (raw: Uint8Array, protocolVersion: number): ContractStateRead => contractStateRead(raw, protocolVersion);

// Spelled as a `Mock` over the real signature rather than `ReturnType<typeof vi.fn>`, which is the
// un-parameterised mock type and drops the call signature -- so the spy would not satisfy
// `HeadVersionSource` and every call site would fail to type-check.
type HeadSpy = Mock<() => Promise<number>>;

// Each queued value answers ONE head read, in order, so a test that expects a single read cannot
// pass by accident against a spy that would happily answer a second one with the same value.
const headSource = (...protocolVersions: readonly number[]): { readonly queryLatestProtocolVersion: HeadSpy } => {
  const queryLatestProtocolVersion: HeadSpy = vi.fn<() => Promise<number>>();
  for (const protocolVersion of protocolVersions) {
    queryLatestProtocolVersion.mockResolvedValueOnce(protocolVersion);
  }
  return { queryLatestProtocolVersion };
};

const rejectingHeadSource = (error: Error): { readonly queryLatestProtocolVersion: HeadSpy } => ({
  queryLatestProtocolVersion: vi.fn<() => Promise<number>>().mockRejectedValue(error)
});

const LEDGER8_HEAD = 1_000_000;
const LEDGER9_HEAD = 2_000_000;

// One bundle per toolchain, which is what the dispatch reads for either shape. Declared here rather
// than mocked per test: every case below wants one of the two answers.
const LEDGER8_BUNDLE = { getArtifactRuntimeVersion: async (): Promise<string> => '0.16.0' };
const LEDGER9_BUNDLE = { getArtifactRuntimeVersion: async (): Promise<string> => '0.23.0' };

describe('resolveArtifactEra: which execution pipeline an artifact belongs to', () => {
  it('routes the current-era CompiledContract container to the ledger9 pipeline', async () => {
    // Arrange: the container this repo's own mocks build, which is what every current-era
    // caller passes.
    const container = createMockCompiledContract();

    // Act + Assert
    await expect(resolveArtifactEra(container, LEDGER9_BUNDLE)).resolves.toBe('v9' satisfies LedgerEra);
  });

  it('refuses a current-era container served with a ledger 8 bundle', async () => {
    await expect(resolveArtifactEra(createMockCompiledContract(), LEDGER8_BUNDLE)).rejects.toMatchObject({
      reason: 'ledger8-artifacts-in-ledger9-container'
    });
  });

  it('routes an object with the ledger 8 shape to the ledger 8 pipeline', async () => {
    // The real ledger 8 (`compact-runtime@0.16`) artifact is asserted against this resolver in
    // `era-dispatch-ledger8.test.ts`, which needs a module-scoped runtime stub this file must not
    // install: the current-era artifact below needs the REAL runtime. The shape asserted there and
    // the shape built here are the same one -- `impureCircuits` with a SYNCHRONOUS `initialState`.
    const ledger8Artifact = {
      impureCircuits: { increment: (): void => undefined },
      initialState: (): Record<string, never> => ({})
    };

    await expect(resolveArtifactEra(ledger8Artifact, LEDGER8_BUNDLE)).resolves.toBe('v8' satisfies LedgerEra);
  });

  describe('the near-miss a JavaScript caller actually hits', () => {
    let rawCurrentEraContract: RawCurrentEraContract;

    beforeAll(async () => {
      const mod = (await import(SHIELDED_MAP_MODULE)) as {
        Contract: new (witnesses: unknown) => RawCurrentEraContract;
      };
      rawCurrentEraContract = new mod.Contract({
        dummy: (ctx: { privateState: undefined }) => [ctx.privateState, []]
      });
    });

    it('refuses a raw current-era Contract instance passed instead of its container', async () => {
      // This is the blind spot the superseded provisional predicate documented and could not close:
      // a raw current-era contract carries `impureCircuits` too, so a structural test for that
      // member alone misclassifies it as ledger 8. An `AsyncFunction` `initialState` refuses it
      // outright -- a build step can erase that name but never fabricate it, so reading it is sound
      // in the refusing direction and unsound in the accepting one.
      expect(rawCurrentEraContract.initialState.constructor.name).toBe('AsyncFunction');

      await expect(resolveArtifactEra(rawCurrentEraContract, LEDGER8_BUNDLE)).rejects.toBeInstanceOf(
        EraMismatchError
      );
      const error = await resolveArtifactEra(rawCurrentEraContract, LEDGER8_BUNDLE).catch(
        (thrown: unknown) => thrown
      );
      expect(error).toBeInstanceOf(EraMismatchError);
      expect((error as EraMismatchError).reason).toBe('unwrapped-ledger9-contract');
      expect(hasErrorCode(error, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
      // The message has to name the actual mistake, because the fix is one step: wrap it.
      expect((error as EraMismatchError).message).toMatch(/CompiledContract/);
    });
  });

  it.each([
    ['a plain object', {}],
    ['null', null],
    ['undefined', undefined],
    ['a string', 'contract'],
    ['an object with a non-string tag', { tag: 7 }],
    ['an object whose initialState is not a function', { impureCircuits: {}, initialState: 'nope' }]
  ])('refuses %s as belonging to neither era', async (_label, candidate) => {
    const error = await resolveArtifactEra(candidate, LEDGER8_BUNDLE).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(EraMismatchError);
    expect((error as EraMismatchError).reason).toBe('unrecognised-contract-shape');
    expect(hasErrorCode(error, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
    // The single settled wording, reused rather than re-invented here.
    expect((error as EraMismatchError).message).toContain(NEITHER_ERA_CONTRACT_MESSAGE);
  });

  it.each([
    [
      'a generator function',
      function* generatorInitialState(): Generator<number> {
        yield 1;
      }
    ],
    [
      'an async generator function',
      async function* asyncGeneratorInitialState(): AsyncGenerator<number> {
        yield 1;
      }
    ]
  ])('refuses an object carrying impureCircuits whose initialState is %s', async (_label, initialState) => {
    // `constructor.name` is read to REFUSE and never to accept, so anything that is not a plain
    // function is rejected here before the bundle is consulted. A plain function gets no verdict
    // from this reading at all -- it only earns the right to have its bundle asked.
    const candidate = { impureCircuits: { increment: (): void => undefined }, initialState };

    const error = await resolveArtifactEra(candidate, LEDGER8_BUNDLE).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(EraMismatchError);
    expect((error as EraMismatchError).reason).toBe('unrecognised-contract-shape');
  });

  it('deliberately does NOT discriminate on the compact-js CompiledContract brand', async () => {
    // PIN, do not "improve" this away. `CompiledContract.make` installs the registered brand on a
    // PROTOTYPE (`Object.create(CompiledContractProto)`), and every combinator that makes a
    // container usable returns `{ ...self, ... }` -- an own-enumerable-only spread that drops the
    // prototype. So a brand test reports FALSE for every real, witness-bearing container, and a
    // check built on it would misclassify every current-era caller. This repo's own mock goes
    // through `withVacantWitnesses`, which makes it a free regression test for exactly that.
    const container = createMockCompiledContract();

    expect(COMPILED_CONTRACT_BRAND in container).toBe(false);
    // `pipe` is dropped by the same spread, which is the vendor half of the same defect.
    expect('pipe' in container).toBe(false);
    // And the container is still placed correctly, because the `tag` it assigns to ITSELF survives
    // the spread that drops the brand.
    await expect(resolveArtifactEra(container, LEDGER9_BUNDLE)).resolves.toBe('v9' satisfies LedgerEra);
  });
});

// Read off the production signature rather than restated here. A test-local alias would make the
// exhaustive map below a gate over itself, which is what left the kind axis unbound.
type OperationKind = Parameters<typeof assertEraCompatible>[2];

interface DispatchCell {
  readonly artifact: string;
  readonly pipeline: LedgerEra;
  readonly head: LedgerEra;
  readonly kind: OperationKind;
}

const cellKey = ({ pipeline, head, kind }: DispatchCell): string => `${pipeline}/${head}/${kind}`;

// Every cell the dispatch accepts, and the VERDICT `ERA_PAIRING` records for it.
//
// `verdict`, not a routing label. It was one, and nothing read it: the row named a pipeline
// (`'keep-state'`, `'v9'`) that `assertEraCompatible` does not decide and the test never asserted,
// so a row could claim any routing and stay green. One did -- a ledger 9 artifact on a ledger 10
// head was labelled `keep-state`, and ledger 9 has no keep-state pipeline. The verdict IS what this
// table decides, so it is what the case below checks.
//
// The artifact labels name the era and the version that identifies it. Ledger 9 declares
// compact-runtime `0.23`, not `0.18`; ledger 10 declares `0.23` too, so only its on-chain runtime
// line tells them apart.
const ACCEPTED_CELLS: readonly (DispatchCell & { readonly verdict: EraPairing })[] = [
  { artifact: 'ledger 9 (runtime 0.23)', pipeline: 'v9', head: 'v9', kind: 'call', verdict: 'run' },
  { artifact: 'ledger 9 (runtime 0.23)', pipeline: 'v9', head: 'v9', kind: 'deploy', verdict: 'run' },
  { artifact: 'ledger 8 (runtime 0.16)', pipeline: 'v8', head: 'v9', kind: 'call', verdict: 'call-only' },
  { artifact: 'ledger 8 (runtime 0.16)', pipeline: 'v8', head: 'v8', kind: 'call', verdict: 'run' },
  { artifact: 'ledger 8 (runtime 0.16)', pipeline: 'v8', head: 'v8', kind: 'deploy', verdict: 'run' },
  { artifact: 'ledger 9 (runtime 0.23)', pipeline: 'v9', head: 'v9', kind: 'maintenance', verdict: 'run' },
  { artifact: 'ledger 8 (runtime 0.16)', pipeline: 'v8', head: 'v8', kind: 'maintenance', verdict: 'run' },
  { artifact: 'ledger 8 (runtime 0.16)', pipeline: 'v8', head: 'v10', kind: 'call', verdict: 'call-only' },
  { artifact: 'ledger 9 (runtime 0.23)', pipeline: 'v9', head: 'v10', kind: 'call', verdict: 'call-only' },
  { artifact: 'ledger 10 (on-chain runtime 5.0)', pipeline: 'v10', head: 'v10', kind: 'call', verdict: 'run' },
  { artifact: 'ledger 10 (on-chain runtime 5.0)', pipeline: 'v10', head: 'v10', kind: 'deploy', verdict: 'run' },
  { artifact: 'ledger 10 (on-chain runtime 5.0)', pipeline: 'v10', head: 'v10', kind: 'maintenance', verdict: 'run' }
];

// Every cell it refuses, with the class and the registered code each refusal must carry.
const REFUSED_CELLS: readonly (DispatchCell & {
  readonly reason: EraMismatchReason;
})[] = [
  // Of the current-era rows on a `v8` head, only `deploy` is enforced in production. `call` and
  // `maintenance` are reachable from tests alone: the current-era single-call path reads no head.
  // See "Pairing the two" in packages/contracts/docs/era-dispatch.md.
  {
    artifact: 'ledger 9 (runtime 0.23)',
    pipeline: 'v9',
    head: 'v8',
    kind: 'call',
    reason: 'ledger9-artifact-on-ledger8-network'
  },
  {
    artifact: 'ledger 9 (runtime 0.23)',
    pipeline: 'v9',
    head: 'v8',
    kind: 'deploy',
    reason: 'ledger9-artifact-on-ledger8-network'
  },
  {
    artifact: 'ledger 8 (runtime 0.16)',
    pipeline: 'v8',
    head: 'v9',
    kind: 'deploy',
    reason: 'ledger8-deploy-on-ledger9-network'
  },
  {
    artifact: 'ledger 9 (runtime 0.23)',
    pipeline: 'v9',
    head: 'v8',
    kind: 'maintenance',
    reason: 'ledger9-artifact-on-ledger8-network'
  },
  {
    artifact: 'ledger 8 (runtime 0.16)',
    pipeline: 'v8',
    head: 'v9',
    kind: 'maintenance',
    reason: 'ledger8-maintenance-on-ledger9-network'
  },
  // The `v10`-head rows. `assertEraCompatible` rules them from the same `'call-only'` and
  // `'artifact-newer-than-head'` verdicts as the `v9`-head rows above, but names each refusal for
  // the PAIR that produced it: the verdict alone no longer identifies the pair once a third era
  // exists, and `reason` is what a caller branches on (ADR 0017).
  {
    artifact: 'ledger 8 (runtime 0.16)',
    pipeline: 'v8',
    head: 'v10',
    kind: 'deploy',
    reason: 'ledger8-deploy-on-ledger10-network'
  },
  {
    artifact: 'ledger 8 (runtime 0.16)',
    pipeline: 'v8',
    head: 'v10',
    kind: 'maintenance',
    reason: 'ledger8-maintenance-on-ledger10-network'
  },
  {
    artifact: 'ledger 9 (runtime 0.23)',
    pipeline: 'v9',
    head: 'v10',
    kind: 'deploy',
    reason: 'ledger9-deploy-on-ledger10-network'
  },
  {
    artifact: 'ledger 9 (runtime 0.23)',
    pipeline: 'v9',
    head: 'v10',
    kind: 'maintenance',
    reason: 'ledger9-maintenance-on-ledger10-network'
  },
  {
    artifact: 'ledger 10 (on-chain runtime 5.0)',
    pipeline: 'v10',
    head: 'v8',
    kind: 'call',
    reason: 'ledger10-artifact-on-ledger8-network'
  },
  {
    artifact: 'ledger 10 (on-chain runtime 5.0)',
    pipeline: 'v10',
    head: 'v8',
    kind: 'deploy',
    reason: 'ledger10-artifact-on-ledger8-network'
  },
  {
    artifact: 'ledger 10 (on-chain runtime 5.0)',
    pipeline: 'v10',
    head: 'v8',
    kind: 'maintenance',
    reason: 'ledger10-artifact-on-ledger8-network'
  },
  {
    artifact: 'ledger 10 (on-chain runtime 5.0)',
    pipeline: 'v10',
    head: 'v9',
    kind: 'call',
    reason: 'ledger10-artifact-on-ledger9-network'
  },
  {
    artifact: 'ledger 10 (on-chain runtime 5.0)',
    pipeline: 'v10',
    head: 'v9',
    kind: 'deploy',
    reason: 'ledger10-artifact-on-ledger9-network'
  },
  {
    artifact: 'ledger 10 (on-chain runtime 5.0)',
    pipeline: 'v10',
    head: 'v9',
    kind: 'maintenance',
    reason: 'ledger10-artifact-on-ledger9-network'
  }
];

// Exhaustive maps over the three axes, in the `Record<K, K>` form this repo uses where a test has
// to enumerate a closed set: a member added to any of the three types stops the literal below
// compiling, which is what makes the completeness gate further down a real one.
const ALL_PIPELINES: Record<LedgerEra, LedgerEra> = {
  v8: 'v8',
  v9: 'v9',
  v10: 'v10'
};

const ALL_HEADS: Record<LedgerEra, LedgerEra> = {
  v8: 'v8',
  v9: 'v9',
  v10: 'v10'
};

const ALL_KINDS: Record<OperationKind, OperationKind> = {
  call: 'call',
  deploy: 'deploy',
  maintenance: 'maintenance'
};

// The values the run-time guards exist for, asserted back in one named place so the negative tests
// below read as the calls they are rather than as a cast each.
//
// `unknown`, not `string`. Typed as `string` these helpers could not express the case that matters
// most -- a non-string key, which a member access coerces and a `switch` did not -- so every
// negative test would have been confined to the inputs that were already safe.
const asArtifactEra = (value: unknown): LedgerEra => value as LedgerEra;
const asHeadEra = (value: unknown): LedgerEra => value as LedgerEra;
const asOperationKind = (value: unknown): OperationKind => value as OperationKind;

describe('the era dispatch table: artifact era x network head era x operation kind', () => {
  it.each(ACCEPTED_CELLS)('accepts a $artifact $kind on a $head head, ruled $verdict', ({ pipeline, head, kind, verdict }) => {
    expect(() => assertEraCompatible(pipeline, head, kind)).not.toThrow();
    // The row's own claim, now load-bearing: a cell whose verdict changes under it fails here
    // rather than keeping a name that no longer describes the table.
    expect(ERA_PAIRING[pipeline][head]).toBe(verdict);
  });

  it.each(REFUSED_CELLS)('refuses a $artifact $kind on a $head head', ({ pipeline, head, kind, reason }) => {
    try {
      assertEraCompatible(pipeline, head, kind);
      expect.unreachable(`assertEraCompatible accepted ${pipeline}/${head}/${kind}`);
    } catch (error) {
      expect(error).toBeInstanceOf(EraMismatchError);
      expect((error as EraMismatchError).reason).toBe(reason);
      expect(hasErrorCode(error, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
      // Both eras on every refusal, not just the ones whose reason spells them out: a consumer that
      // only logs the message still learns which pair failed.
      expect((error as EraMismatchError).detail).toBe(
        `Artifact era: '${pipeline}'. Network head era: '${head}'.`
      );
    }
  });

  it('names a refused pair by that pair, so no two pairs share one reason', () => {
    // The gate the `v10` rows above would otherwise lack. Before ledger 10 the reason could be
    // derived from the verdict alone, and every `'call-only'` deploy reported itself as a ledger 8
    // deploy on a ledger 9 head. A duplicate here means a reason has gone back to naming a verdict.
    const pairsPerReason = new Map<EraMismatchReason, Set<string>>();
    for (const { pipeline, head, reason } of REFUSED_CELLS) {
      pairsPerReason.set(reason, (pairsPerReason.get(reason) ?? new Set()).add(`${pipeline}-on-${head}`));
    }

    const shared = [...pairsPerReason]
      .filter(([, pairs]) => pairs.size > 1)
      .map(([reason, pairs]) => `${reason} is reported for ${[...pairs].join(' and ')}`);

    expect(shared).toEqual([]);
  });

  it('covers every artifact-era x head-era x kind cell, so no cell is silently unruled', () => {
    // Strictness gate on the table itself. `assertEraCompatible` takes THREE arguments and rules
    // differently on `kind`, so the cross product has to include it -- omitting it left
    // `v9/v9/deploy`, the most common post-fork operation there is, untested while this gate
    // claimed completeness.
    //
    // The three enumerations are `Record<K, K>` maps, not `readonly K[]` arrays. An array only
    // asserts that each element IS a member and never that all members are listed, so a third
    // ledger version would have compiled and left this gate claiming completeness over a cross
    // product two thirds the real size. `breadcrumbs.test.ts` had the same weakness and records the
    // same reason.
    const covered = [...ACCEPTED_CELLS.map(cellKey), ...REFUSED_CELLS.map(cellKey)];
    const pipelines = Object.values(ALL_PIPELINES);
    const heads = Object.values(ALL_HEADS);
    const kinds = Object.values(ALL_KINDS);
    const wholeCrossProduct = pipelines.flatMap((pipeline) =>
      heads.flatMap((head) => kinds.map((kind) => cellKey({ artifact: '', pipeline, head, kind })))
    );

    expect(covered.sort()).toEqual(wholeCrossProduct.sort());
    // And no cell is claimed twice, which would let a duplicate stand in for a missing one.
    expect(new Set(covered).size).toBe(covered.length);
  });

  it('names the reason on a current-era artifact refused by a pre-fork head', () => {
    // Exercises the table, not a shipped path: a current-era single call reads no head, so on a
    // pre-fork head it fails late, at a provider or the node. If that path ever reads the head,
    // this cell becomes live. See "Pairing the two" in packages/contracts/docs/era-dispatch.md.
    try {
      assertEraCompatible('v9', 'v8', 'call');
      expect.unreachable('a current-era artifact was accepted on a pre-fork head');
    } catch (error) {
      expect(error).toBeInstanceOf(EraMismatchError);
      expect((error as EraMismatchError).reason).toBe('ledger9-artifact-on-ledger8-network');
    }
  });

  it('gives the ledger 8 deploy refusal actionable remediation', () => {
    try {
      assertEraCompatible('v8', 'v9', 'deploy');
      expect.unreachable('a ledger 8 deploy was accepted on a post-fork head');
    } catch (error) {
      expect(error).toBeInstanceOf(EraMismatchError);
      expect((error as EraMismatchError).reason).toBe('ledger8-deploy-on-ledger9-network');
      expect(hasErrorCode(error, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
      expect((error as EraMismatchError).message).toMatch(/runtime-deploy|0\.18 artifacts/);
    }
  });

  it('points a ledger 8 maintenance update on a post-fork head at the recompiled artifact', () => {
    try {
      assertEraCompatible('v8', 'v9', 'maintenance');
      expect.unreachable('a ledger 8 maintenance update was accepted on a post-fork head');
    } catch (error) {
      expect(error).toBeInstanceOf(EraMismatchError);
      expect((error as EraMismatchError).reason).toBe('ledger8-maintenance-on-ledger9-network');
      expect(hasErrorCode(error, CONTRACTS_ERROR_CODES.ERA_MISMATCH)).toBe(true);
      expect((error as EraMismatchError).message).toMatch(/Recompile the contract with the ledger 9/);
    }
  });

  it('keeps the three exhaustive maps self-consistent, so none of them drives the wrong values', () => {
    // The maps are compile-time gates whose VALUES are what the cross product above is built from.
    // A copy-paste slip -- a key mapped to a sibling's value -- would compile and would quietly
    // cover one member twice while never covering another.
    expect(Object.keys(ALL_PIPELINES)).toEqual(Object.values(ALL_PIPELINES));
    expect(Object.keys(ALL_HEADS)).toEqual(Object.values(ALL_HEADS));
    expect(Object.keys(ALL_KINDS)).toEqual(Object.values(ALL_KINDS));
  });

  // The refusal is asserted on `requestedVersion`, never on the class alone. Every path out of
  // this function that is not a ruling throws the same class, so a class-only assertion passes
  // whichever axis was refused and whatever value it blamed -- including a value read off
  // `Object.prototype`, which is exactly what these tests exist to rule out.
  //
  // These tests pin the VALUE blamed, and deliberately not the message.
  const refusedEra = (pipeline: LedgerEra, head: LedgerEra): string | undefined => {
    try {
      assertEraCompatible(pipeline, head, 'call');
      return expect.unreachable(`assertEraCompatible ruled on ${String(pipeline)}/${String(head)}`);
    } catch (error) {
      expect(error).toBeInstanceOf(UnknownLedgerEraError);
      return (error as UnknownLedgerEraError).requestedVersion;
    }
  };

  it('refuses an era this build does not know, on either axis, naming the one it could not place', () => {
    // The build-time gate on the pairing table cannot cover these: a head era arrives as an
    // integer resolved at run time, and an artifact era as whatever a JavaScript caller's artifact
    // turned out to be. Both reach this function before the table is extended for them.
    expect(refusedEra(asArtifactEra('v11'), 'v9')).toBe('v11');
    expect(refusedEra('v8', asHeadEra('v11'))).toBe('v11');
  });

  it('refuses a key that merely COERCES to an era, on either axis', () => {
    // A member access runs `ToPropertyKey` on its key, so `{ toString: () => 'v9' }` selects a
    // real row. The nested switches this table replaced compared with `===` and refused it. Without
    // the `typeof` guards these six inputs are RULED ON, and four of them are ruled `'run'`.
    const coercing: readonly unknown[] = [
      { toString: () => 'v9' },
      { [Symbol.toPrimitive]: () => 'v9' },
      new String('v9'),
      Object('v9')
    ];

    for (const coerces of coercing) {
      expect(refusedEra(asArtifactEra(coerces), 'v9')).toBe('object');
      expect(refusedEra('v9', asHeadEra(coerces))).toBe('object');
    }
  });

  it('refuses a ledger 8 operation on a post-fork head unless it is positively a call', () => {
    // The `'call-only'` cell is the one asymmetric ruling in the fork window, so it refuses
    // anything that is not a call rather than admitting anything that is not a deploy. Asserting
    // only the two declared literals would leave that direction untested -- and every value here
    // was ADMITTED before.
    const notCalls: readonly unknown[] = ['Deploy', 'DEPLOY', 'deploy ', '', undefined, null, 0, {}];

    for (const notCall of notCalls) {
      expect(() => assertEraCompatible('v8', 'v9', asOperationKind(notCall))).toThrow(EraMismatchError);
    }
    expect(() => assertEraCompatible('v8', 'v9', 'call')).not.toThrow();
  });

  it('holds the table frozen and off the object prototype, at both levels', () => {
    // The behavioural consequence of the null prototype is pinned by the test below; this pins the
    // construction itself, because dropping either `Object.freeze` changes no behaviour any other
    // test observes while leaving a process-wide singleton that a test double can rewrite.
    expect(Object.isFrozen(ERA_PAIRING)).toBe(true);
    expect(Object.getPrototypeOf(ERA_PAIRING)).toBeNull();

    for (const row of Object.values(ERA_PAIRING)) {
      expect(Object.isFrozen(row)).toBe(true);
      expect(Object.getPrototypeOf(row)).toBeNull();
    }
  });

  it('refuses a prototype-reachable key on either axis, blaming the key and not a prototype member', () => {
    // The difference between a table on a null prototype and one on a plain object literal. From a
    // literal, `ERA_PAIRING.constructor` comes back as a truthy non-cell, so the refusal moves to
    // the OTHER axis and blames a head era that was perfectly valid; on the head axis it blames
    // `Object.prototype.constructor` rendered as a string. Both axes are checked, because both
    // keys are supplied from outside this package.
    for (const inherited of ['constructor', 'toString', 'hasOwnProperty', 'valueOf', '__proto__']) {
      expect(refusedEra(asArtifactEra(inherited), 'v9')).toBe(inherited);
      expect(refusedEra('v8', asHeadEra(inherited))).toBe(inherited);
    }
  });

  it('refuses a ledger 8 deploy but NOT a ledger 8 call on the same head', () => {
    // The two differ only in `kind`; without this pairing, a refusal that rejected every
    // ledger 8 operation on a v9 head would satisfy the deploy assertion just as well.
    expect(() => assertEraCompatible('v8', 'v9', 'deploy')).toThrow(EraMismatchError);
    expect(() => assertEraCompatible('v8', 'v9', 'call')).not.toThrow();
  });
});

describe('resolveOperationEra: the head is read ONCE per operation and threaded as a value', () => {
  it('issues exactly one head read and reports the era, the raw integer and the era facade', async () => {
    const pdp = headSource(LEDGER9_HEAD);

    const resolved = await resolveOperationEra(pdp);

    // One read, not two: the naive shape asks `latestNetworkLedgerVersion` for the era and then asks the
    // provider again for the integer, which is a second network round trip and, at the fork
    // boundary, a second and possibly DIFFERENT answer inside one operation.
    expect(pdp.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
    expect(resolved.headProtocolVersion).toBe(LEDGER9_HEAD);
    expect(resolved.head).toBe<LedgerEra>('v9');
    expect(resolved.era.version).toBe<LedgerEra>('v9');
  });

  it('reports the era the head integer resolves to, not a latched one', async () => {
    // Two independent operations against a head that moved between them. Each resolves the era it
    // actually read: nothing here caches across calls (see docs/adr/0007).
    const pdp = headSource(LEDGER8_HEAD, LEDGER9_HEAD);

    const first = await resolveOperationEra(pdp);
    const second = await resolveOperationEra(pdp);

    expect(first.head).toBe<LedgerEra>('v8');
    expect(second.head).toBe<LedgerEra>('v9');
    expect(pdp.queryLatestProtocolVersion).toHaveBeenCalledTimes(2);
  });

  it('resolves a same-era minor node bump to the same era', async () => {
    const pdp = headSource(2_001_000);

    const resolved = await resolveOperationEra(pdp);

    expect(resolved.head).toBe<LedgerEra>('v9');
    expect(resolved.headProtocolVersion).toBe(2_001_000);
  });
});

describe('decodeLedger9ContractState: a corrupt body behind a valid tag', () => {
  it("reports the framework decoder's DeserializationError, not a decoder the caller never passed", () => {
    const corruptBody = readHexFixture('state-tampered-bytes.hex');

    let caught: unknown;
    try {
      decodeLedger9ContractState(rawState(corruptBody, 2_000_000), 'contract-address', 'createUnprovenCallTx', 'queryContractState');
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(DeserializationError);
    expect(hasErrorCode(caught, UTILS_ERROR_CODES.DESERIALIZATION_FAILED)).toBe(true);
    expect(errorCategory(caught)).toBe('INTEGRITY');
    expect(caught).toMatchObject({
      context: { caller: '@midnightntwrk/midnight-js-contracts:createUnprovenCallTx' }
    });
  });
});

describe("resolveContractStateEra: which era's decoder owns the bytes an operation fetched", () => {
  const ledger8Envelope = readHexFixture('state-v8.hex');
  const ledger9Envelope = readHexFixture('state-migrated-v9.hex');
  // A real v9 envelope whose BODY is corrupt (one payload byte XORed past the header). Any decode
  // of these bytes throws; this fixture is how the "tag check happens before any decode" claim is
  // made observable rather than asserted.
  const ledger9EnvelopeCorruptBody = readHexFixture('state-tampered-bytes.hex');

  // THE RULE: the envelope decides, the block bounds. A ledger 8 envelope is answered for under
  // EITHER head, because a read pinned to a pre-fork block, a record, or an indexer older than
  // 4.4.0-rc.6 can still serve ledger 8 bytes under a post-fork head. Only an envelope NEWER than
  // the block dating it is impossible, and only that is investigated.
  //
  // What this function does NOT decide is whether the caller's artifacts fit the contract. It names
  // a decoder; `assertSnapshotVerifierKey` judges the artifacts.
  it.each([
    ['a pre-fork head, which is a native ledger 8 call', 'v8' as LedgerEra, LEDGER8_HEAD],
    ['a post-fork head, which is keep-state', 'v9' as LedgerEra, LEDGER9_HEAD]
  ])('answers the ledger 8 era for a ledger 8 envelope under %s, without re-reading the head', async (_name, head, headInt) => {
    const pdp = headSource();

    await expect(resolveContractStateEra(head, rawState(ledger8Envelope, headInt), pdp)).resolves.toBe('v8');

    // No re-read at all: the head plays no part in accepting a ledger 8 envelope, so there is
    // nothing to disambiguate.
    expect(pdp.queryLatestProtocolVersion).not.toHaveBeenCalled();
  });

  it('answers the ledger 8 era whatever the head INTEGER is, since the head is not compared', async () => {
    const pdp = headSource();

    // A same-era minor node bump, and a different era entirely, reach the same answer.
    for (const headInt of [LEDGER8_HEAD, 1_000_001, LEDGER9_HEAD, 2_001_000]) {
      await expect(resolveContractStateEra('v9', rawState(ledger8Envelope, headInt), pdp)).resolves.toBe('v8');
    }

    expect(pdp.queryLatestProtocolVersion).not.toHaveBeenCalled();
  });

  it('reads the envelope tag BEFORE any decode, so a corrupt body never reaches a decoder', async () => {
    const pdp = headSource();

    // These bytes cannot be decoded by either era. The answer still names the era of the TAG, which
    // is only possible if the tag was read and the body was not: a decode would have raised a decode
    // failure instead of returning.
    await expect(resolveContractStateEra('v9', rawState(ledger9EnvelopeCorruptBody, LEDGER9_HEAD), pdp)).resolves.toBe(
      'v9'
    );
  });

  it('answers the CURRENT era for a migrated state under a post-fork head, rather than refusing it', async () => {
    // The fixture is a real ledger-8-to-9 migrated state: current-era envelope, ledger 8 verifier
    // keys. Refusing it here is what made a pre-fork contract callable exactly once after the fork.
    // Whether the caller's artifacts fit it is a question about the KEYS, and it is asked elsewhere.
    const pdp = headSource();

    await expect(resolveContractStateEra('v9', rawState(ledger9Envelope, LEDGER9_HEAD), pdp)).resolves.toBe('v9');

    // No re-read: the head is not in question here.
    expect(pdp.queryLatestProtocolVersion).not.toHaveBeenCalled();
  });

  it('reports a head/state mismatch when the envelope is NEWER than the block dating it', async () => {
    // The impossible direction, and the realistic fork-window one: the operation started from a
    // pre-fork head reading, the state it fetched is a current-era one, and a fresh read confirms
    // the network has crossed the fork. The head reading was the stale half.
    const pdp = headSource(LEDGER9_HEAD);

    try {
      await resolveContractStateEra('v8', rawState(ledger9Envelope, LEDGER8_HEAD), pdp);
      expect.unreachable('a stale pre-fork head was accepted against a current-era state');
    } catch (error) {
      expect(error).toBeInstanceOf(NetworkVersionStateMismatchError);
      expect((error as NetworkVersionStateMismatchError).networkVersion).toBe<LedgerEra>('v8');
      expect((error as NetworkVersionStateMismatchError).stateEra).toBe<LedgerEra>('v9');
      expect(hasErrorCode(error, CONTRACTS_ERROR_CODES.NETWORK_VERSION_STATE_MISMATCH)).toBe(true);
      expect((error as NetworkVersionStateMismatchError).message).toMatch(/re-read|re-run/i);
      // Direction-neutral on purpose: the check establishes that the two readings disagree, not
      // which of them moved.
      expect((error as NetworkVersionStateMismatchError).message).not.toMatch(/was behind|was ahead/i);
    }
    expect(pdp.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
  });

  it('reports indexer inconsistency, with retry-later text, when the FRESH head still disagrees', async () => {
    // The head is confirmed pre-fork while the state is current-era, so the two answers cannot both
    // describe one chain. The indexer's problem, not something re-running fixes.
    const pdp = headSource(LEDGER8_HEAD);

    try {
      await resolveContractStateEra('v8', rawState(ledger9Envelope, LEDGER8_HEAD), pdp);
      expect.unreachable('an inconsistent indexer response was accepted');
    } catch (error) {
      expect(error).toBeInstanceOf(IndexerInconsistencyError);
      expect(hasErrorCode(error, CONTRACTS_ERROR_CODES.INDEXER_INCONSISTENCY)).toBe(true);
      expect((error as IndexerInconsistencyError).message).toMatch(/retry/i);
      // Never the fork-in-progress wording: nothing here establishes that a fork is under way.
      expect((error as IndexerInconsistencyError).message).not.toMatch(/fork in progress|fork is in progress/i);
    }
    expect(pdp.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
  });

  it('does not lose the era disagreement when the fresh head read itself fails', async () => {
    // A bare transport error here would erase the most diagnostic fact available in the fork
    // window: that an era disagreement was being investigated when the read failed.
    const transportFailure = new Error('indexer unreachable');
    const pdp = rejectingHeadSource(transportFailure);

    try {
      await resolveContractStateEra('v8', rawState(ledger9Envelope, LEDGER8_HEAD), pdp);
      expect.unreachable('a failed fresh head read was treated as agreement');
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      // The transport failure is propagated, never swallowed.
      expect((error as Error).cause).toBe(transportFailure);
      expect((error as Error).message).toMatch(/read the network's ledger version again/i);
      // Both eras survive into the message, so the unresolved question is still legible.
      expect((error as Error).message).toContain("'v8'");
      expect((error as Error).message).toContain("'v9'");
    }
  });
});

describe('resolveContractStateEra reads only a SerializedContractState', () => {
  it('refuses a record whose contract state is not a SerializedContractState, the shape of a pre-5.0.0 provider', async () => {
    const queryLatestProtocolVersion = vi.fn();
    const preFiveRecord = { protocolVersion: 2_000_000, contractState: { version: 'v9', state: new Uint8Array() } };

    // @ts-expect-error the contract state is the shape a pre-5.0.0 provider served
    const rejection = await resolveContractStateEra('v9', preFiveRecord, { queryLatestProtocolVersion }).then(
      () => undefined,
      (error: unknown) => error
    );

    expect(rejection).toBeInstanceOf(UnknownLedgerEraError);
    expect(rejection).toMatchObject({ requestedVersion: undefined, context: 'queryContractState' });
    expect(queryLatestProtocolVersion).not.toHaveBeenCalled();
  });
});
