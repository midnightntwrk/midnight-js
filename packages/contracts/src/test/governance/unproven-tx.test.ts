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

import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import {
  MaintenanceUpdate,
  ReplaceAuthority,
  sampleCoinPublicKey,
  sampleContractAddress,
  sampleSigningKey,
  signatureVerifyingKey,
  Transaction,
  type UnprovenTransaction
} from '@midnightntwrk/midnight-js-protocol/v9';
import { ContractOperation, ContractState as CompactContractState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { LedgerTransaction, type UnprovenTx } from '@midnightntwrk/midnight-js-types';
import { assertDefined } from '@midnightntwrk/midnight-js-utils';
import { describe, expect, it, vi } from 'vitest';

import {
  createUnprovenRemoveVerifierKeyTx,
  createUnprovenReplaceAuthorityTx,
  unprovenTxFromContractUpdates
} from '../../governance/unproven-tx';
import { createMockCompiledContract, createMockZKConfigProvider, MOCK_CONFIG, networkIdOf } from '../test-mocks';

const ledgerTxOf = (handle: UnprovenTx): UnprovenTransaction => handle.deserialize({ v9: Transaction });

const ttlOfTx = (handle: UnprovenTx): Date => {
  const [intent, ...others] = ledgerTxOf(handle).intents?.values() ?? [];
  assertDefined(intent, 'Expected the transaction to carry an intent');
  expect(others).toEqual([]);
  return intent.ttl;
};

const newCommitteeOf = (handle: UnprovenTx) =>
  [...(ledgerTxOf(handle).intents?.values() ?? [])]
    .flatMap((intent) => intent.actions)
    .filter((action) => action instanceof MaintenanceUpdate)
    .flatMap((update) => update.updates)
    .filter((update) => update instanceof ReplaceAuthority)
    .flatMap((update) => update.authority.committee);

const toWholeSecond = (ms: number): number => Math.floor(ms / 1000) * 1000;

describe('governance/unproven-tx', () => {
  const mockZKProvider = createMockZKConfigProvider();
  const mockCompiledContract = createMockCompiledContract();
  const dummySigningKey = sampleSigningKey();
  const dummySigningKey2 = sampleSigningKey();
  const dummyContractState = new CompactContractState();
  const dummyContractAddress = sampleContractAddress();
  const dummyCPK = sampleCoinPublicKey();

  it('unprovenTxFromContractUpdates returns an unproven v9 handle', async () => {
    const tx = await unprovenTxFromContractUpdates(
      () => Promise.resolve(new MaintenanceUpdate(dummyContractAddress, [], 1n)),
      MOCK_CONFIG
    );
    expect(LedgerTransaction.isLedgerTransaction(tx)).toBe(true);
    expect({ era: tx.era, stage: tx.stage }).toEqual({ era: 'v9', stage: 'Unproven' });
  });

  it('builds a maintenance update for the configured network with the configured TTL', async () => {
    const before = Date.now();
    const tx = await unprovenTxFromContractUpdates(
      () => Promise.resolve(new MaintenanceUpdate(dummyContractAddress, [], 1n)),
      { networkId: 'preview', ttlSeconds: 300 }
    );
    const after = Date.now();

    expect(networkIdOf(ledgerTxOf(tx))).toBe('preview');
    expect(ttlOfTx(tx).getTime()).toBeGreaterThanOrEqual(toWholeSecond(before + 300_000));
    expect(ttlOfTx(tx).getTime()).toBeLessThanOrEqual(after + 300_000);
  });

  it('refuses an invalid TTL before signing the update', async () => {
    const updateAndSign = vi.fn(() => Promise.resolve(new MaintenanceUpdate(dummyContractAddress, [], 1n)));

    await expect(unprovenTxFromContractUpdates(updateAndSign, { networkId: 'preview', ttlSeconds: -5 })).rejects.toThrow(InvalidArgumentError);
    expect(updateAndSign).not.toHaveBeenCalled();
  });

  it('createUnprovenReplaceAuthorityTx returns an unproven v9 handle', async () => {
    const tx = await createUnprovenReplaceAuthorityTx(
      mockZKProvider,
      mockCompiledContract,
      dummyContractAddress,
      dummySigningKey,
      dummyContractState,
      dummySigningKey2,
      dummyCPK,
      MOCK_CONFIG
    );
    expect(LedgerTransaction.isLedgerTransaction(tx)).toBe(true);
    expect({ era: tx.era, stage: tx.stage }).toEqual({ era: 'v9', stage: 'Unproven' });
  });

  it('createUnprovenReplaceAuthorityTx hands the contract to the supplied key and no other', async () => {
    const tx = await createUnprovenReplaceAuthorityTx(
      mockZKProvider,
      mockCompiledContract,
      dummyContractAddress,
      dummySigningKey,
      dummyContractState,
      dummySigningKey2,
      dummyCPK,
      MOCK_CONFIG
    );

    expect(newCommitteeOf(tx)).toEqual([signatureVerifyingKey(dummySigningKey)]);
  });

  it.each([
    ['a 0x prefix', (value: string) => `0x${value}`],
    ['a missing byte', (value: string) => value.slice(2)],
    ['a character that is not hex', (value: string) => `zz${value.slice(2)}`]
  ])('createUnprovenReplaceAuthorityTx refuses a new key value with %s without repeating it', async (_, malform) => {
    const secret = sampleSigningKey().value;

    const rejection = await createUnprovenReplaceAuthorityTx(
      mockZKProvider,
      mockCompiledContract,
      dummyContractAddress,
      { tag: 'schnorr', value: malform(secret) },
      dummyContractState,
      dummySigningKey2,
      dummyCPK,
      MOCK_CONFIG
    ).catch((error: unknown) => error);

    expect(rejection).toBeInstanceOf(InvalidArgumentError);
    expect(JSON.stringify([String(rejection), rejection])).not.toContain(secret.slice(2, 34));
  });

  it.each([
    ['null', null, /reading 'tag'/],
    ['undefined', undefined, /reading 'tag'/],
    ['a key with no signature kind', { value: sampleSigningKey().value }, /Unsupported signature scheme 'undefined'/]
  ])('createUnprovenReplaceAuthorityTx refuses %s as the new authority', async (_, newAuthority, message) => {
    await expect(
      createUnprovenReplaceAuthorityTx(
        mockZKProvider,
        mockCompiledContract,
        dummyContractAddress,
        // @ts-expect-error a plain JavaScript caller can pass what the parameter type forbids
        newAuthority,
        dummyContractState,
        dummySigningKey2,
        dummyCPK,
        MOCK_CONFIG
      )
    ).rejects.toThrow(message);
  });

  it('createUnprovenRemoveVerifierKeyTx returns an unproven v9 handle', async () => {
    const keyedOperation = new ContractOperation();
    keyedOperation.verifierKey = new Uint8Array(
      readFileSync(new URL('../resources/compiled/shielded-map/keys/deposit.verifier', import.meta.url))
    );
    const stateWithOperation = new CompactContractState();
    stateWithOperation.setOperation('op', keyedOperation);

    const tx = await createUnprovenRemoveVerifierKeyTx(
      mockZKProvider,
      mockCompiledContract,
      dummyContractAddress,
      'op',
      stateWithOperation,
      dummySigningKey,
      dummyCPK,
      MOCK_CONFIG
    );
    expect(LedgerTransaction.isLedgerTransaction(tx)).toBe(true);
    expect({ era: tx.era, stage: tx.stage }).toEqual({ era: 'v9', stage: 'Unproven' });
  });
});
