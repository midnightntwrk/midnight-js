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

import { LedgerParameters } from '@midnightntwrk/midnight-js-protocol/v9';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { ChargedState, ContractState, StateValue } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import {
  type AnyPrivateState,
  type AnyProvableCircuitId,
  type PrivateStateId,
  SerializedContractState
} from '@midnightntwrk/midnight-js-types';
import { beforeEach, describe, expect, it } from 'vitest';

import { ScopedTransactionIdentityMismatchError } from '../errors';
import type { Ledger9ContractStates, Ledger9PublicStates } from '../internal/era';
import {
  type CachedStateIdentity,
  CacheStates,
  GetCurrentStatesForIdentity,
  MergeUnsubmittedCallTxData,
  TransactionContextImpl
} from '../internal/transaction';
import {
  createMockContractAddress,
  createMockContractState,
  createMockProviders,
  createMockUnprovenCallTxData,
  publicStatesReadStub
} from './test-mocks';

describe('TransactionContextImpl identity validation', () => {
  let mockProviders: ReturnType<typeof createMockProviders>;
  let txCtx: TransactionContextImpl<Contract.Any, AnyProvableCircuitId>;

  const MOCK_BLOCK_HASH = '00'.repeat(32);

  const MOCK_READ = publicStatesReadStub('v9');
  // Every cached read here is a pre-fork one: states and head are both v9, which is the pairing
  // these identity tests are about. The v9-on-v10 pairing is covered by the e2e fork lane.
  const MOCK_COMPOSE_TARGET = { era: 'v9', ledgerParametersBytes: new Uint8Array([1, 2, 3]) } as const;

  const createMockStates = (): Ledger9ContractStates<AnyPrivateState> => ({
    contractState: createMockContractState(),
    zswapChainState: { test: 'mock-zswap-chain-state' } as never,
    privateState: { mockPrivateState: true } as AnyPrivateState,
    ledgerParameters: LedgerParameters.initialParameters()
  });

  const createMockPublicStates = (): Ledger9PublicStates => ({
    contractState: createMockContractState(),
    zswapChainState: { test: 'mock-zswap-chain-state' } as never,
    ledgerParameters: LedgerParameters.initialParameters()
  });

  beforeEach(() => {
    mockProviders = createMockProviders();
    txCtx = new TransactionContextImpl(mockProviders);
  });

  describe('GetCurrentStatesForIdentity', () => {
    it('should return undefined when no states are cached', () => {
      const identity: CachedStateIdentity = {
        contractAddress: createMockContractAddress(),
        privateStateId: 'test-private-state-id' as PrivateStateId
      };

      const result = txCtx[GetCurrentStatesForIdentity](identity);

      expect(result).toBeUndefined();
    });

    it('should return cached states when identity matches exactly', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const identity: CachedStateIdentity = { contractAddress, privateStateId };
      const mockStates = createMockStates();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);
      const result = txCtx[GetCurrentStatesForIdentity](identity);

      expect(result?.states).toBe(mockStates);
      expect(result?.blockHash).toBe(MOCK_BLOCK_HASH);
    });

    it('should throw ScopedTransactionIdentityMismatchError when contract addresses differ', () => {
      const contractAddress1 = createMockContractAddress();
      const contractAddress2 = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const cachedIdentity: CachedStateIdentity = { contractAddress: contractAddress1, privateStateId };
      const requestedIdentity: CachedStateIdentity = { contractAddress: contractAddress2, privateStateId };
      const mockStates = createMockStates();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, cachedIdentity, MOCK_BLOCK_HASH);

      expect(() => txCtx[GetCurrentStatesForIdentity](requestedIdentity)).toThrow(
        ScopedTransactionIdentityMismatchError
      );
    });

    it('should throw ScopedTransactionIdentityMismatchError when private state IDs differ', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId1 = 'private-state-id-1' as PrivateStateId;
      const privateStateId2 = 'private-state-id-2' as PrivateStateId;
      const cachedIdentity: CachedStateIdentity = { contractAddress, privateStateId: privateStateId1 };
      const requestedIdentity: CachedStateIdentity = { contractAddress, privateStateId: privateStateId2 };
      const mockStates = createMockStates();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, cachedIdentity, MOCK_BLOCK_HASH);

      expect(() => txCtx[GetCurrentStatesForIdentity](requestedIdentity)).toThrow(
        ScopedTransactionIdentityMismatchError
      );
    });

    it('should throw ScopedTransactionIdentityMismatchError when one has privateStateId and other does not', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const cachedIdentity: CachedStateIdentity = { contractAddress, privateStateId };
      const requestedIdentity: CachedStateIdentity = { contractAddress };
      const mockStates = createMockStates();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, cachedIdentity, MOCK_BLOCK_HASH);

      expect(() => txCtx[GetCurrentStatesForIdentity](requestedIdentity)).toThrow(
        ScopedTransactionIdentityMismatchError
      );
    });

    it('should include correct identity information in error', () => {
      const contractAddress1 = createMockContractAddress();
      const contractAddress2 = createMockContractAddress();
      const privateStateId1 = 'ps-id-1' as PrivateStateId;
      const privateStateId2 = 'ps-id-2' as PrivateStateId;
      const cachedIdentity: CachedStateIdentity = { contractAddress: contractAddress1, privateStateId: privateStateId1 };
      const requestedIdentity: CachedStateIdentity = { contractAddress: contractAddress2, privateStateId: privateStateId2 };
      const mockStates = createMockStates();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, cachedIdentity, MOCK_BLOCK_HASH);

      try {
        txCtx[GetCurrentStatesForIdentity](requestedIdentity);
        expect.fail('Expected ScopedTransactionIdentityMismatchError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ScopedTransactionIdentityMismatchError);
        const identityError = error as ScopedTransactionIdentityMismatchError;
        expect(identityError.cached.contractAddress).toBe(contractAddress1);
        expect(identityError.cached.privateStateId).toBe(privateStateId1);
        expect(identityError.requested.contractAddress).toBe(contractAddress2);
        expect(identityError.requested.privateStateId).toBe(privateStateId2);
      }
    });

    it('should allow same identity to be used multiple times', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const identity: CachedStateIdentity = { contractAddress, privateStateId };
      const mockStates = createMockStates();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);

      const result1 = txCtx[GetCurrentStatesForIdentity](identity);
      const result2 = txCtx[GetCurrentStatesForIdentity](identity);

      expect(result1?.states).toBe(mockStates);
      expect(result2?.states).toBe(mockStates);
    });

    it('should work correctly for public-only states (no privateStateId)', () => {
      const contractAddress = createMockContractAddress();
      const identity: CachedStateIdentity = { contractAddress };
      const mockStates = createMockPublicStates();

      txCtx[CacheStates]({ ...mockStates, privateState: undefined }, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);
      const result = txCtx[GetCurrentStatesForIdentity](identity);

      expect(result?.states).toEqual({ ...mockStates, privateState: undefined });
    });

    it('should throw when requesting with privateStateId but cached without', () => {
      const contractAddress = createMockContractAddress();
      const cachedIdentity: CachedStateIdentity = { contractAddress };
      const requestedIdentity: CachedStateIdentity = { contractAddress, privateStateId: 'some-id' as PrivateStateId };
      const mockStates = createMockPublicStates();

      txCtx[CacheStates]({ ...mockStates, privateState: undefined }, MOCK_COMPOSE_TARGET, MOCK_READ, cachedIdentity, MOCK_BLOCK_HASH);

      expect(() => txCtx[GetCurrentStatesForIdentity](requestedIdentity)).toThrow(
        ScopedTransactionIdentityMismatchError
      );
    });
  });

  describe('getCurrentStates', () => {
    it('should return undefined when no states are cached', () => {
      const result = txCtx.getCurrentStates();

      expect(result).toBeUndefined();
    });

    const identity: CachedStateIdentity = {
      contractAddress: createMockContractAddress(),
      privateStateId: 'test-private-state-id' as PrivateStateId
    };

    it('returns the cached public states as bytes, without the private state', () => {
      const contractState = new ContractState();
      txCtx[CacheStates]({ ...createMockStates(), contractState }, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);

      const result = txCtx.getCurrentStates();

      expect(Object.keys(result ?? {}).sort()).toEqual(['contractState', 'ledgerParameters', 'protocolVersion', 'zswapChainState']);
      expect(SerializedContractState.isSerializedContractState(result?.contractState)).toBe(true);
      expect(result?.contractState.era).toBe('v9');
      expect(result?.contractState.serialize()).toEqual(contractState.serialize());
      expect(result?.ledgerParameters).toBe(MOCK_READ.ledgerParameters);
      expect(result?.zswapChainState).toBe(MOCK_READ.zswapChainState);
      expect(result?.protocolVersion).toBe(MOCK_READ.protocolVersion);
    });

    it('returns the running contract state after a call in the scope', () => {
      const contractState = new ContractState();
      contractState.data = new ChargedState(StateValue.newArray());
      const before = contractState.serialize();
      txCtx[CacheStates]({ ...createMockStates(), contractState }, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);

      txCtx[MergeUnsubmittedCallTxData]('testCircuit', createMockUnprovenCallTxData());
      const running = txCtx[GetCurrentStatesForIdentity](identity)?.states.contractState;

      expect(running?.serialize()).not.toEqual(before);
      expect(txCtx.getCurrentStates()?.contractState.serialize()).toEqual(running?.serialize());
    });
  });

  describe('getLastUnsubmittedCallTxDataToTransact', () => {
    it('reports the private state id of the last merged call', () => {
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const callData = createMockUnprovenCallTxData();

      txCtx[MergeUnsubmittedCallTxData]('testCircuit', callData, {
        contractAddress: createMockContractAddress(),
        privateStateId
      });

      expect(txCtx.getLastUnsubmittedCallTxDataToTransact()).toEqual([callData, privateStateId]);
    });

    it('reports no private state id for a call that stores none', () => {
      const callData = createMockUnprovenCallTxData();

      txCtx[MergeUnsubmittedCallTxData]('testCircuit', callData);

      expect(txCtx.getLastUnsubmittedCallTxDataToTransact()).toEqual([callData, undefined]);
    });

    it('reports the latest call when a later call replaces an earlier one', () => {
      const first = createMockUnprovenCallTxData();
      const second = createMockUnprovenCallTxData();
      const contractAddress = createMockContractAddress();

      txCtx[MergeUnsubmittedCallTxData]('testCircuit', first, { contractAddress, privateStateId: 'first' });
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', second, { contractAddress, privateStateId: 'second' });

      expect(txCtx.getLastUnsubmittedCallTxDataToTransact()).toEqual([second, 'second']);
    });
  });

  describe('MergeUnsubmittedCallTxData identity preservation', () => {
    it('should preserve original identity after merging call data', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const identity: CachedStateIdentity = { contractAddress, privateStateId };
      const mockStates = createMockStates();
      const mockCallData = createMockUnprovenCallTxData();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData, { contractAddress, privateStateId });

      const result = txCtx[GetCurrentStatesForIdentity](identity)?.states as Ledger9ContractStates<AnyPrivateState>;

      expect(result).toBeDefined();
      expect(result.privateState).toBe(mockCallData.private.nextPrivateState);
    });

    it('should allow GetCurrentStatesForIdentity with same identity after multiple merges', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const identity: CachedStateIdentity = { contractAddress, privateStateId };
      const mockStates = createMockStates();
      const mockCallData1 = createMockUnprovenCallTxData();
      const mockCallData2 = createMockUnprovenCallTxData();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData1, { contractAddress, privateStateId });
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData2, { contractAddress, privateStateId });

      const result = txCtx[GetCurrentStatesForIdentity](identity)?.states as Ledger9ContractStates<AnyPrivateState>;

      expect(result).toBeDefined();
      expect(result.privateState).toBe(mockCallData2.private.nextPrivateState);
    });

    it('should preserve the original ledgerParameters without modification after merge', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const identity: CachedStateIdentity = { contractAddress, privateStateId };
      const mockStates = createMockStates();
      const originalLedgerParameters = mockStates.ledgerParameters;
      const mockCallData = createMockUnprovenCallTxData();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData, { contractAddress, privateStateId });

      const result = txCtx[GetCurrentStatesForIdentity](identity)?.states as Ledger9ContractStates<AnyPrivateState>;

      expect(result.ledgerParameters).toBe(originalLedgerParameters);
    });

    it('should preserve the original ledgerParameters across multiple merges', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const identity: CachedStateIdentity = { contractAddress, privateStateId };
      const mockStates = createMockStates();
      const originalLedgerParameters = mockStates.ledgerParameters;
      const mockCallData1 = createMockUnprovenCallTxData();
      const mockCallData2 = createMockUnprovenCallTxData();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData1, { contractAddress, privateStateId });
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData2, { contractAddress, privateStateId });

      const result = txCtx[GetCurrentStatesForIdentity](identity)?.states as Ledger9ContractStates<AnyPrivateState>;

      expect(result.ledgerParameters).toBe(originalLedgerParameters);
    });

    it('should preserve the original zswapChainState without modification after merge', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const identity: CachedStateIdentity = { contractAddress, privateStateId };
      const mockStates = createMockStates();
      const originalZswapChainState = mockStates.zswapChainState;
      const mockCallData = createMockUnprovenCallTxData();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData, { contractAddress, privateStateId });

      const result = txCtx[GetCurrentStatesForIdentity](identity)?.states as Ledger9ContractStates<AnyPrivateState>;

      expect(result.zswapChainState).toBe(originalZswapChainState);
    });

    it('should preserve the original zswapChainState across multiple merges', () => {
      const contractAddress = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const identity: CachedStateIdentity = { contractAddress, privateStateId };
      const mockStates = createMockStates();
      const originalZswapChainState = mockStates.zswapChainState;
      const mockCallData1 = createMockUnprovenCallTxData();
      const mockCallData2 = createMockUnprovenCallTxData();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, identity, MOCK_BLOCK_HASH);
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData1, { contractAddress, privateStateId });
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData2, { contractAddress, privateStateId });

      const result = txCtx[GetCurrentStatesForIdentity](identity)?.states as Ledger9ContractStates<AnyPrivateState>;

      expect(result.zswapChainState).toBe(originalZswapChainState);
    });

    it('should throw when requesting with different identity after merge', () => {
      const contractAddress1 = createMockContractAddress();
      const contractAddress2 = createMockContractAddress();
      const privateStateId = 'test-private-state-id' as PrivateStateId;
      const cachedIdentity: CachedStateIdentity = { contractAddress: contractAddress1, privateStateId };
      const differentIdentity: CachedStateIdentity = { contractAddress: contractAddress2, privateStateId };
      const mockStates = createMockStates();
      const mockCallData = createMockUnprovenCallTxData();

      txCtx[CacheStates](mockStates, MOCK_COMPOSE_TARGET, MOCK_READ, cachedIdentity, MOCK_BLOCK_HASH);
      txCtx[MergeUnsubmittedCallTxData]('testCircuit', mockCallData, { contractAddress: contractAddress1, privateStateId });

      expect(() => txCtx[GetCurrentStatesForIdentity](differentIdentity)).toThrow(
        ScopedTransactionIdentityMismatchError
      );
    });
  });
});
