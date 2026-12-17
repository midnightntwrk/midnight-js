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

// Mints state-reexpressed-v10.hex -- a ledger 10 contract state carrying the
// REAL verifier keys of the ledger 8 golden.
//
// WHAT THIS IS NOT. It is not a ledger-9->10 migration, and there is no
// ledger 10 counterpart to state-migrated-v9.hex in this tree. That fixture is
// a real migration ported from the prototype's Rust simulator; nothing in this
// repository can produce its ledger 10 equivalent -- `@midnightntwrk/ledger-v10`
// exposes no state-migration entry point, and no contract here is compiled
// against the ledger 10 on-chain runtime (every compiled artifact declares
// `onchain-runtime-version 4.0`, which is ledger 9). So this fixture is
// `synthetic`, like state-migrated-v9-merkle.hex, and is labelled that way in
// fixtures.json. Re-mint it into a real migration if a simulator ever produces
// one; do not relabel these bytes.
//
// WHAT IT IS. The operation registry of state-v8-v6-envelope.hex -- the real
// pre-fork golden -- re-expressed as a ledger 10 contract state. That is
// exactly the artifact this framework builds when a pre-fork contract is called
// on a ledger 10 head: `Ledger8ExecutionEngine.reexpressOperationsForLedger10`,
// consumed by `contracts/src/internal/ledger8-pipeline.ts`. The chain's own
// ledger 8 envelope cannot be deserialized by the ledger 10 composer at all, so
// what crosses the fork is the REGISTRY rather than the state -- see
// packages/protocol/docs/cross-era-operation-registry.md.
//
// Both verifier keys travel byte-for-byte from the golden. That is the property
// worth having committed: ledger 10 holds a `verifier-key[v6]` blob minted
// before either fork, unchanged, which is what makes a pre-fork contract still
// callable two forks on.

import { ContractState as Ledger8ContractState } from '@midnightntwrk/ledger-v8';
import { ContractOperation, ContractState } from '@midnightntwrk/ledger-v10';

import { asciiPrefix, readHexFixture, writeHexFixture } from './lib.mjs';

const SOURCE_FIXTURE = 'state-v8-v6-envelope.hex';
const TARGET_FIXTURE = 'state-reexpressed-v10.hex';

export const run = () => {
  const golden = Ledger8ContractState.deserialize(readHexFixture(SOURCE_FIXTURE));
  const sourceEntryPoints = [...golden.operations()];
  if (sourceEntryPoints.length === 0) {
    throw new Error(`${SOURCE_FIXTURE} declares no operations; there is no registry to re-express`);
  }

  const state = new ContractState();
  for (const entryPoint of sourceEntryPoints) {
    const source = golden.operation(entryPoint);
    if (source?.verifierKey === undefined) {
      throw new Error(`${SOURCE_FIXTURE} declares '${String(entryPoint)}' with no verifier key`);
    }
    // The ledger 10 setter validates the blob's own `verifier-key[...]` tag, so a key this era
    // could not hold would be refused here rather than written into the fixture.
    const operation = new ContractOperation();
    operation.verifierKey = source.verifierKey;
    state.setOperation(entryPoint, operation);
  }
  const bytes = state.serialize();

  // Verify what this fixture claims, before writing it: a clean ledger 10 round-trip, the same
  // entry points, and every key byte-identical to the golden's.
  const roundTrip = ContractState.deserialize(bytes);
  const reexpressed = [...roundTrip.operations()].map(String).sort();
  const expected = sourceEntryPoints.map(String).sort();
  if (reexpressed.join() !== expected.join()) {
    throw new Error(`round-trip changed the entry points: ${reexpressed.join()} != ${expected.join()}`);
  }
  for (const entryPoint of sourceEntryPoints) {
    const held = roundTrip.operation(entryPoint)?.verifierKey;
    if (held === undefined || !Buffer.from(held).equals(Buffer.from(golden.operation(entryPoint).verifierKey))) {
      throw new Error(`round-trip corrupted the verifier key of '${String(entryPoint)}'`);
    }
  }

  console.log(
    `[reexpressed-v10] tag=${asciiPrefix(bytes, 28)} bytes=${bytes.length} ` +
      `operations=${expected.join(',')} from=${SOURCE_FIXTURE}`
  );

  writeHexFixture(TARGET_FIXTURE, bytes);
};

if (import.meta.url === `file://${process.argv[1]}`) {
  run();
}
