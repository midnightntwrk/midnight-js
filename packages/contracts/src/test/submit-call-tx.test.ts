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

import { COMMON_ERROR_CODES } from '@midnightntwrk/midnight-js-protocol/errors';
import { type AlignedValue, type ContractAddress, type IntentHash, type PartitionedTranscript, type RawTokenType } from '@midnightntwrk/midnight-js-protocol/v9';
import { type CompiledContract, type Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { StateValue } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { type ContractModuleProvider as ContractModuleProvider10, StateValue as StateValue10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import {
  type AnyPrivateState,
  type AnyProvableCircuitId,
  FailEntirely,
  FailFallible,
  type Ledger9FinalizedTxData,
  type PrivateStateId,
  SegmentFail,
  SegmentSuccess
} from '@midnightntwrk/midnight-js-types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { isLedger8Result } from '../era-results';
import { IncompleteCallTxPrivateStateConfig, TxFailedError } from '../errors';
import { resolveArtifactEra } from '../internal/era';
import { submitCallTx, submitCallTxAsync } from '../submit-call-tx';
import {
  submitLedger9Payload,
  submitLedger9PayloadAsync,
  submitLedger10Payload,
  submitLedger10PayloadAsync
} from '../submit-tx';
import { withContractScopedTransaction } from '../transaction';
import { createCircuitCallTxInterface } from '../tx-interfaces';
import type { Ledger9FinalizedCallTxData, Ledger9UnsubmittedCallTxData, Ledger10FinalizedCallTxData } from '../tx-model';
import { createLedger9UnprovenCallTx, createLedger10UnprovenCallTx, type Ledger9CallTxOptions } from '../unproven-call-tx';
import { handles } from './ledger-transaction-fixtures';
import {
  contractStatesOf,
  createMockCoinInfo,
  createMockCompiledContract,
  createMockContractAddress,
  createMockContractCall,
  createMockFinalizedTxData,
  createMockLedger10FinalizedTxData,
  createMockPrivateStateId,
  createMockProviders,
  createMockUnprovenCallTxData,
  createMockUnprovenTx,
  createMockZswapLocalState,
  separateContractStates
} from './test-mocks';

vi.mock('../unproven-call-tx');
vi.mock('../submit-tx');

describe('submit-call-tx', () => {
  let mockCompiledContract: CompiledContract.CompiledContract<any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  let mockContractAddress: ReturnType<typeof createMockContractAddress>;
  let mockZswapLocalState: ReturnType<typeof createMockZswapLocalState>;
  let mockPrivateStateId: PrivateStateId;
  let mockProviders: ReturnType<typeof createMockProviders>;
  let mockUnprovenTx: ReturnType<typeof createMockUnprovenTx>;
  let mockCoinInfo: ReturnType<typeof createMockCoinInfo>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockCompiledContract = createMockCompiledContract();
    mockContractAddress = createMockContractAddress();
    mockZswapLocalState = createMockZswapLocalState();
    mockPrivateStateId = createMockPrivateStateId();
    mockProviders = createMockProviders();
    mockUnprovenTx = createMockUnprovenTx();
    mockCoinInfo = createMockCoinInfo();
  });

  const createBasicCallOptions = (overrides: Partial<Ledger9CallTxOptions<Contract.Any, AnyProvableCircuitId>> = {}) => ({
    compiledContract: mockCompiledContract,
    contractAddress: mockContractAddress,
    circuitId: 'testCircuit' as AnyProvableCircuitId,
    args: ['arg1', 'arg2'],
    ...overrides
  });

  const setupSuccessfulMocks = () => {
    const mockUnprovenCallTxData = createMockUnprovenCallTxData();
    const mockFinalizedTxData = createMockFinalizedTxData();

    vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
    vi.mocked(submitLedger9Payload).mockResolvedValue(mockFinalizedTxData);

    return { mockUnprovenCallTxData, mockFinalizedTxData };
  };

  const createFailedTxData = (): Ledger9UnsubmittedCallTxData<Contract.Any, AnyProvableCircuitId> => ({
    era: 'v9',
    public: {
      nextContractState: StateValue.newNull(),
      nextContractStateEncoded: StateValue.newNull().encode(),
      publicTranscript: [],
      partitionedTranscript: {} as PartitionedTranscript,
      logEvents: []
    },
    private: {
      input: {} as AlignedValue,
      output: {} as AlignedValue,
      unprovenTx: mockUnprovenTx,
      newCoins: [mockCoinInfo],
      nextPrivateState: { state: 'test' },
      nextZswapLocalState: mockZswapLocalState,
      privateTranscriptOutputs: [] as AlignedValue[],
      result: vi.fn()
    },
    calls: []
  });

  const verifySuccessfulCall = (
    mockUnprovenCallTxData: Ledger9UnsubmittedCallTxData<Contract.Any, AnyProvableCircuitId>,
    mockFinalizedTxData: Ledger9FinalizedTxData,
    result: Ledger9FinalizedCallTxData<Contract.Any, AnyProvableCircuitId> | Ledger10FinalizedCallTxData<Contract.Any, AnyProvableCircuitId>,
    options: Ledger9CallTxOptions<Contract.Any, AnyProvableCircuitId>
  ) => {
    expect(createLedger9UnprovenCallTx).toHaveBeenCalledWith(
      mockProviders,
      options,
      expect.anything() // Ignore transaction context.
    );
    expect(submitLedger9Payload).toHaveBeenCalledWith(mockProviders, {
      unprovenTx: mockUnprovenCallTxData.private.unprovenTx,
      circuitId: 'testCircuit'
    });
    expect(result).toEqual({
      era: 'v9',
      circuitId: 'testCircuit',
      calls: mockUnprovenCallTxData.calls,
      private: mockUnprovenCallTxData.private,
      public: {
        ...mockUnprovenCallTxData.public,
        ...mockFinalizedTxData
      }
    });
  };

  describe('submitCallTx', () => {
    describe('successful call without private state ID', () => {
      it('should successfully submit call transaction', async () => {
        const options = createBasicCallOptions();
        const { mockUnprovenCallTxData, mockFinalizedTxData } = setupSuccessfulMocks();

        const result = await submitCallTx(mockProviders, options);

        verifySuccessfulCall(mockUnprovenCallTxData, mockFinalizedTxData, result, options);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('should successfully submit scoped call transaction', async () => {
        const options = createBasicCallOptions();
        const { mockUnprovenCallTxData, mockFinalizedTxData } = setupSuccessfulMocks();

        const result = await withContractScopedTransaction(mockProviders, async (txCtx) => {
          await submitCallTx(mockProviders, options, txCtx);
        });

        verifySuccessfulCall(mockUnprovenCallTxData, mockFinalizedTxData, result, options);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('forwards logEvents through the nested scoped Ledger9CallResult rebuild', async () => {
        const options = createBasicCallOptions();
        const { mockUnprovenCallTxData } = setupSuccessfulMocks();

        // Nesting a call inside an outer scope returns via the hand-rolled `Ledger9CallResult` rebuild
        // (internal/transaction.ts), not the root `[Submit]` spread. Reference identity proves the
        // rebuild forwards the executor's actual logEvents array rather than a fresh/hardcoded default.
        let nestedResult: Awaited<ReturnType<typeof submitCallTx>> | undefined;
        await withContractScopedTransaction(mockProviders, async (txCtx) => {
          nestedResult = await submitCallTx(mockProviders, options, txCtx);
        });

        expect(nestedResult?.public.logEvents).toBe(mockUnprovenCallTxData.public.logEvents);
      });

      it('submits a ledger 9 call without reading the network ledger version', async () => {
        const options = createBasicCallOptions();
        setupSuccessfulMocks();

        await submitCallTx(mockProviders, options);

        expect(mockProviders.publicDataProvider.queryLatestProtocolVersion).not.toHaveBeenCalled();
      });

      it('tags the result with the era the ARTIFACT reports', async () => {
        const options = createBasicCallOptions();
        setupSuccessfulMocks();

        const result = await submitCallTx(mockProviders, options);

        // The same fact `resolveArtifactEra` resolves from the artifact when the
        // entry point routes the call, published so a caller can read it too.
        expect(result.era).toBe(await resolveArtifactEra(mockCompiledContract, mockProviders.zkConfigProvider));
        expect(result.era).toBe('v9');
      });

      it('forwards calls through the nested scoped Ledger9CallResult rebuild', async () => {
        const options = createBasicCallOptions();
        const rootCall = createMockContractCall({ circuitId: 'testCircuit' });
        const mockUnprovenCallTxData = createMockUnprovenCallTxData({ calls: [rootCall] });
        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(createMockFinalizedTxData());

        // `calls` is a caller's only route to callee proof data for a cross-contract circuit, and
        // the nested path rebuilds `Ledger9CallResult` member by member rather than spreading the
        // executor's data. Reference identity proves the rebuild forwards the executor's own array
        // instead of a fresh or defaulted one.
        let nestedResult: Awaited<ReturnType<typeof submitCallTx>> | undefined;
        await withContractScopedTransaction(mockProviders, async (txCtx) => {
          nestedResult = await submitCallTx(mockProviders, options, txCtx);
        });

        expect(nestedResult?.calls).toBe(mockUnprovenCallTxData.calls);
        expect(nestedResult?.calls).toEqual([rootCall]);
      });
    });

    describe('successful call with private state ID', () => {
      it('should successfully submit call transaction and update private state', async () => {
        const nextPrivateState = { newState: 'updated' } as AnyPrivateState;
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });
        const { mockFinalizedTxData } = setupSuccessfulMocks();

        const mockUnprovenCallTxData = createMockUnprovenCallTxData({
          private: {
            nextPrivateState,
            input: {} as AlignedValue,
            output: {} as AlignedValue,
            privateTranscriptOutputs: [] as AlignedValue[],
            result: vi.fn(),
            nextZswapLocalState: mockZswapLocalState,
            unprovenTx: mockUnprovenTx,
            newCoins: [mockCoinInfo]
          }
        });
        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);

        const result = await submitCallTx(mockProviders, options);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).toHaveBeenCalledWith(mockPrivateStateId, nextPrivateState);
        verifySuccessfulCall(mockUnprovenCallTxData, mockFinalizedTxData, result, options);
      });

      it('should successfully submit scoped call transaction and update private state', async () => {
        const nextPrivateState_1 = { newState: 'updated_1' } as AnyPrivateState;
        const nextPrivateState_2 = { newState: 'updated_2' } as AnyPrivateState;
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });
        const { mockFinalizedTxData } = setupSuccessfulMocks();

        const mockUnprovenCallTxData_1 = createMockUnprovenCallTxData({
          private: {
            nextPrivateState: nextPrivateState_1,
            input: {} as AlignedValue,
            output: {} as AlignedValue,
            privateTranscriptOutputs: [] as AlignedValue[],
            result: '1',
            nextZswapLocalState: mockZswapLocalState,
            unprovenTx: mockUnprovenTx,
            newCoins: [mockCoinInfo]
          }
        });
        const mockUnprovenCallTxData_2 = createMockUnprovenCallTxData({
          private: {
            nextPrivateState: nextPrivateState_2,
            input: {} as AlignedValue,
            output: {} as AlignedValue,
            privateTranscriptOutputs: [] as AlignedValue[],
            result: '2',
            nextZswapLocalState: mockZswapLocalState,
            unprovenTx: mockUnprovenTx,
            newCoins: [mockCoinInfo]
          }
        });

        const result = await withContractScopedTransaction(mockProviders, async (txCtx) => {
          vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData_1);
          const result_1 = await submitCallTx(mockProviders, options, txCtx);
          expect(result_1.private.result).toBe('1');

          vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData_2);
          const result_2 = await submitCallTx(mockProviders, options, txCtx);
          expect(result_2.private.result).toBe('2');
        });

        expect(contractStatesOf(mockProviders.privateStateProvider).set).toHaveBeenCalledWith(mockPrivateStateId, nextPrivateState_2);
        expect(createLedger9UnprovenCallTx).toHaveBeenCalledWith(mockProviders, options, expect.anything());
        expect(result).toEqual({
          era: 'v9',
          circuitId: 'testCircuit',
          calls: mockUnprovenCallTxData_2.calls,
          private: mockUnprovenCallTxData_2.private,
          public: {
            ...mockUnprovenCallTxData_2.public,
            ...mockFinalizedTxData
          }
        });
      });

      it('writes the next private state through the view of its own contract', async () => {
        const stored = separateContractStates(mockProviders.privateStateProvider);
        const otherContract = createMockContractAddress();
        const { mockUnprovenCallTxData, mockFinalizedTxData } = setupSuccessfulMocks();
        vi.mocked(submitLedger9Payload).mockImplementation(async () => {
          await mockProviders.privateStateProvider.forContract(otherContract).set(mockPrivateStateId, 'other-state');
          return mockFinalizedTxData;
        });

        await submitCallTx(mockProviders, createBasicCallOptions({ privateStateId: mockPrivateStateId }));

        expect(stored).toEqual(
          new Map<string, unknown>([
            [`${otherContract}:${mockPrivateStateId}`, 'other-state'],
            [`${mockContractAddress}:${mockPrivateStateId}`, mockUnprovenCallTxData.private.nextPrivateState]
          ])
        );
      });
    });

    describe('configuration validation', () => {
      it('should throw IncompleteCallTxPrivateStateConfig when privateStateId provided without privateStateProvider', async () => {
        const { privateStateProvider: _omitted, ...providersWithoutPrivateState } = mockProviders;
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });

        await expect(submitCallTx(providersWithoutPrivateState, options)).rejects.toThrow(
          IncompleteCallTxPrivateStateConfig
        );

        expect(createLedger9UnprovenCallTx).not.toHaveBeenCalled();
        expect(submitLedger9Payload).not.toHaveBeenCalled();
      });

      it('refuses a privateStateId given as undefined before it builds anything', async () => {
        const options = createBasicCallOptions({ privateStateId: undefined });

        await expect(submitCallTx(mockProviders, options)).rejects.toMatchObject({
          name: 'InvalidArgumentError',
          code: COMMON_ERROR_CODES.INVALID_ARGUMENT
        });

        expect(createLedger9UnprovenCallTx).not.toHaveBeenCalled();
        expect(submitLedger9Payload).not.toHaveBeenCalled();
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('should accept privateStateProvider without privateStateId', async () => {
        const options = createBasicCallOptions();
        setupSuccessfulMocks();

        await submitCallTx(mockProviders, options);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });
    });

    describe('failed call scenarios', () => {
      it('should throw TxFailedError when transaction fails with FailEntirely', async () => {
        const options = createBasicCallOptions();
        const mockUnprovenCallTxData = createFailedTxData();
        const mockFailedTxData = createMockFinalizedTxData(FailEntirely);

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

        await expect(submitCallTx(mockProviders, options)).rejects.toThrow(TxFailedError);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('should throw TxFailedError when scoped transaction fails with FailEntirely', async () => {
        const options = createBasicCallOptions();
        const mockUnprovenCallTxData = createFailedTxData();
        const mockFailedTxData = createMockFinalizedTxData(FailEntirely);

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

        await expect(withContractScopedTransaction(mockProviders, async (txCtx) => {
          await submitCallTx(mockProviders, options, txCtx);
        })).rejects.toThrow(TxFailedError);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('should include failure data and circuit ID in TxFailedError', async () => {
        const circuitId = 'testCircuit' as AnyProvableCircuitId;
        const options = createBasicCallOptions({ circuitId });
        const mockUnprovenCallTxData = createFailedTxData();
        const mockFailedTxData = createMockFinalizedTxData(FailEntirely);

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

        try {
          await submitCallTx(mockProviders, options);
          expect.fail('Expected TxFailedError to be thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(TxFailedError);
          expect((error as TxFailedError).record).toEqual(mockFailedTxData);
          expect((error as TxFailedError).circuitId).toEqual(circuitId);
          expect((error as TxFailedError).operation).toBe('call');
          expect((error as TxFailedError).code).toBe('MIDNIGHT_JS_C_TX_FAILED');
          expect('contractAddress' in (error as TxFailedError)).toBe(false);
        }
      });

      it('should throw TxFailedError when transaction fails with FailFallible', async () => {
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });
        const mockUnprovenCallTxData = createFailedTxData();
        const mockFailedTxData = createMockFinalizedTxData(FailFallible);

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

        const error = await submitCallTx(mockProviders, options).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(TxFailedError);
        expect((error as TxFailedError).privateState).toEqual(mockUnprovenCallTxData.private.nextPrivateState);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('hands back the private state after the last call of a FailFallible scope, and stores none', async () => {
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });
        const base = createFailedTxData();
        const first = { ...base, private: { ...base.private, nextPrivateState: { step: 'first' } } };
        const second = { ...base, private: { ...base.private, nextPrivateState: { step: 'second' } } };
        vi.mocked(submitLedger9Payload).mockResolvedValue(createMockFinalizedTxData(FailFallible));

        const error = await withContractScopedTransaction(mockProviders, async (txCtx) => {
          vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(first);
          await submitCallTx(mockProviders, options, txCtx);
          vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(second);
          await submitCallTx(mockProviders, options, txCtx);
        }).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(TxFailedError);
        expect((error as TxFailedError).privateState).toBe(second.private.nextPrivateState);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('should throw TxFailedError when scoped transaction fails with FailFallible', async () => {
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });
        const mockUnprovenCallTxData = createFailedTxData();
        const mockFailedTxData = createMockFinalizedTxData(FailFallible);

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

        const error = await withContractScopedTransaction(mockProviders, async (txCtx) => {
          await submitCallTx(mockProviders, options, txCtx);
        }).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(TxFailedError);
        expect((error as TxFailedError).privateState).toEqual(mockUnprovenCallTxData.private.nextPrivateState);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('should expose FailFallible status in TxFailedError record', async () => {
        const circuitId = 'testCircuit' as AnyProvableCircuitId;
        const options = createBasicCallOptions({ circuitId });
        const mockUnprovenCallTxData = createFailedTxData();
        const mockFailedTxData = createMockFinalizedTxData(FailFallible);

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

        try {
          await submitCallTx(mockProviders, options);
          expect.fail('Expected TxFailedError to be thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(TxFailedError);
          const callError = error as TxFailedError;
          expect(callError.record.status).toBe(FailFallible);
          expect(callError.record).toEqual(mockFailedTxData);
          expect(callError.circuitId).toEqual(circuitId);
        }
      });

      it('should preserve segmentStatusMap in TxFailedError for FailFallible', async () => {
        const circuitId = 'testCircuit' as AnyProvableCircuitId;
        const options = createBasicCallOptions({ circuitId });
        const mockUnprovenCallTxData = createFailedTxData();
        const segmentStatusMap = new Map([
          [0, SegmentSuccess],
          [1, SegmentFail]
        ]);
        const mockFailedTxData: Ledger9FinalizedTxData = {
          ...createMockFinalizedTxData(FailFallible),
          segmentStatusMap
        };

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

        try {
          await submitCallTx(mockProviders, options);
          expect.fail('Expected TxFailedError to be thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(TxFailedError);
          const callError = error as TxFailedError;
          expect(callError.record.segmentStatusMap).toBeDefined();
          expect(callError.record.segmentStatusMap!.get(0)).toBe(SegmentSuccess);
          expect(callError.record.segmentStatusMap!.get(1)).toBe(SegmentFail);
        }
      });
    });

    describe('validation checks', () => {
      it('should validate contract address', async () => {
        const options = createBasicCallOptions({ contractAddress: 'invalid-address' as ContractAddress });

        await expect(submitCallTx(mockProviders, options)).rejects.toThrow();
      });

      it('should validate circuit exists in contract', async () => {
        const options = createBasicCallOptions({ circuitId: 'nonExistentCircuit' as AnyProvableCircuitId });

        await expect(submitCallTx(mockProviders, options)).rejects.toMatchObject({
          name: 'InvalidArgumentError',
          code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
          message: "Circuit 'nonExistentCircuit' is undefined"
        });
      });
    });

    describe('error propagation', () => {
      it('should propagate errors from createLedger9UnprovenCallTx', async () => {
        const options = createBasicCallOptions();
        const createError = new Error('Failed to create unproven call tx');
        vi.mocked(createLedger9UnprovenCallTx).mockRejectedValue(createError);

        await expect(submitCallTx(mockProviders, options)).rejects.toThrow('Failed to create unproven call tx');
        expect(submitLedger9Payload).not.toHaveBeenCalled();
      });

      it('should propagate errors from submitTx', async () => {
        const options = createBasicCallOptions();
        const mockUnprovenCallTxData = createFailedTxData();
        const submitError = new Error('Network error during submission');

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockRejectedValue(submitError);

        await expect(submitCallTx(mockProviders, options)).rejects.toThrow('Network error during submission');
      });

      it('should propagate a rejected private state write', async () => {
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });
        const stateError = new Error('Failed to set private state');

        const mockUnprovenCallTxData = createMockUnprovenCallTxData();
        const mockFinalizedTxData = createMockFinalizedTxData();

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFinalizedTxData);
        contractStatesOf(mockProviders.privateStateProvider).set = vi.fn().mockRejectedValue(stateError);

        await expect(submitCallTx(mockProviders, options)).rejects.toThrow('Failed to set private state');
      });
    });

    describe('edge cases', () => {
      it('should handle empty new coins array', async () => {
        const options = createBasicCallOptions();
        const mockFinalizedTxData = createMockFinalizedTxData();

        const mockUnprovenCallTxData = createMockUnprovenCallTxData({
          private: {
            newCoins: [],
            input: {} as AlignedValue,
            output: {} as AlignedValue,
            privateTranscriptOutputs: [] as AlignedValue[],
            result: vi.fn(),
            nextZswapLocalState: mockZswapLocalState,
            nextPrivateState: { state: 'test' },
            unprovenTx: mockUnprovenTx
          }
        });
        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9Payload).mockResolvedValue(mockFinalizedTxData);

        const result = await submitCallTx(mockProviders, options);

        expect(submitLedger9Payload).toHaveBeenCalledWith(mockProviders, {
          unprovenTx: mockUnprovenCallTxData.private.unprovenTx,
          circuitId: 'testCircuit'
        });
        expect(result).toEqual({
          era: 'v9',
          circuitId: 'testCircuit',
          calls: mockUnprovenCallTxData.calls,
          private: mockUnprovenCallTxData.private,
          public: { ...mockUnprovenCallTxData.public, ...mockFinalizedTxData }
        });
      });

      it('should handle undefined next private state with private state ID', async () => {
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });

        const mockUnprovenCallTxData = createMockUnprovenCallTxData({
          private: {
            nextPrivateState: undefined,
            input: {} as AlignedValue,
            output: {} as AlignedValue,
            privateTranscriptOutputs: [] as AlignedValue[],
            result: vi.fn(),
            nextZswapLocalState: mockZswapLocalState,
            unprovenTx: mockUnprovenTx,
            newCoins: [mockCoinInfo]
          }
        });
        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);

        await submitCallTx(mockProviders, options);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).toHaveBeenCalledWith(mockPrivateStateId, undefined);
      });

      it('should handle call without arguments', async () => {
        const options = createBasicCallOptions();
        const { mockUnprovenCallTxData, mockFinalizedTxData } = setupSuccessfulMocks();

        const result = await submitCallTx(mockProviders, options);

        expect(createLedger9UnprovenCallTx).toHaveBeenCalledWith(mockProviders, options, expect.anything());
        verifySuccessfulCall(mockUnprovenCallTxData, mockFinalizedTxData, result, options);
      });
    });
  });

  describe('submitCallTxAsync', () => {
    describe('successful async submission', () => {
      it('should submit transaction and return txId with call data without waiting', async () => {
        const options = createBasicCallOptions();
        const mockUnprovenCallTxData = createMockUnprovenCallTxData();
        const mockTxId = 'test-tx-id-123';

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9PayloadAsync).mockResolvedValue(mockTxId);

        const result = await submitCallTxAsync(mockProviders, options);

        expect(createLedger9UnprovenCallTx).toHaveBeenCalledWith(mockProviders, options);
        expect(submitLedger9PayloadAsync).toHaveBeenCalledWith(mockProviders, {
          unprovenTx: mockUnprovenCallTxData.private.unprovenTx,
          circuitId: 'testCircuit'
        });
        expect(result).toEqual({
          era: 'v9',
          circuitId: 'testCircuit',
          txId: mockTxId,
          callTxData: mockUnprovenCallTxData
        });
        // The other side of the published guard: a current-era result is not
        // the ledger 8 variant. Asserted on a result this suite actually produced,
        // so the guard is checked against the era tag the pipeline really set.
        expect(isLedger8Result(result)).toBe(false);
      });

      it('should not update private state during async submission', async () => {
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });
        const mockUnprovenCallTxData = createMockUnprovenCallTxData();
        const mockTxId = 'test-tx-id-456';

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9PayloadAsync).mockResolvedValue(mockTxId);

        await submitCallTxAsync(mockProviders, options);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });
    });

    it('submits a ledger 9 execution through the ledger 10 async submitter after the fork', async () => {
      const call = createMockUnprovenCallTxData();
      const unprovenTx = handles.v10.Unproven();
      vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue({ ...call, private: { ...call.private, unprovenTx } });
      vi.mocked(submitLedger10PayloadAsync).mockResolvedValue('after-fork');

      const result = await submitCallTxAsync(mockProviders, createBasicCallOptions());

      expect(result.era).toBe('v9');
      expect(result.txId).toBe('after-fork');
      expect(result.callTxData.private.unprovenTx).toBe(unprovenTx);
      expect(submitLedger10PayloadAsync).toHaveBeenCalledWith(mockProviders, { unprovenTx, circuitId: 'testCircuit' });
      expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
    });

    describe('ledger 10 contracts', () => {
      // The on-chain runtime line is the only thing that separates the eras: compactc 0.38 declares
      // `runtime-version 0.23.0` for both.
      const declareLedger10Artifacts = (): void => {
        mockProviders.zkConfigProvider.getArtifactOnchainRuntimeVersion = vi.fn().mockResolvedValue('5.0');
      };

      it('routes an async call to the ledger 10 builder and the ledger 10 submitter', async () => {
        declareLedger10Artifacts();
        const options = createBasicCallOptions();
        const mockUnprovenCallTxData = createMockUnprovenCallTxData();
        const mockTxId = 'ledger10-tx-id';
        vi.mocked(createLedger10UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData as never);
        vi.mocked(submitLedger10PayloadAsync).mockResolvedValue(mockTxId);

        const result = await submitCallTxAsync(mockProviders, options);

        expect(result).toEqual({
          era: 'v10',
          circuitId: 'testCircuit',
          txId: mockTxId,
          callTxData: mockUnprovenCallTxData
        });
        // The ledger 9 pair is NOT reached: routing to it would compose the call against the wrong
        // ledger, which is the failure this branch exists to prevent.
        expect(createLedger9UnprovenCallTx).not.toHaveBeenCalled();
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      });

      it('submits the handle the ledger 10 builder produced, through the ledger 10 submitter', async () => {
        declareLedger10Artifacts();
        const options = createBasicCallOptions();
        const mockUnprovenCallTxData = createMockUnprovenCallTxData();
        vi.mocked(createLedger10UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData as never);
        vi.mocked(submitLedger10PayloadAsync).mockResolvedValue('ledger10-tx-id');

        await submitCallTxAsync(mockProviders, options);

        expect(submitLedger10PayloadAsync).toHaveBeenCalledWith(mockProviders, {
          unprovenTx: mockUnprovenCallTxData.private.unprovenTx,
          circuitId: 'testCircuit'
        });
      });

      it('accepts a provider set that declares no contractModuleProvider at all', async () => {
        declareLedger10Artifacts();
        vi.mocked(createLedger10UnprovenCallTx).mockResolvedValue(createMockUnprovenCallTxData() as never);
        vi.mocked(submitLedger10PayloadAsync).mockResolvedValue('ledger10-tx-id');

        await expect(
          submitCallTxAsync({ ...mockProviders, contractModuleProvider: undefined }, createBasicCallOptions())
        ).resolves.toMatchObject({ era: 'v10' });
      });

      const buildLedger10Call = () => {
        declareLedger10Artifacts();
        const call = createMockUnprovenCallTxData();
        const nextContractState = StateValue10.newNull();
        const privateData = { ...call.private, unprovenTx: handles.v10.Unproven() };
        vi.mocked(createLedger10UnprovenCallTx).mockResolvedValue({
          era: 'v10',
          public: { ...call.public, nextContractState, nextContractStateEncoded: nextContractState.encode() },
          private: privateData,
          calls: []
        });
        return privateData;
      };

      it('passes the configured module provider from callTx to the ledger 10 builder', async () => {
        buildLedger10Call();
        vi.mocked(submitLedger10Payload).mockResolvedValue(createMockLedger10FinalizedTxData());
        const contractModuleProvider: ContractModuleProvider10 = { resolve: vi.fn() };
        const providers = { ...mockProviders, contractModuleProvider };
        const callTx = createCircuitCallTxInterface(providers, mockCompiledContract, mockContractAddress, undefined);

        const testCircuit: () => Promise<unknown> = callTx.testCircuit;
        await expect(testCircuit()).resolves.toMatchObject({ era: 'v10' });

        expect(vi.mocked(createLedger10UnprovenCallTx).mock.calls[0]![0].contractModuleProvider).toBe(contractModuleProvider);
      });

      it('passes the configured module provider through async submission', async () => {
        buildLedger10Call();
        vi.mocked(submitLedger10PayloadAsync).mockResolvedValue('ledger10-tx-id');
        const contractModuleProvider: ContractModuleProvider10 = { resolve: vi.fn() };
        const providers = { ...mockProviders, contractModuleProvider };

        await expect(submitCallTxAsync(providers, createBasicCallOptions())).resolves.toMatchObject({ era: 'v10' });

        expect(vi.mocked(createLedger10UnprovenCallTx).mock.calls[0]![0].contractModuleProvider).toBe(contractModuleProvider);
      });

      it('saves the next private state once a ledger 10 call succeeds', async () => {
        const { nextPrivateState } = buildLedger10Call();
        vi.mocked(submitLedger10Payload).mockResolvedValue(createMockLedger10FinalizedTxData());

        await submitCallTx(mockProviders, createBasicCallOptions({ privateStateId: mockPrivateStateId }));

        expect(contractStatesOf(mockProviders.privateStateProvider).set).toHaveBeenCalledExactlyOnceWith(
          mockPrivateStateId, nextPrivateState
        );
      });

      it.each([FailEntirely, FailFallible])('throws and stores nothing on ledger 10 status %s', async (status) => {
        buildLedger10Call();
        vi.mocked(submitLedger10Payload).mockResolvedValue(createMockLedger10FinalizedTxData(status));

        await expect(submitCallTx(mockProviders, createBasicCallOptions({ privateStateId: mockPrivateStateId })))
          .rejects.toThrow(TxFailedError);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('serves the finalizing submitCallTx, through the ledger 10 builder and submitter', async () => {
        buildLedger10Call();
        vi.mocked(submitLedger10Payload).mockResolvedValue(createMockLedger10FinalizedTxData());

        const result = await submitCallTx(mockProviders, createBasicCallOptions());

        expect(createLedger10UnprovenCallTx).toHaveBeenCalledTimes(1);
        expect(submitLedger10Payload).toHaveBeenCalledTimes(1);
        expect(result).toMatchObject({ era: 'v10', circuitId: 'testCircuit' });
        // The ledger 9 scope is NOT entered: a v10 artifact yields v2-runtime objects a ledger 9
        // execution cannot take, so routing it there would be the misroute this branch prevents.
        expect(createLedger9UnprovenCallTx).not.toHaveBeenCalled();
      });

      // Batching several ledger 10 calls is #1871; a context handed in is refused by name rather
      // than ignored, which would submit the call on its own without saying so.
      it('refuses a scope context for a ledger 10 contract rather than silently ignoring it', async () => {
        declareLedger10Artifacts();

        await expect(
          submitCallTx(mockProviders, createBasicCallOptions(), {} as never)
        ).rejects.toMatchObject({
          name: 'InvalidArgumentError',
          message: expect.stringContaining('1871') as unknown as string
        });
      });
    });

    describe('configuration validation', () => {
      it('should throw IncompleteCallTxPrivateStateConfig when privateStateId provided without privateStateProvider', async () => {
        const { privateStateProvider: _omitted, ...providersWithoutPrivateState } = mockProviders;
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });

        await expect(submitCallTxAsync(providersWithoutPrivateState, options)).rejects.toThrow(
          IncompleteCallTxPrivateStateConfig
        );

        expect(createLedger9UnprovenCallTx).not.toHaveBeenCalled();
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      });

      it('refuses a privateStateId given as undefined before it builds anything', async () => {
        const options = createBasicCallOptions({ privateStateId: undefined });

        await expect(submitCallTxAsync(mockProviders, options)).rejects.toMatchObject({
          name: 'InvalidArgumentError',
          code: COMMON_ERROR_CODES.INVALID_ARGUMENT
        });

        expect(createLedger9UnprovenCallTx).not.toHaveBeenCalled();
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('should accept privateStateProvider without privateStateId', async () => {
        const options = createBasicCallOptions();
        const mockUnprovenCallTxData = createMockUnprovenCallTxData();
        const mockTxId = 'test-tx-id-789';

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9PayloadAsync).mockResolvedValue(mockTxId);

        await submitCallTxAsync(mockProviders, options);

        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });
    });

    describe('validation checks', () => {
      it('should validate contract address', async () => {
        const options = createBasicCallOptions({ contractAddress: 'invalid-address' as ContractAddress });

        await expect(submitCallTxAsync(mockProviders, options)).rejects.toThrow();
      });

      it('should validate circuit exists in contract', async () => {
        const options = createBasicCallOptions({ circuitId: 'nonExistentCircuit' as AnyProvableCircuitId });

        await expect(submitCallTxAsync(mockProviders, options)).rejects.toMatchObject({
          name: 'InvalidArgumentError',
          code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
          message: "Circuit 'nonExistentCircuit' is undefined"
        });
      });
    });

    describe('error propagation', () => {
      it('should propagate errors from createLedger9UnprovenCallTx', async () => {
        const options = createBasicCallOptions();
        const createError = new Error('Failed to create unproven call tx');
        vi.mocked(createLedger9UnprovenCallTx).mockRejectedValue(createError);

        await expect(submitCallTxAsync(mockProviders, options)).rejects.toThrow('Failed to create unproven call tx');
        expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      });

      it('should propagate errors from submitTxAsync', async () => {
        const options = createBasicCallOptions();
        const mockUnprovenCallTxData = createMockUnprovenCallTxData();
        const submitError = new Error('Network error during submission');

        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9PayloadAsync).mockRejectedValue(submitError);

        await expect(submitCallTxAsync(mockProviders, options)).rejects.toThrow('Network error during submission');
      });
    });

    describe('edge cases', () => {
      it('should handle empty new coins array', async () => {
        const options = createBasicCallOptions();
        const mockTxId = 'test-tx-id-empty-coins';

        const mockUnprovenCallTxData = createMockUnprovenCallTxData({
          private: {
            newCoins: [],
            input: {} as AlignedValue,
            output: {} as AlignedValue,
            privateTranscriptOutputs: [] as AlignedValue[],
            result: vi.fn(),
            nextZswapLocalState: mockZswapLocalState,
            nextPrivateState: { state: 'test' },
            unprovenTx: mockUnprovenTx
          }
        });
        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9PayloadAsync).mockResolvedValue(mockTxId);

        const result = await submitCallTxAsync(mockProviders, options);

        expect(submitLedger9PayloadAsync).toHaveBeenCalledWith(mockProviders, {
          unprovenTx: mockUnprovenCallTxData.private.unprovenTx,
          circuitId: 'testCircuit'
        });
        expect(result.txId).toBe(mockTxId);
        expect(result.callTxData).toEqual(mockUnprovenCallTxData);
      });

      it('should return sufficient data for caller to detect and handle FailFallible after manual finalization', async () => {
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });
        const mockTxId = 'test-tx-id-fail-fallible';
        const nextPrivateState = { state: 'should-not-persist' } as AnyPrivateState;

        const mockUnprovenCallTxData = createMockUnprovenCallTxData({
          private: {
            nextPrivateState,
            input: {} as AlignedValue,
            output: {} as AlignedValue,
            privateTranscriptOutputs: [] as AlignedValue[],
            result: vi.fn(),
            nextZswapLocalState: mockZswapLocalState,
            unprovenTx: mockUnprovenTx,
            newCoins: [mockCoinInfo]
          }
        });
        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9PayloadAsync).mockResolvedValue(mockTxId);

        const { txId, callTxData } = await submitCallTxAsync(mockProviders, options);

        const mockFailFallibleFinalization = createMockFinalizedTxData(FailFallible);
        vi.mocked(mockProviders.publicDataProvider.watchForTxData).mockResolvedValue(mockFailFallibleFinalization);
        const finalizedData = await mockProviders.publicDataProvider.watchForTxData(txId);

        expect(finalizedData.status).toBe(FailFallible);
        expect(callTxData.private.nextPrivateState).toEqual(nextPrivateState);
        expect(contractStatesOf(mockProviders.privateStateProvider).set).not.toHaveBeenCalled();
      });

      it('should return callTxData with all private state information', async () => {
        const options = createBasicCallOptions({ privateStateId: mockPrivateStateId });
        const mockTxId = 'test-tx-id-full-data';
        const nextPrivateState = { complexState: 'data' } as AnyPrivateState;

        const mockUnprovenCallTxData = createMockUnprovenCallTxData({
          private: {
            nextPrivateState,
            input: {} as AlignedValue,
            output: {} as AlignedValue,
            privateTranscriptOutputs: [] as AlignedValue[],
            result: vi.fn(),
            nextZswapLocalState: mockZswapLocalState,
            unprovenTx: mockUnprovenTx,
            newCoins: [mockCoinInfo]
          }
        });
        vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
        vi.mocked(submitLedger9PayloadAsync).mockResolvedValue(mockTxId);

        const result = await submitCallTxAsync(mockProviders, options);

        expect(result.callTxData.private.nextPrivateState).toEqual(nextPrivateState);
        expect(result.callTxData).toEqual(mockUnprovenCallTxData);
      });
    });
  });

  describe('FailFallible with unshielded outputs', () => {
    it('should preserve guaranteed unshielded outputs in Ledger9FinalizedTxData when fallible portion fails', async () => {
      const options = createBasicCallOptions();
      const mockUnprovenCallTxData = createMockUnprovenCallTxData();
      const guaranteedUnshieldedOutputs = {
        created: [
          { owner: createMockContractAddress(), tokenType: 'night-token' as RawTokenType, intentHash: 'intent-1' as IntentHash, value: 100n },
          { owner: createMockContractAddress(), tokenType: 'night-token' as RawTokenType, intentHash: 'intent-2' as IntentHash, value: 50n }
        ],
        spent: [
          { owner: createMockContractAddress(), tokenType: 'night-token' as RawTokenType, intentHash: 'intent-3' as IntentHash, value: 200n }
        ]
      };
      const segmentStatusMap = new Map([
        [0, SegmentSuccess],
        [1, SegmentFail]
      ]);
      const mockFailedTxData: Ledger9FinalizedTxData = {
        ...createMockFinalizedTxData(FailFallible),
        segmentStatusMap,
        unshielded: guaranteedUnshieldedOutputs
      };

      vi.mocked(createLedger9UnprovenCallTx).mockResolvedValue(mockUnprovenCallTxData);
      vi.mocked(submitLedger9Payload).mockResolvedValue(mockFailedTxData);

      try {
        await submitCallTx(mockProviders, options);
        expect.fail('Expected TxFailedError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(TxFailedError);
        const finalizedTxData = (error as TxFailedError).record;
        expect(finalizedTxData.status).toBe(FailFallible);
        expect(finalizedTxData.unshielded.created).toHaveLength(2);
        expect(finalizedTxData.unshielded.created[0].value).toBe(100n);
        expect(finalizedTxData.unshielded.created[1].value).toBe(50n);
        expect(finalizedTxData.unshielded.spent).toHaveLength(1);
        expect(finalizedTxData.unshielded.spent[0].value).toBe(200n);
        expect(finalizedTxData.segmentStatusMap!.get(0)).toBe(SegmentSuccess);
        expect(finalizedTxData.segmentStatusMap!.get(1)).toBe(SegmentFail);
      }
    });
  });
});
