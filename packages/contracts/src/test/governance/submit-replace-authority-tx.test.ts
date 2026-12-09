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

import { COMMON_ERROR_CODES, InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import type * as MidnightJsUtils from '@midnightntwrk/midnight-js-utils';
import { CONTRACTS_ERROR_CODES } from '@midnightntwrk/midnight-js-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Ledger9NotStoredError, Ledger9UnconfirmedError } from '../../errors';
import { submitReplaceAuthorityTx } from '../../governance/submit-replace-authority-tx';
import { createUnprovenReplaceAuthorityTx } from '../../governance/unproven-tx';
import { submitLedger9PayloadAsync, watchLedger9Payload } from '../../submit-tx';
import {
  contractStateReadStub,
  createMockCoinPublicKey,
  createMockCompiledContract,
  createMockContractAddress,
  createMockContractState,
  createMockFinalizedTxData,
  createMockProviders,
  createMockSigningKey,
  createMockUnprovenTx} from '../test-mocks';

vi.mock('../../submit-tx');
vi.mock('../../governance/unproven-tx');

// The framework decodes a read with its own runtime; these stand in for the decoded objects.
const decode = vi.hoisted(() => ({
  deserializeLedger9CompactContractState: vi.fn(),
  deserializeLedger9ZswapChainState: vi.fn(),
  deserializeLedger9Parameters: vi.fn()
}));

vi.mock('@midnightntwrk/midnight-js-utils', async (importOriginal) => ({
  ...(await importOriginal<typeof MidnightJsUtils>()),
  ...decode
}));

const servingLedger9 = (state: unknown) => {
  decode.deserializeLedger9CompactContractState.mockReturnValue(state);
  return vi.fn().mockResolvedValue(contractStateReadStub('v9'));
};

describe('submitReplaceAuthorityTx', () => {
  let mockProviders: ReturnType<typeof createMockProviders>;
  let mockCompiledContract: ReturnType<typeof createMockCompiledContract>;
  let mockContractAddress: ReturnType<typeof createMockContractAddress>;
  let mockContractState: ReturnType<typeof createMockContractState>;
  let mockCoinPublicKey: ReturnType<typeof createMockCoinPublicKey>;
  let mockCurrentAuthority: ReturnType<typeof createMockSigningKey>;
  let mockNewAuthority: ReturnType<typeof createMockSigningKey>;
  let mockUnprovenTx: Promise<ReturnType<typeof createMockUnprovenTx>>;

  beforeEach(() => {
    vi.clearAllMocks();

    mockProviders = createMockProviders();
    mockCompiledContract = createMockCompiledContract();
    mockContractAddress = createMockContractAddress();
    mockContractState = createMockContractState();
    mockCoinPublicKey = createMockCoinPublicKey();
    mockCurrentAuthority = createMockSigningKey();
    mockNewAuthority = createMockSigningKey();
    mockUnprovenTx = Promise.resolve(createMockUnprovenTx());
    vi.mocked(submitLedger9PayloadAsync).mockResolvedValue('tx-id');
    vi.mocked(watchLedger9Payload).mockResolvedValue(createMockFinalizedTxData());
  });

  it('refuses an invalid config before reading the artifact era or chain state', async () => {
    const providers = { ...mockProviders, config: { networkId: 'undeployed', ttlSeconds: 0 } };

    await expect(
      submitReplaceAuthorityTx(providers, mockCompiledContract, mockContractAddress)(mockNewAuthority)
    ).rejects.toThrow(InvalidArgumentError);
    expect(providers.publicDataProvider.queryContractState).not.toHaveBeenCalled();
    expect(providers.zkConfigProvider.getArtifactRuntimeVersion).not.toHaveBeenCalled();
  });

  it('reads the artifact era on each call of the returned function, never when building it', async () => {
    mockProviders.publicDataProvider.queryContractState = servingLedger9(mockContractState);
    mockProviders.privateStateProvider.getSigningKey = vi.fn().mockResolvedValue(mockCurrentAuthority);
    vi.mocked(createUnprovenReplaceAuthorityTx).mockReturnValue(mockUnprovenTx);
    vi.mocked(watchLedger9Payload).mockResolvedValue(createMockFinalizedTxData());

    const replaceAuthorityFn = submitReplaceAuthorityTx(mockProviders, mockCompiledContract, mockContractAddress);
    const readsAfterBuild = vi.mocked(mockProviders.zkConfigProvider.getArtifactRuntimeVersion).mock.calls.length;
    await replaceAuthorityFn(mockNewAuthority);
    await replaceAuthorityFn(mockNewAuthority);

    expect(readsAfterBuild).toBe(0);
    expect(mockProviders.publicDataProvider.queryContractState).toHaveBeenCalledTimes(2);
    expect(mockProviders.zkConfigProvider.getArtifactRuntimeVersion).toHaveBeenCalledTimes(2);
  });

  describe('happy path', () => {
    it('should successfully submit replace authority transaction and update signing key', async () => {
      const mockFinalizedTxData = createMockFinalizedTxData();

      mockProviders.publicDataProvider.queryContractState = servingLedger9(mockContractState);
      mockProviders.privateStateProvider.getSigningKey = vi.fn().mockResolvedValue(mockCurrentAuthority);
      mockProviders.privateStateProvider.setSigningKey = vi.fn().mockResolvedValue(undefined);
      mockProviders.walletProvider.getCoinPublicKey = vi.fn().mockReturnValue(mockCoinPublicKey);

      vi.mocked(createUnprovenReplaceAuthorityTx).mockReturnValue(mockUnprovenTx);
      vi.mocked(watchLedger9Payload).mockResolvedValue(mockFinalizedTxData);

      const replaceAuthorityFn = submitReplaceAuthorityTx(mockProviders, mockCompiledContract, mockContractAddress);
      const result = await replaceAuthorityFn(mockNewAuthority);

      expect(mockProviders.publicDataProvider.queryContractState).toHaveBeenCalledWith(mockContractAddress);
      expect(mockProviders.privateStateProvider.getSigningKey).toHaveBeenCalledWith(mockContractAddress);
      expect(createUnprovenReplaceAuthorityTx).toHaveBeenCalledWith(
        mockProviders.zkConfigProvider,
        mockCompiledContract,
        mockContractAddress,
        mockNewAuthority,
        mockContractState,
        mockCurrentAuthority,
        mockCoinPublicKey,
        mockProviders.config
      );
      expect(submitLedger9PayloadAsync).toHaveBeenCalledWith(mockProviders, { unprovenTx: await mockUnprovenTx }, expect.any(Function));
      expect(mockProviders.privateStateProvider.setSigningKey).toHaveBeenCalledWith(mockContractAddress, mockNewAuthority);
      expect(result).toEqual({ era: 'v9', public: mockFinalizedTxData });
    });
  });

  describe('error scenarios', () => {
    it('refuses an address with no contract state as ContractNotFoundError', async () => {
      mockProviders.publicDataProvider.queryContractState = vi.fn().mockResolvedValue(null);

      await expect(
        submitReplaceAuthorityTx(mockProviders, mockCompiledContract, mockContractAddress)(mockNewAuthority)
      ).rejects.toMatchObject({
        name: 'ContractNotFoundError',
        code: CONTRACTS_ERROR_CODES.CONTRACT_NOT_FOUND,
        message: `No contract state found on chain for contract address '${mockContractAddress}'`
      });
      expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
    });

    it('refuses a contract this caller holds no signing key for as InvalidArgumentError', async () => {
      mockProviders.publicDataProvider.queryContractState = servingLedger9(mockContractState);
      mockProviders.privateStateProvider.getSigningKey = vi.fn().mockResolvedValue(undefined);

      await expect(
        submitReplaceAuthorityTx(mockProviders, mockCompiledContract, mockContractAddress)(mockNewAuthority)
      ).rejects.toMatchObject({
        name: 'InvalidArgumentError',
        code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
        message: `Signing key for contract address '${mockContractAddress}' not found`
      });
      expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
    });

    it('submits and stores nothing when the transaction cannot be built for the new key', async () => {
      const cause = new Error('unusable new authority');
      mockProviders.publicDataProvider.queryContractState = servingLedger9(mockContractState);
      mockProviders.privateStateProvider.getSigningKey = vi.fn().mockResolvedValue(mockCurrentAuthority);
      mockProviders.privateStateProvider.setSigningKey = vi.fn().mockResolvedValue(undefined);
      vi.mocked(createUnprovenReplaceAuthorityTx).mockRejectedValue(cause);

      await expect(
        submitReplaceAuthorityTx(mockProviders, mockCompiledContract, mockContractAddress)(mockNewAuthority)
      ).rejects.toBe(cause);
      expect(submitLedger9PayloadAsync).not.toHaveBeenCalled();
      expect(mockProviders.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    });

    it('should throw TxFailedError when transaction fails', async () => {
      const { TxFailedError } = await import('../../errors');
      const { FailEntirely } = await import('@midnightntwrk/midnight-js-types');

      const failedTxData = createMockFinalizedTxData(FailEntirely);

      mockProviders.publicDataProvider.queryContractState = servingLedger9(mockContractState);
      mockProviders.privateStateProvider.getSigningKey = vi.fn().mockResolvedValue(mockCurrentAuthority);
      mockProviders.privateStateProvider.setSigningKey = vi.fn().mockResolvedValue(undefined);

      vi.mocked(createUnprovenReplaceAuthorityTx).mockReturnValue(mockUnprovenTx);
      vi.mocked(watchLedger9Payload).mockResolvedValue(failedTxData);

      const replaceAuthorityFn = submitReplaceAuthorityTx(mockProviders, mockCompiledContract, mockContractAddress);

      const failure = await replaceAuthorityFn(mockNewAuthority).catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(TxFailedError);
      expect(failure).toMatchObject({
        operation: 'replace-authority',
        code: 'MIDNIGHT_JS_C_TX_FAILED',
        contractAddress: mockContractAddress,
        record: failedTxData
      });
      expect((failure as InstanceType<typeof TxFailedError>).signingKey).toBe(mockNewAuthority);
      expect((failure as Error).message).not.toContain(mockNewAuthority.value);
      expect(mockProviders.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    });
  });

  describe('after submission', () => {
    beforeEach(() => {
      mockProviders.publicDataProvider.queryContractState = servingLedger9(mockContractState);
      mockProviders.privateStateProvider.getSigningKey = vi.fn().mockResolvedValue(mockCurrentAuthority);
      vi.mocked(createUnprovenReplaceAuthorityTx).mockReturnValue(mockUnprovenTx);
    });

    it('hands back the new key, unstored, when the wait for the record fails', async () => {
      const cause = new Error('indexer timeout');
      vi.mocked(watchLedger9Payload).mockRejectedValue(cause);

      const failure = await submitReplaceAuthorityTx(mockProviders, mockCompiledContract, mockContractAddress)(
        mockNewAuthority
      ).catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Ledger9UnconfirmedError);
      expect(failure).toMatchObject({ operation: 'replace-authority', contractAddress: mockContractAddress, cause });
      expect((failure as Ledger9UnconfirmedError).signingKey).toBe(mockNewAuthority);
      expect(mockProviders.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    });

    it('hands back the new key when the store refuses it after the replacement landed', async () => {
      const cause = new Error('Failed to set signing key');
      vi.mocked(watchLedger9Payload).mockResolvedValue(createMockFinalizedTxData());
      mockProviders.privateStateProvider.setSigningKey = vi.fn().mockRejectedValue(cause);

      const failure = await submitReplaceAuthorityTx(mockProviders, mockCompiledContract, mockContractAddress)(
        mockNewAuthority
      ).catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Ledger9NotStoredError);
      expect(failure).toMatchObject({ operation: 'replace-authority', stage: 'signing-key', cause });
      expect((failure as Ledger9NotStoredError).signingKey).toBe(mockNewAuthority);
    });
  });
});
