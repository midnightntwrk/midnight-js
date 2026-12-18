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
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Stands in for the dApp's own `@midnightntwrk/ledger-v9`, which the guide imports.
import { Transaction, type UnprovenTransaction } from '@midnightntwrk/midnight-js-protocol/v9';
import { describe, expect, test } from 'vitest';

import { contracts, type ledger9Protocol, PROTOCOL_ERROR_CODES, types, utils } from '../index';

// The positive compile assertions for the migration guide's recipes. Each recipe
// below is real code reaching the framework only through this barrel, so
// `yarn typecheck:tests` is what proves the guide's instructions compile for a
// reader who follows them.
//
// The recipes are not executed: each is a declaration or a function nobody calls.
// The v8 transaction class is a WASM class from `protocol/v8`, which this package
// may reference in a type position but not import at runtime.

// #region guide:narrowing-recipe
declare const describeNative: (tx: types.LedgerTransaction<'Finalized', 'v10'>) => string;
declare const describeLedger9: (tx: types.LedgerTransaction<'Finalized', 'v9'>) => string;
declare const describeRetained: (tx: types.LedgerTransaction<'Finalized', 'v8'>) => string;

const summarize = (record: types.FinalizedTxRead): string => {
  switch (record.era) {
    case 'v10':
      return `native ${record.txId}: ${describeNative(record.tx)}`;
    case 'v9':
      return `ledger 9 ${record.txId}: ${describeLedger9(record.tx)}`;
    case 'v8':
      return `retained ${record.txId}: ${describeRetained(record.tx)}`;
    default:
      return utils.assertNever(record, 'summarize');
  }
};
// #endregion guide:narrowing-recipe

// #region guide:read-record-tx
declare const publicDataProvider: types.PublicDataProvider;

const readIdentifiers = async (txId: string): Promise<string[]> => {
  const record = await publicDataProvider.watchForTxData(txId);
  if (record.era !== 'v9') {
    throw new Error(`Expected a ledger 9 record, got ${record.era}`);
  }
  return record.tx.deserialize({ v9: Transaction }).identifiers();
};
// #endregion guide:read-record-tx

// #region guide:submit-tx
declare const providers: types.MidnightProviders;
declare const ledgerUnprovenTx: types.LedgerTransactionTypes['v9']['Unproven'];

const submitBuiltTransaction = async (): Promise<types.FinalizedTxRead> => {
  const unprovenTx = types.LedgerTransaction.seal('v9', 'Unproven', ledgerUnprovenTx);
  return contracts.submitTx(providers, { unprovenTx });
};
// #endregion guide:submit-tx

// #region guide:private-unproven-tx
declare const callTx: contracts.UnsubmittedCallTxData<
  contracts.Ledger9Contract,
  ledger9Protocol.Contract.ProvableCircuitId<contracts.Ledger9Contract>
>;
declare const proofProvider: types.ProofProvider;
declare const inspect: (tx: UnprovenTransaction) => void;

const proveCall = async (): Promise<types.UnboundTx> => {
  const { unprovenTx } = callTx.private;
  if (unprovenTx.era === 'v9') {
    inspect(unprovenTx.deserialize({ v9: Transaction }));
  }
  return proofProvider.proveTx(unprovenTx);
};
// #endregion guide:private-unproven-tx

// #region guide:per-era-handlers
declare const proveOnLedger8: (unproven: Uint8Array) => Promise<Uint8Array>;
declare const proveOnLedger9: (unproven: Uint8Array) => Promise<Uint8Array>;
declare const proveOnLedger10: (unproven: Uint8Array) => Promise<Uint8Array>;

const buildProofProvider = (): types.ProofProvider =>
  types.createProofProviderFromHandlers({
    v8: (tx) => proveOnLedger8(tx.serialize()),
    v9: (tx) => proveOnLedger9(tx.serialize()),
    v10: (tx) => proveOnLedger10(tx.serialize())
  });
// #endregion guide:per-era-handlers

const PACKAGE_ROOT = path.resolve(fileURLToPath(import.meta.url), '..', '..', '..');
const REPOSITORY_ROOT = path.resolve(PACKAGE_ROOT, '..', '..');
// The guide of the release being PREPARED, never a released one. This test
// compiles its recipes against the current source, so pointing it at a shipped
// guide forces that guide to be edited whenever the source moves -- which
// silently breaks its snippets for the users on that version. v5.0.0 and v6.0.0
// are both published; their guides are frozen as released and are not checked
// here.
const GUIDE_PATH = path.join(REPOSITORY_ROOT, 'docs', 'releases', 'v7.0.0', 'migration-guide.md');

/** The scope this package currently ships under. v5.0.0 shipped under `@midnight-ntwrk`. */
const GUIDE_PACKAGE_NAME = '@midnightntwrk/midnight-js';

/**
 * Lifts a `#region <name>` .. `#endregion <name>` block out of this file's own
 * source, so the comparison below is against code the compiler has accepted
 * rather than against a second copy of it.
 */
const regionSource = (name: string): string => {
  const source = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  const opening = `// #region ${name}\n`;
  const start = source.indexOf(opening);
  const end = source.indexOf(`// #endregion ${name}`);
  if (start < 0 || end < 0) {
    throw new Error(`Region '${name}' is not present in this file`);
  }
  return source.slice(start + opening.length, end).trimEnd();
};

