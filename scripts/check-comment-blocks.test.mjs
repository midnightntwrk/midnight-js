// This file is part of midnight-js.
// Copyright (C) 2025-2026 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// You may not use this file except in compliance with the License.
// You may obtain a copy of the License at
// http://www.apache.org/licenses/LICENSE-2.0
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { findLongCommentBlocks } from './check-comment-blocks.mjs';

const diffAdding = (file, lines, start = 10) =>
  [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    `@@ -${start},0 +${start},${lines.length} @@`,
    ...lines.map((line) => `+${line}`)
  ].join('\n');

const jsdoc = (bodyLines) => ['/**', ...Array.from({ length: bodyLines }, (_, i) => ` * line ${i}`), ' */'];
const slashes = (count) => Array.from({ length: count }, (_, i) => `  // line ${i}`);

test('refuses a new internal block over 15 lines and names where it starts', () => {
  const diff = diffAdding('packages/contracts/src/internal/era.ts', slashes(16), 40);

  const found = findLongCommentBlocks(diff);

  assert.deepEqual(found, [{ file: 'packages/contracts/src/internal/era.ts', line: 40, length: 16, limit: 15 }]);
});

test('accepts a new internal block of exactly 15 lines', () => {
  const diff = diffAdding('packages/protocol/src/lib/era/era.ts', slashes(15));

  assert.deepEqual(findLongCommentBlocks(diff), []);
});

test('refuses a new public JSDoc block over 30 lines and accepts one of 30', () => {
  const tooLong = diffAdding('packages/contracts/src/submit-tx.ts', jsdoc(29));
  const atLimit = diffAdding('packages/contracts/src/submit-tx.ts', jsdoc(28));

  assert.deepEqual(findLongCommentBlocks(tooLong), [
    { file: 'packages/contracts/src/submit-tx.ts', line: 10, length: 31, limit: 30 }
  ]);
  assert.deepEqual(findLongCommentBlocks(atLimit), []);
});

test('a code line between two comment runs splits them into separate blocks', () => {
  const diff = diffAdding('packages/contracts/src/internal/era.ts', [...slashes(10), 'const x = 1;', ...slashes(10)]);

  assert.deepEqual(findLongCommentBlocks(diff), []);
});

test('ignores test files, generated code and files outside packages/*/src', () => {
  const lines = slashes(40);
  const diff = [
    diffAdding('packages/contracts/src/test/era.test.ts', lines),
    diffAdding('packages/contracts/src/era.spec.ts', lines),
    diffAdding('packages/indexer-public-data-provider/src/gen/schema-types.ts', lines),
    diffAdding('testkit-js/testkit-js/src/index.ts', lines),
    diffAdding('packages/contracts/docs/era-dispatch.md', lines)
  ].join('\n');

  assert.deepEqual(findLongCommentBlocks(diff), []);
});

test('counts only added lines, so extending an existing block by a few lines passes', () => {
  const diff = [
    'diff --git a/packages/contracts/src/internal/era.ts b/packages/contracts/src/internal/era.ts',
    '--- a/packages/contracts/src/internal/era.ts',
    '+++ b/packages/contracts/src/internal/era.ts',
    '@@ -20,0 +21,3 @@',
    ...slashes(3).map((line) => `+${line}`)
  ].join('\n');

  assert.deepEqual(findLongCommentBlocks(diff), []);
});

test('two hunks whose added lines are not adjacent are counted apart', () => {
  const file = 'packages/contracts/src/internal/era.ts';
  const diff = [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    '@@ -10,0 +11,10 @@',
    ...slashes(10).map((line) => `+${line}`),
    '@@ -30,0 +41,10 @@',
    ...slashes(10).map((line) => `+${line}`)
  ].join('\n');

  assert.deepEqual(findLongCommentBlocks(diff), []);
});
