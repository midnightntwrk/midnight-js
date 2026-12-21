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

import {
  COMMON_ERROR_CODES,
  InvalidArgumentError,
  UnknownProtocolVersionError
} from '@midnightntwrk/midnight-js-protocol/errors';
import { type CompiledContract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { ContractState as ContractState10 } from '@midnightntwrk/midnight-js-protocol/v10';
import { FailEntirely, FailFallible, type PrivateStateId, SerializedContractState } from '@midnightntwrk/midnight-js-types';
import { CONTRACTS_ERROR_CODES } from '@midnightntwrk/midnight-js-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  EraMismatchError,
  IncompleteDeployContractPrivateStateConfig,
  Ledger9NotStoredError,
  Ledger9UnconfirmedError,
  Ledger10UnconfirmedError,
  ProviderFailedError,
  TxFailedError
} from '../errors';
import { submitDeployTx } from '../submit-deploy-tx';
import { submitLedger9PayloadAsync, submitLedger10PayloadAsync, watchLedger9Payload, watchLedger10Payload } from '../submit-tx';
import { createLedger9UnprovenDeployTx, createLedger10UnprovenDeployTx } from '../unproven-deploy-tx';
import { handles } from './ledger-transaction-fixtures';
import {
  contractStatesOf,
  createMockCompiledContract,
  createMockContractAddress,
  createMockFinalizedTxData,
  createMockLedger10FinalizedTxData,
  createMockPrivateStateId,
  createMockProviders,
  createMockSigningKey,
  createMockUnprovenDeployTxData,
  createMockUnprovenTx,
  createMockZswapLocalState,
  separateContractStates
} from './test-mocks';

vi.mock('../unproven-deploy-tx');
vi.mock('../submit-tx');
vi.mock('@midnightntwrk/midnight-js-protocol/v9/compact-runtime');