/** Every fenced ```ts block in the guide, in order. */
const guideTypeScriptBlocks = (): string[] => {
  const guide = readFileSync(GUIDE_PATH, 'utf8');
  return [...guide.matchAll(/```ts\n([\s\S]*?)```/g)].map((match) => match[1].trimEnd());
};

const RECIPES = [
  { region: 'guide:narrowing-recipe', marker: 'const summarize', imports: 'types, utils' },
  {
    region: 'guide:read-record-tx',
    marker: 'const readIdentifiers',
    imports: 'types',
    ledgerImport: "import { Transaction } from '@midnightntwrk/ledger-v9';"
  },
  { region: 'guide:submit-tx', marker: 'const submitBuiltTransaction', imports: 'contracts, types' },
  {
    region: 'guide:private-unproven-tx',
    marker: 'const proveCall',
    imports: 'contracts, type ledger9Protocol, types',
    ledgerImport: "import { Transaction, type UnprovenTransaction } from '@midnightntwrk/ledger-v9';"
  },
  { region: 'guide:per-era-handlers', marker: 'const buildProofProvider', imports: 'types' }
] as const;

describe('migration guide recipes', () => {
  test.each(RECIPES)('the guide prints $region byte-identical to the code that compiles', (recipe) => {
    // Arrange: a package cannot import itself by name, so the fence is asserted to be
    // exactly that import, the dApp's own ledger import if any, a blank line, then the
    // region this file compiles.
    const { region, marker, imports } = recipe;
    const compiled = regionSource(region);
    const ledgerImport = 'ledgerImport' in recipe ? `\n${recipe.ledgerImport}` : '';
    const importLine = `import { ${imports} } from '${GUIDE_PACKAGE_NAME}';${ledgerImport}`;

    // Act.
    const printed = guideTypeScriptBlocks().filter((block) => block.includes(marker));

    // Assert.
    expect(printed).toEqual([`${importLine}\n\n${compiled}`]);
  });

  test('the compiled regions are the whole recipes, not emptied placeholders', () => {
    // Arrange / Act: guards the equality above passing on '' if both were emptied.
    const narrowing = regionSource('guide:narrowing-recipe');
    const recipes = [summarize, readIdentifiers, submitBuiltTransaction, proveCall, buildProofProvider];

    // Assert: both variants present, each passing on its own era's `tx`, closed by the
    // helper the chapter is about; and every other recipe reads or makes a handle.
    expect(narrowing).toContain('describeNative(record.tx)');
    expect(narrowing).toContain('describeRetained(record.tx)');
    expect(narrowing).toContain("utils.assertNever(record, 'summarize')");
    expect(regionSource('guide:read-record-tx')).toContain('record.tx.deserialize({ v9: Transaction })');
    expect(regionSource('guide:submit-tx')).toContain("types.LedgerTransaction.seal('v9', 'Unproven', ledgerUnprovenTx)");
    expect(regionSource('guide:private-unproven-tx')).toContain('callTx.private');
    expect(regionSource('guide:per-era-handlers')).toContain('v8: (tx) => proveOnLedger8(tx.serialize())');
    expect(recipes.map((recipe) => typeof recipe)).toEqual(recipes.map(() => 'function'));
  });

  test('the helper the recipe calls is reachable through the barrel at runtime', () => {
    // Arrange / Act: the recipe is never executed and the byte-identity assertion
    // compares strings, so neither notices the barrel losing `assertNever`.
    const act = () => utils.assertNever('v10' as never, 'summarize');

    // Assert.
    expect(act).toThrow('summarize');
  });

  test('the guide discriminates on an error code that exists and does not over-match', () => {
    // Arrange: asserted by value, since `hasErrorCode(e, undefined)` degrades to
    // "carries any registered code".
    const code = PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_READ;
    const coded = Object.assign(new Error('a record this build cannot date'), { code });
    const foreign = Object.assign(new Error('connection refused'), { code: 'ECONNREFUSED' });

    // Act / Assert.
    expect(code).toBe('MIDNIGHT_JS_P_UNKNOWN_PROTOCOL_VERSION_READ');
    expect(utils.hasErrorCode(coded, code)).toBe(true);
    expect(utils.hasErrorCode(coded, PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_CONSTRUCT)).toBe(false);
    expect(utils.hasErrorCode(coded)).toBe(true);
    expect(utils.hasErrorCode(foreign)).toBe(false);
  });

  test('every in-document link in the guide resolves to a heading it contains', () => {
    // Arrange.
    const guide = readFileSync(GUIDE_PATH, 'utf8');
    const slug = (heading: string): string =>
      heading
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s/g, '-');
    const headings = new Set([...guide.matchAll(/^#{2,6} (.+)$/gm)].map((match) => slug(match[1])));

    // Act.
    const anchors = [...guide.matchAll(/\]\(#([^)]+)\)/g)].map((match) => match[1]);

    // Assert.
    expect(anchors.length).toBeGreaterThan(0);
    expect(anchors.filter((anchor) => !headings.has(anchor))).toEqual([]);
  });

  test('the guide names only error codes the registry actually carries', () => {
    // Arrange.
    const guide = readFileSync(GUIDE_PATH, 'utf8');
    const registry = new Set<string>(utils.MIDNIGHT_JS_ERROR_CODES);

    // Act.
    const named = [...new Set([...guide.matchAll(/\bMIDNIGHT_JS_[A-Z0-9_]+\b/g)].map((match) => match[0]))];

    // Assert.
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((code) => !registry.has(code))).toEqual([]);
  });
});
