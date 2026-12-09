#!/usr/bin/env node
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

// Fails when a NEW comment block in non-test packages/*/src/**/*.ts is too long. Design decisions
// belong in docs/adr/ or docs/, not in comments; see AGENTS.md "Comments and design documents".

import { execFileSync } from 'node:child_process';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

export const INTERNAL_LIMIT = 15;
export const PUBLIC_LIMIT = 30;

const IN_SCOPE = /^packages\/[^/]+\/src\/.+\.ts$/;
const OUT_OF_SCOPE = /\/(test|tests|__tests__|gen)\/|\.(test|spec)\.ts$/;
const INTERNAL = /\/src\/(internal|lib)\//;
const COMMENT_LINE = /^\s*(\/\/|\/\*|\*)/;

const inScope = (file) => IN_SCOPE.test(file) && !OUT_OF_SCOPE.test(file);
const limitFor = (file) => (INTERNAL.test(file) ? INTERNAL_LIMIT : PUBLIC_LIMIT);

/** Reads a `git diff -U0` and returns every added comment block longer than its file's limit. */
export const findLongCommentBlocks = (diff) => {
  const found = [];
  let file;
  let nextLine = 0;
  let block;
  const close = () => {
    if (block !== undefined && block.length > limitFor(block.file)) {
      found.push({ ...block, limit: limitFor(block.file) });
    }
    block = undefined;
  };
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      close();
      file = line.startsWith('+++ b/') ? line.slice('+++ b/'.length) : undefined;
      continue;
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk !== null) {
      nextLine = Number(hunk[1]);
      continue;
    }
    if (!line.startsWith('+') || file === undefined || !inScope(file)) {
      continue;
    }
    const lineNumber = nextLine++;
    if (!COMMENT_LINE.test(line.slice(1))) {
      close();
      continue;
    }
    if (block !== undefined && block.line + block.length === lineNumber) {
      block.length++;
    } else {
      close();
      block = { file, line: lineNumber, length: 1 };
    }
  }
  close();
  return found;
};

const main = () => {
  const base = process.argv[2] ?? process.env.COMMENT_CHECK_BASE ?? 'origin/main';
  const diff = execFileSync('git', ['diff', '-U0', '--no-color', '--diff-filter=AMR', `${base}...HEAD`, '--', 'packages'], {
    encoding: 'utf8',
    maxBuffer: 1 << 28
  });
  const found = findLongCommentBlocks(diff);
  if (found.length === 0) {
    return;
  }
  for (const { file, line, length, limit } of found) {
    console.error(`${file}:${line}: new comment block of ${length} lines (limit ${limit})`);
  }
  console.error(
    `\n${found.length} comment block(s) over the limit (${INTERNAL_LIMIT} lines under src/internal and src/lib, ` +
      `${PUBLIC_LIMIT} elsewhere). Move design decisions to docs/adr/ or docs/ and link them; see AGENTS.md.`
  );
  process.exit(1);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main();
}