describe('submit-deploy-tx', () => {
  let mockCompiledContract: CompiledContract.CompiledContract<any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  let mockSigningKey: ReturnType<typeof createMockSigningKey>;
  let mockPrivateStateId: PrivateStateId;
  let mockProviders: ReturnType<typeof createMockProviders>;
  let mockUnprovenTx: ReturnType<typeof createMockUnprovenTx>;

  beforeEach(() => {
    vi.clearAllMocks();

    mockCompiledContract = createMockCompiledContract();
    mockSigningKey = createMockSigningKey();
    mockPrivateStateId = createMockPrivateStateId();
    mockProviders = createMockProviders();
    mockUnprovenTx = createMockUnprovenTx();
    vi.mocked(submitLedger9PayloadAsync).mockResolvedValue('tx-id');
    vi.mocked(watchLedger9Payload).mockResolvedValue(createMockFinalizedTxData());
  });

  describe('ledger 10 deploy recovery', () => {
    const initialPrivateState = { secret: 'private-constructor-value' };
    const contractAddress = 'ab'.repeat(32);

    beforeEach(() => {
      mockSigningKey = { tag: 'schnorr', value: 'b1'.repeat(32) };
      mockProviders.zkConfigProvider.getArtifactOnchainRuntimeVersion = vi.fn().mockResolvedValue('5.0');
      mockProviders.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(3_000_000);
      vi.mocked(createLedger10UnprovenDeployTx).mockResolvedValue({
        era: 'v10',
        public: {
          contractAddress,
          initialContractState: SerializedContractState.fromBytes('v10', new ContractState10().serialize())
        },
        private: {
          unprovenTx: handles.v10.Unproven(),
          newCoins: [],
          signingKey: mockSigningKey,
          initialPrivateState,
          initialZswapState: createMockZswapLocalState()
        }
      });
      vi.mocked(submitLedger10PayloadAsync).mockResolvedValue('tx-id');
      vi.mocked(watchLedger10Payload).mockResolvedValue(createMockLedger10FinalizedTxData());
    });

    const deployWithState = () =>
      submitDeployTx(mockProviders, {
        compiledContract: mockCompiledContract,
        signingKey: mockSigningKey,
        privateStateId: mockPrivateStateId,
        initialPrivateState
      });

    it('returns the key and private state when submitTx fails before returning a transaction ID', async () => {
      vi.mocked(submitLedger10PayloadAsync).mockImplementationOnce((_providers, _options, submit = (call) => call()) =>
        submit(() => Promise.reject(new Error('connection reset')))
      );

      const failure = await deployWithState().catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Ledger10UnconfirmedError);
      expect(failure).toMatchObject({
        code: CONTRACTS_ERROR_CODES.LEDGER10_UNCONFIRMED,
        operation: 'deploy',
        contractAddress,
        cause: expect.any(ProviderFailedError),
        signingKey: mockSigningKey,
        privateState: initialPrivateState
      });
      expect(failure).toHaveProperty('cause.method', 'submitTx');
      expect(watchLedger10Payload).not.toHaveBeenCalled();
      expect(mockProviders.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
      expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
    });

    it.each(['confirmation', 'signing-key', 'private-state'] as const)(
      'preserves the key and initial state when %s fails',
      async (step) => {
        const cause = new Error('unavailable');
        const store = mockProviders.privateStateProvider;
        const states = contractStatesOf(store);
        if (step === 'confirmation') vi.mocked(watchLedger10Payload).mockRejectedValue(cause);
        if (step === 'signing-key') vi.mocked(store.setSigningKey).mockRejectedValue(cause);
        if (step === 'private-state') vi.mocked(states.set).mockRejectedValue(cause);

        const failure = await deployWithState().catch((error: unknown) => error);

        expect(failure).toMatchObject({
          code: step === 'confirmation' ? CONTRACTS_ERROR_CODES.LEDGER10_UNCONFIRMED : CONTRACTS_ERROR_CODES.LEDGER10_NOT_STORED,
          operation: 'deploy', contractAddress, cause, signingKey: mockSigningKey, privateState: initialPrivateState
        });
        if (step !== 'confirmation') expect(failure).toHaveProperty('stage', step);
        expect(store.setSigningKey).toHaveBeenCalledTimes(step === 'confirmation' ? 0 : 1);
        expect(states.set).toHaveBeenCalledTimes(step === 'private-state' ? 1 : 0);
        expect(JSON.stringify(failure)).not.toContain(mockSigningKey.value);
        expect(JSON.stringify(failure)).not.toContain(initialPrivateState.secret);
      }
    );
  });

  describe('submitDeployTx', () => {
    describe('successful deployment without private state ID', () => {
      it('should successfully submit deploy transaction and set signing key', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData();
        const mockFinalizedTxData = createMockFinalizedTxData();

        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(watchLedger9Payload).mockResolvedValue(mockFinalizedTxData);

        const result = await submitDeployTx(mockProviders, options);

        expect(createLedger9UnprovenDeployTx).toHaveBeenCalledWith(mockProviders, options);
        expect(submitLedger9PayloadAsync).toHaveBeenCalledWith(mockProviders, {
          unprovenTx: mockUnprovenDeployTxData.private.unprovenTx
        }, expect.any(Function));
        expect(mockProviders.privateStateProvider.setSigningKey).toHaveBeenCalledWith(
          mockUnprovenDeployTxData.public.contractAddress,
          mockUnprovenDeployTxData.private.signingKey
        );
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
        expect(result).toEqual({
          era: 'v9',
          private: mockUnprovenDeployTxData.private,
          public: {
            ...mockFinalizedTxData,
            ...mockUnprovenDeployTxData.public
          }
        });
      });
    });

    describe('successful deployment with private state ID', () => {
      it('should successfully submit deploy transaction and set both signing key and private state', async () => {
        const initialPrivateState = { someState: 'test' };
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey,
          privateStateId: mockPrivateStateId,
          initialPrivateState
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData({
          private: {
            initialPrivateState: initialPrivateState,
            signingKey: mockSigningKey,
            unprovenTx: mockUnprovenTx,
            newCoins: [],
            initialZswapState: createMockZswapLocalState()
          }
        });
        const mockFinalizedTxData = createMockFinalizedTxData();

        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(watchLedger9Payload).mockResolvedValue(mockFinalizedTxData);

        const result = await submitDeployTx(mockProviders, options);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).toHaveBeenCalledWith(mockPrivateStateId, initialPrivateState);
        expect(mockProviders.privateStateProvider.setSigningKey).toHaveBeenCalledWith(
          mockUnprovenDeployTxData.public.contractAddress,
          mockUnprovenDeployTxData.private.signingKey
        );
        expect(result).toEqual({
          era: 'v9',
          private: mockUnprovenDeployTxData.private,
          public: {
            ...mockFinalizedTxData,
            ...mockUnprovenDeployTxData.public
          }
        });
      });

      it('writes the initial private state through the view of the deployed contract', async () => {
        const stored = separateContractStates(mockProviders.privateStateProvider);
        const otherContract = createMockContractAddress();
        const initialPrivateState = { someState: 'test' };
        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData({
          private: {
            initialPrivateState,
            signingKey: mockSigningKey,
            unprovenTx: mockUnprovenTx,
            newCoins: [],
            initialZswapState: createMockZswapLocalState()
          }
        });
        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(watchLedger9Payload).mockImplementation(async () => {
          await mockProviders.privateStateProvider.forContract(otherContract).set(mockPrivateStateId, 'other-state');
          return createMockFinalizedTxData();
        });

        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey,
          privateStateId: mockPrivateStateId,
          initialPrivateState
        };
        await submitDeployTx(mockProviders, options);

        expect(stored).toEqual(
          new Map<string, unknown>([
            [`${otherContract}:${mockPrivateStateId}`, 'other-state'],
            [`${mockUnprovenDeployTxData.public.contractAddress}:${mockPrivateStateId}`, initialPrivateState]
          ])
        );
      });
    });

    describe('failed deployment scenarios', () => {
      it('should throw TxFailedError when transaction fails with FailFallible', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData();
        const mockFailedTxData = createMockFinalizedTxData(FailFallible);

        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(watchLedger9Payload).mockResolvedValue(mockFailedTxData);

        await expect(submitDeployTx(mockProviders, options)).rejects.toThrow(TxFailedError);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
        expect(mockProviders.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
      });

      it('should throw TxFailedError when transaction fails with FailEntirely', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData();
        const mockFailedTxData = createMockFinalizedTxData(FailEntirely);

        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(watchLedger9Payload).mockResolvedValue(mockFailedTxData);

        await expect(submitDeployTx(mockProviders, options)).rejects.toThrow(TxFailedError);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
        expect(mockProviders.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
      });

      it('should include failure data in TxFailedError', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData();
        const mockFailedTxData = createMockFinalizedTxData(FailEntirely);

        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(watchLedger9Payload).mockResolvedValue(mockFailedTxData);

        try {
          await submitDeployTx(mockProviders, options);
          expect.fail('Expected TxFailedError to be thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(TxFailedError);
          expect((error as TxFailedError).record).toEqual(mockFailedTxData);
        }
      });
    });

    describe('a failed ledger 9 deploy', () => {
      it('a failed ledger 9 deploy carries the contract address, the signing key and the constructor private state', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey
        };
        const deployedKey: SigningKey = { tag: 'schnorr', value: 'a1'.repeat(32) };
        const base = createMockUnprovenDeployTxData();
        const constructorState = { minted: 'constructor-secret' };
        const mockUnprovenDeployTxData = {
          ...base,
          private: { ...base.private, signingKey: deployedKey, initialPrivateState: constructorState }
        };
        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(watchLedger9Payload).mockResolvedValue(createMockFinalizedTxData(FailFallible));

        const caught = await submitDeployTx(mockProviders, options).catch((error: unknown) => error);

        expect(caught).toBeInstanceOf(TxFailedError);
        expect((caught as TxFailedError).operation).toBe('deploy');
        expect((caught as TxFailedError).contractAddress).toBe(mockUnprovenDeployTxData.public.contractAddress);
        expect((caught as TxFailedError).signingKey).toBe(deployedKey);
        expect((caught as TxFailedError).message).not.toContain(deployedKey.value);
        expect((caught as TxFailedError).privateState).toBe(constructorState);
      });
    });

    describe('error propagation', () => {
      it('should propagate errors from createLedger9UnprovenDeployTx', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey
        };

        const createError = new Error('Failed to create unproven deploy tx');
        vi.mocked(createLedger9UnprovenDeployTx).mockRejectedValue(createError);

        await expect(submitDeployTx(mockProviders, options)).rejects.toThrow('Failed to create unproven deploy tx');
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      });

      it('should propagate errors from submitTx', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData();

        const submitError = new Error('Network error during submission');
        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(submitLedger9PayloadAsync).mockRejectedValue(submitError);

        await expect(submitDeployTx(mockProviders, options)).rejects.toThrow('Network error during submission');
      });

    });

    describe('after submission', () => {
      const privateState = { someState: 'test' };
      const optionsWithState = () => ({
        compiledContract: mockCompiledContract,
        args: [],
        signingKey: mockSigningKey,
        privateStateId: mockPrivateStateId,
        initialPrivateState: privateState
      });

      beforeEach(() => {
        mockSigningKey = { tag: 'schnorr', value: 'a1'.repeat(32) };
        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(
          createMockUnprovenDeployTxData({
            private: {
              initialPrivateState: privateState,
              signingKey: mockSigningKey,
              unprovenTx: mockUnprovenTx,
              newCoins: [],
              initialZswapState: createMockZswapLocalState()
            }
          })
        );
      });

      const expectNothingStored = () => {
        expect(mockProviders.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      };

      it('hands back the key and private state when the node rejects the submission', async () => {
        vi.mocked(submitLedger9PayloadAsync).mockImplementation((_providers, _options, submit = (call) => call()) =>
          submit(() => Promise.reject(new Error('connection reset')))
        );

        const failure = await submitDeployTx(mockProviders, optionsWithState()).catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(Ledger9UnconfirmedError);
        expect(failure).toMatchObject({ operation: 'deploy', code: CONTRACTS_ERROR_CODES.LEDGER9_UNCONFIRMED });
        expect((failure as Ledger9UnconfirmedError).cause).toBeInstanceOf(ProviderFailedError);
        expect((failure as Ledger9UnconfirmedError).signingKey).toBe(mockSigningKey);
        expect((failure as Ledger9UnconfirmedError).privateState).toBe(privateState);
        expectNothingStored();
      });

      it('hands back the key and private state when the wait for the record fails', async () => {
        const cause = new Error('indexer timeout');
        vi.mocked(watchLedger9Payload).mockRejectedValue(cause);

        const failure = await submitDeployTx(mockProviders, optionsWithState()).catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(Ledger9UnconfirmedError);
        expect(failure).toMatchObject({ operation: 'deploy', cause });
        expect((failure as Ledger9UnconfirmedError).signingKey).toBe(mockSigningKey);
        expect((failure as Ledger9UnconfirmedError).privateState).toBe(privateState);
        expectNothingStored();
      });

      it('stores nothing else and hands back both when the signing key write is refused', async () => {
        const cause = new Error('Failed to set signing key');
        vi.mocked(watchLedger9Payload).mockResolvedValue(createMockFinalizedTxData());
        mockProviders.privateStateProvider.setSigningKey = vi.fn().mockRejectedValue(cause);

        const failure = await submitDeployTx(mockProviders, optionsWithState()).catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(Ledger9NotStoredError);
        expect(failure).toMatchObject({ operation: 'deploy', stage: 'signing-key', cause, code: CONTRACTS_ERROR_CODES.LEDGER9_NOT_STORED });
        expect((failure as Ledger9NotStoredError).signingKey).toBe(mockSigningKey);
        expect((failure as Ledger9NotStoredError).privateState).toBe(privateState);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('stores the signing key first and hands back both when the private state write is refused', async () => {
        const cause = new Error('Failed to set private state');
        vi.mocked(watchLedger9Payload).mockResolvedValue(createMockFinalizedTxData());
        contractStatesOf(mockProviders.privateStateProvider).set = vi.fn().mockRejectedValue(cause);

        const failure = await submitDeployTx(mockProviders, optionsWithState()).catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(Ledger9NotStoredError);
        expect(failure).toMatchObject({ operation: 'deploy', stage: 'private-state', cause });
        expect((failure as Ledger9NotStoredError).signingKey).toBe(mockSigningKey);
        expect((failure as Ledger9NotStoredError).privateState).toBe(privateState);
        expect(mockProviders.privateStateProvider.setSigningKey).toHaveBeenCalledWith(
          expect.any(String),
          mockSigningKey
        );
      });

      it('keeps the key and private state out of the message and JSON', async () => {
        vi.mocked(watchLedger9Payload).mockRejectedValue(new Error('indexer timeout'));

        const failure = await submitDeployTx(mockProviders, optionsWithState()).catch((error: unknown) => error);

        const rendered = `${(failure as Error).message} ${JSON.stringify(failure)}`;
        expect(rendered).not.toContain(mockSigningKey.value);
        expect(rendered).not.toContain('someState');
      });
    });

    describe('edge cases', () => {
      it('should handle empty new coins array', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData({
          private: {
            unprovenTx: mockUnprovenTx,
            newCoins: [],
            signingKey: mockSigningKey,
            initialPrivateState: undefined,
            initialZswapState: createMockZswapLocalState()
          }
        });
        const mockFinalizedTxData = createMockFinalizedTxData();

        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(watchLedger9Payload).mockResolvedValue(mockFinalizedTxData);

        const result = await submitDeployTx(mockProviders, options);

        expect(submitLedger9PayloadAsync).toHaveBeenCalledWith(mockProviders, {
          unprovenTx: mockUnprovenTx
        }, expect.any(Function));
        expect(result).toEqual({
          era: 'v9',
          private: mockUnprovenDeployTxData.private,
          public: {
            ...mockFinalizedTxData,
            ...mockUnprovenDeployTxData.public
          }
        });
      });

      it('should handle undefined initial private state with private state ID', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey,
          privateStateId: mockPrivateStateId,
          initialPrivateState: undefined
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData();
        const mockFinalizedTxData = createMockFinalizedTxData();

        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(watchLedger9Payload).mockResolvedValue(mockFinalizedTxData);

        await submitDeployTx(mockProviders, options);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).toHaveBeenCalledWith(mockPrivateStateId, undefined);
      });
    });

    describe('half a private-state pairing', () => {
      it('submits an initial private state written as undefined and no id, storing nothing', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey,
          initialPrivateState: undefined
        };
        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(createMockUnprovenDeployTxData());
        vi.mocked(watchLedger9Payload).mockResolvedValue(createMockFinalizedTxData());

        await submitDeployTx(mockProviders, options);

        expect(submitLedger9PayloadAsync).toHaveBeenCalledTimes(1);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('refuses an initial private state with no id to store it under, before anything is built', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey,
          initialPrivateState: { someState: 'test' }
        };

        const submitting = submitDeployTx(mockProviders, options);

        await expect(submitting).rejects.toBeInstanceOf(IncompleteDeployContractPrivateStateConfig);
        await expect(submitting).rejects.toThrow(
          "'initialPrivateState' was defined for contract deploy while 'privateStateId' was undefined"
        );
        expect(createLedger9UnprovenDeployTx).not.toHaveBeenCalled();
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      });

      it('refuses a private state id with no initial private state, before anything is built', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey,
          privateStateId: mockPrivateStateId
        };

        const submitting = submitDeployTx(mockProviders, options);

        await expect(submitting).rejects.toBeInstanceOf(IncompleteDeployContractPrivateStateConfig);
        await expect(submitting).rejects.toThrow(
          "'privateStateId' was defined for contract deploy while 'initialPrivateState' was omitted"
        );
        expect(createLedger9UnprovenDeployTx).not.toHaveBeenCalled();
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      });

      it('refuses a private state id given as undefined, before anything is built', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey,
          privateStateId: undefined,
          initialPrivateState: { someState: 'test' }
        };

        const submitting = submitDeployTx(mockProviders, options);

        await expect(submitting).rejects.toMatchObject({
          name: 'InvalidArgumentError',
          code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
          message: expect.stringContaining("'privateStateId' was given as undefined")
        });
        expect(createLedger9UnprovenDeployTx).not.toHaveBeenCalled();
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      });
    });

    describe('the network ledger version', () => {
      const LEDGER8_HEAD = 1_000_000;
      const deployOptions = () => ({
        compiledContract: mockCompiledContract,
        args: [],
        signingKey: mockSigningKey
      });

      it('refuses a ledger 9 deploy on a ledger 8 network before anything is built or proven', async () => {
        mockProviders.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(LEDGER8_HEAD);

        const deploying = submitDeployTx(mockProviders, deployOptions());

        await expect(deploying).rejects.toBeInstanceOf(EraMismatchError);
        await expect(deploying).rejects.toMatchObject({ reason: 'ledger9-artifact-on-ledger8-network' });
        expect(createLedger9UnprovenDeployTx).not.toHaveBeenCalled();
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
        expect(mockProviders.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
      });

      it('reads the network ledger version exactly once for a ledger 9 deploy on a ledger 9 network', async () => {
        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(createMockUnprovenDeployTxData());
        vi.mocked(watchLedger9Payload).mockResolvedValue(createMockFinalizedTxData());

        await submitDeployTx(mockProviders, deployOptions());

        expect(mockProviders.publicDataProvider.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
        expect(submitLedger9PayloadAsync).toHaveBeenCalledTimes(1);
      });

      it('propagates a failed network version read before anything is built', async () => {
        const readFailure = new Error('indexer unavailable');
        mockProviders.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockRejectedValue(readFailure);

        const deploying = submitDeployTx(mockProviders, deployOptions());

        await expect(deploying).rejects.toBe(readFailure);
        expect(createLedger9UnprovenDeployTx).not.toHaveBeenCalled();
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      });

      it('refuses a network version this build cannot place before anything is built', async () => {
        mockProviders.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(99_000_000);

        const deploying = submitDeployTx(mockProviders, deployOptions());

        await expect(deploying).rejects.toBeInstanceOf(UnknownProtocolVersionError);
        expect(createLedger9UnprovenDeployTx).not.toHaveBeenCalled();
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      });

      it('refuses an invalid config before the network version is read', async () => {
        const providers = { ...mockProviders, config: { networkId: 'preview', ttlSeconds: 0 } };

        const deploying = submitDeployTx(providers, deployOptions());

        await expect(deploying).rejects.toBeInstanceOf(InvalidArgumentError);
        expect(mockProviders.publicDataProvider.queryLatestProtocolVersion).not.toHaveBeenCalled();
        expect(createLedger9UnprovenDeployTx).not.toHaveBeenCalled();
      });
    });
  });
});
