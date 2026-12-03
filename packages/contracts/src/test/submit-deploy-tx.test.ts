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
import { CURRENT_LEDGER_ERA } from '@midnightntwrk/midnight-js-protocol/version';
import { FailEntirely, FailFallible, type PrivateStateId } from '@midnightntwrk/midnight-js-types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EraMismatchError, IncompleteDeployContractPrivateStateConfig, TxFailedError } from '../errors';
import { submitDeployTx } from '../submit-deploy-tx';
import { submitLedger9Payload } from '../submit-tx';
import { createLedger9UnprovenDeployTx } from '../unproven-deploy-tx';
import {
  contractStatesOf,
  createMockCompiledContract,
  createMockContractAddress,
  createMockFinalizedTxData,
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
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFinalizedTxData);

        const result = await submitDeployTx(mockProviders, options);

        expect(createLedger9UnprovenDeployTx).toHaveBeenCalledWith(mockProviders, options);
        expect(submitLedger9Payload).toHaveBeenCalledWith(mockProviders, {
          unprovenTx: mockUnprovenDeployTxData.private.unprovenTx
        });
        expect(mockProviders.privateStateProvider.setSigningKey).toHaveBeenCalledWith(
          mockUnprovenDeployTxData.public.contractAddress,
          mockUnprovenDeployTxData.private.signingKey
        );
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
        expect(result).toEqual({
          era: CURRENT_LEDGER_ERA,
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
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFinalizedTxData);

        const result = await submitDeployTx(mockProviders, options);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).toHaveBeenCalledWith(mockPrivateStateId, initialPrivateState);
        expect(mockProviders.privateStateProvider.setSigningKey).toHaveBeenCalledWith(
          mockUnprovenDeployTxData.public.contractAddress,
          mockUnprovenDeployTxData.private.signingKey
        );
        expect(result).toEqual({
          era: CURRENT_LEDGER_ERA,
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
        vi.mocked(submitLedger9Payload).mockImplementation(async () => {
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
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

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
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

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
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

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
        vi.mocked(submitLedger9Payload).mockResolvedValue(createMockFinalizedTxData(FailFallible));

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
        expect(submitLedger9Payload).not.toHaveBeenCalled();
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
        vi.mocked(submitLedger9Payload).mockRejectedValue(submitError);

        await expect(submitDeployTx(mockProviders, options)).rejects.toThrow('Network error during submission');
      });

      it('should propagate a rejected private state write', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey,
          privateStateId: mockPrivateStateId,
          initialPrivateState: { someState: 'test' }
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData({
          private: {
            initialPrivateState: { someState: 'test' },
            signingKey: mockSigningKey,
            unprovenTx: mockUnprovenTx,
            newCoins: [],
            initialZswapState: createMockZswapLocalState()
          }
        });

        const mockFinalizedTxData = createMockFinalizedTxData();

        const stateError = new Error('Failed to set private state');
        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFinalizedTxData);
        contractStatesOf(mockProviders.privateStateProvider).set = vi.fn().mockRejectedValue(stateError);

        await expect(submitDeployTx(mockProviders, options)).rejects.toThrow('Failed to set private state');
      });

      it('should propagate errors from privateStateProvider.setSigningKey', async () => {
        const options = {
          compiledContract: mockCompiledContract,
          args: [],
          signingKey: mockSigningKey
        };

        const mockUnprovenDeployTxData = createMockUnprovenDeployTxData();
        const mockFinalizedTxData = createMockFinalizedTxData();

        const signingKeyError = new Error('Failed to set signing key');
        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(mockUnprovenDeployTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFinalizedTxData);
        mockProviders.privateStateProvider.setSigningKey = vi.fn().mockRejectedValue(signingKeyError);

        await expect(submitDeployTx(mockProviders, options)).rejects.toThrow('Failed to set signing key');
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
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFinalizedTxData);

        const result = await submitDeployTx(mockProviders, options);

        expect(submitLedger9Payload).toHaveBeenCalledWith(mockProviders, {
          unprovenTx: mockUnprovenTx
        });
        expect(result).toEqual({
          era: CURRENT_LEDGER_ERA,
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
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFinalizedTxData);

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
        vi.mocked(submitLedger9Payload).mockResolvedValue(createMockFinalizedTxData());

        await submitDeployTx(mockProviders, options);

        expect(submitLedger9Payload).toHaveBeenCalledTimes(1);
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
        expect(submitLedger9Payload).not.toHaveBeenCalled();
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
        expect(submitLedger9Payload).not.toHaveBeenCalled();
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
        expect(submitLedger9Payload).not.toHaveBeenCalled();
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
        expect(submitLedger9Payload).not.toHaveBeenCalled();
        expect(mockProviders.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
      });

      it('reads the network ledger version exactly once for a ledger 9 deploy on a ledger 9 network', async () => {
        vi.mocked(createLedger9UnprovenDeployTx).mockResolvedValue(createMockUnprovenDeployTxData());
        vi.mocked(submitLedger9Payload).mockResolvedValue(createMockFinalizedTxData());

        await submitDeployTx(mockProviders, deployOptions());

        expect(mockProviders.publicDataProvider.queryLatestProtocolVersion).toHaveBeenCalledTimes(1);
        expect(submitLedger9Payload).toHaveBeenCalledTimes(1);
      });

      it('propagates a failed network version read before anything is built', async () => {
        const readFailure = new Error('indexer unavailable');
        mockProviders.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockRejectedValue(readFailure);

        const deploying = submitDeployTx(mockProviders, deployOptions());

        await expect(deploying).rejects.toBe(readFailure);
        expect(createLedger9UnprovenDeployTx).not.toHaveBeenCalled();
        expect(submitLedger9Payload).not.toHaveBeenCalled();
      });

      it('refuses a network version this build cannot place before anything is built', async () => {
        mockProviders.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(99_000_000);

        const deploying = submitDeployTx(mockProviders, deployOptions());

        await expect(deploying).rejects.toBeInstanceOf(UnknownProtocolVersionError);
        expect(createLedger9UnprovenDeployTx).not.toHaveBeenCalled();
        expect(submitLedger9Payload).not.toHaveBeenCalled();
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
