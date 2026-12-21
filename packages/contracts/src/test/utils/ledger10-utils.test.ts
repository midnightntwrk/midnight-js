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

import * as PlatformContractAddress from '@midnightntwrk/midnight-js-protocol/platform-js/effect/ContractAddress';
import {
  type AlignedValue,
  ContractCall,
  type PartitionedTranscript,
  sampleCoinPublicKey,
  sampleContractAddress,
  sampleEncryptionPublicKey,
  Transaction,
  ZswapChainState
} from '@midnightntwrk/midnight-js-protocol/v10';
import {
  ContractOperation,
  ContractState as CompactContractState,
  QueryContext
} from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import type { MidnightConfig } from '@midnightntwrk/midnight-js-types';
import { Option } from 'effect';
import { describe, expect, it } from 'vitest';

import { BlankVerifierKeySlotError } from '../../errors';
import {
  createUnprovenLedgerCallTx,
  fromLedgerContractState,
  toLedgerContractState,
  toLedgerQueryContext
} from '../../internal/utils/ledger10-utils';

/**
 * The ledger 10 transaction-assembly utilities — the twin of `./ledger-utils.test.ts`, which covers
 * the ledger 9 ones.
 *
 * This module had no test importing it at all, so its conversions and its two refusals rested on
 * the ledger 9 suite covering different code.
 */
const CONFIG: MidnightConfig = { networkId: 'undeployed', ttlSeconds: 3_600 };
// A REAL compiled verifier key: the composer hashes it into the call's key location, so a
// hand-built blob is refused by the ledger before the assembly under test is reached.
const DUMMY_VERIFIER_KEY = new Uint8Array(
  readFileSync(new URL('../resources/compiled/shielded-map/keys/deposit.verifier', import.meta.url))
);

const alignedValue: AlignedValue = {
  value: [new Uint8Array()],
  alignment: [{ tag: 'atom', value: { tag: 'field' } }]
};

const emptyTranscript: PartitionedTranscript = [undefined, undefined];

const makePartitionInputs = (contractState: CompactContractState) => ({
  state: contractState.data.state,
  block: new QueryContext(contractState.data, sampleContractAddress()).block,
  effects: new QueryContext(contractState.data, sampleContractAddress()).effects,
  comIndices: new Map<string, bigint>()
});

const callWith = (
  contractState: CompactContractState,
  circuitId: string,
  contractAddress: string,
  innerProofs: readonly Uint8Array[]
) => [
  {
    contractAddress: PlatformContractAddress.ContractAddress(contractAddress),
    circuitId,
    public: {
      contractState: contractState.data.state,
      publicTranscript: [],
      partitionedTranscript: emptyTranscript,
      partitionInputs: makePartitionInputs(contractState)
    },
    private: {
      innerProofs,
      input: alignedValue,
      output: alignedValue,
      privateTranscriptOutputs: [],
      // No `currentIndex`: ledger 10's local state records no tree position.
      zswapLocalState: { outputs: [], inputs: [], coinPublicKey: sampleCoinPublicKey() }
    },
    communicationCommitment: Option.none()
  }
];

const buildCallTx = (
  contractState: CompactContractState,
  circuitId: string,
  contractAddress: string,
  innerProofs: readonly Uint8Array[] = []
) =>
  createUnprovenLedgerCallTx(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the call shape is compact-js's, built by hand here
    callWith(contractState, circuitId, contractAddress, innerProofs) as any,
    () => contractState,
    () => new ZswapChainState(),
    sampleEncryptionPublicKey(),
    CONFIG
  );

// The inner proofs the built call will be proven with. The ledger exposes them only through the
// proof preimage's debug text, as one `Direct([bytes])` entry per proof.
const innerProofsOf = (tx: ReturnType<typeof buildCallTx>): number[][] => {
  const [intent] = [...(tx.intents?.values() ?? [])];
  const [call] = intent?.actions ?? [];
  if (!(call instanceof ContractCall)) {
    throw new Error('expected the transaction to hold one contract call');
  }
  const preimage = call.proof.toString().replace(/\s/g, '');
  const section = /inner_proofs:\[(.*?)\],binding_input:/.exec(preimage);
  if (section === null) {
    throw new Error('the proof preimage lists no inner_proofs field');
  }
  return [...section[1].matchAll(/Direct\(\[([\d,]*)\],\)/g)].map(([, bytes]) =>
    bytes.split(',').filter(Boolean).map(Number)
  );
};

describe('ledger10-utils', () => {
  const contractAddress = sampleContractAddress();

  it('toLedgerContractState and fromLedgerContractState are inverses', () => {
    const roundTrip = fromLedgerContractState(toLedgerContractState(new CompactContractState()));

    expect(roundTrip.constructor.name).toBe('ContractState');
    expect(roundTrip).toHaveProperty('maintenanceAuthority');
  });

  it('toLedgerQueryContext keeps the address the context was built for', () => {
    const contractState = new CompactContractState();
    const queryContext = new QueryContext(contractState.data, contractAddress);

    expect(toLedgerQueryContext(queryContext).address).toEqual(queryContext.address);
  });

  it('assembles an unproven ledger 10 transaction from a registered call', () => {
    const contractState = new CompactContractState();
    const operation = new ContractOperation();
    operation.verifierKey = DUMMY_VERIFIER_KEY;
    contractState.setOperation('increment', operation);

    expect(buildCallTx(contractState, 'increment', contractAddress)).toBeInstanceOf(Transaction);
  });

  it('assembles the call with no inner proofs when the circuit verifies none', () => {
    // Arrange
    const contractState = new CompactContractState();
    const operation = new ContractOperation();
    operation.verifierKey = DUMMY_VERIFIER_KEY;
    contractState.setOperation('increment', operation);

    // Act
    const tx = buildCallTx(contractState, 'increment', contractAddress, []);

    // Assert
    expect(innerProofsOf(tx)).toEqual([]);
  });

  it('passes every inner proof to the call, in order, keeping an empty entry', () => {
    // Arrange
    const contractState = new CompactContractState();
    const operation = new ContractOperation();
    operation.verifierKey = DUMMY_VERIFIER_KEY;
    contractState.setOperation('increment', operation);
    // The empty entry stands for an `inner_proof` instruction whose guard was false.
    const innerProofs = [new Uint8Array(4).fill(0xab), new Uint8Array(), new Uint8Array(4).fill(0xcd)];

    // Act
    const tx = buildCallTx(contractState, 'increment', contractAddress, innerProofs);

    // Assert
    expect(innerProofsOf(tx)).toEqual([[0xab, 0xab, 0xab, 0xab], [], [0xcd, 0xcd, 0xcd, 0xcd]]);
  });

  // The two refusals that keep a call from being assembled against a state that cannot serve it.
  // Both are reached before any proving, which is the point: a key location hashed from a missing
  // or blank key resolves an artifact that does not exist.
  it('refuses a circuit the state registers no operation for', () => {
    expect(() => buildCallTx(new CompactContractState(), 'unregistered', contractAddress)).toThrow(
      /unregistered/
    );
  });

  it('refuses a registered operation carrying no verifier key, as a blank slot', () => {
    const contractState = new CompactContractState();
    contractState.setOperation('increment', new ContractOperation());

    expect(() => buildCallTx(contractState, 'increment', contractAddress)).toThrow(BlankVerifierKeySlotError);
  });
});
