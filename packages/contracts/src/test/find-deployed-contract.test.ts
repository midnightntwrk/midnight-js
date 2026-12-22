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

import { InvalidArgumentError, PROTOCOL_ERROR_CODES, UnknownLedgerEraError } from '@midnightntwrk/midnight-js-protocol/errors';
import { type Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { ContractOperation, type SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type * as midnightJsTypes from '@midnightntwrk/midnight-js-types';
import type { VerifierKey } from '@midnightntwrk/midnight-js-types';
import type * as MidnightJsUtils from '@midnightntwrk/midnight-js-utils';
import { CONTRACTS_ERROR_CODES, hasErrorCode } from '@midnightntwrk/midnight-js-utils';
import { assert, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ContractNotFoundError,
  ContractTypeError,
  EraInvariantViolationError,
  EraMismatchError,
  PrivateStateNotFoundError,
  StoredSigningKeyConflictError
} from '../errors';
import { findDeployedContract, type Ledger9FoundContract, type Ledger10FoundContract } from '../find-deployed-contract';
import { toStoredLedger8SigningKey } from '../internal/ledger8-signing-key';
import {
  contractStateAndParametersReadStub,
  contractStateReadStub,
  contractStatesOf,
  createDefaultCircuit,
  createMockCompiledContract,
  createMockContractAddress,
  createMockContractState,
  createMockFinalizedTxData,
  createMockLedger8FinalizedTxData,
  createMockPrivateStateId,
  createMockProviders,
  createMockSigningKey,
  createMockVerifierKeys,
  separateContractStates
} from './test-mocks';

const builtCallTx = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock('../tx-interfaces', () => ({
  createCircuitCallTxInterface: vi.fn(() => builtCallTx.current)
}));

vi.mock('../governance/tx-interfaces', () => ({
  createCircuitMaintenanceTxInterfaces: vi.fn().mockReturnValue({ maintenance: 'mock-maintenance-interfaces' }),
  createContractMaintenanceTxInterface: vi.fn().mockReturnValue({ contractMaintenance: 'mock-contract-maintenance' })
}));

// The framework decodes the read with its own runtime; the mock contract state stands in for the result.
const deserializeLedger9CompactContractState = vi.hoisted(() => vi.fn());
const deserializeLedger10CompactContractState = vi.hoisted(() => vi.fn());

vi.mock('@midnightntwrk/midnight-js-utils', async (importOriginal) => ({
  ...(await importOriginal<typeof MidnightJsUtils>()),
  deserializeLedger9CompactContractState,
  deserializeLedger10CompactContractState
}));

vi.mock('@midnightntwrk/midnight-js-types', async (importOriginal) => {
  const actual = await importOriginal<typeof midnightJsTypes>();
  return {
    ...actual,
    getProvableCircuitIds: vi.fn().mockReturnValue(['testCircuit'])
  };
});

describe('findDeployedContract', () => {
  let providers: ReturnType<typeof createMockProviders>;
  let contractAddress: ReturnType<typeof createMockContractAddress>;
  let compiledContract: ReturnType<typeof createMockCompiledContract>;
  let finalizedTxData: ReturnType<typeof createMockFinalizedTxData>;
  let contractState: ReturnType<typeof createMockContractState>;
  let verifierKeys: ReturnType<typeof createMockVerifierKeys>;

  const setupCommonMocks = () => {
    vi.mocked(providers.publicDataProvider.watchForDeployTxData).mockResolvedValue(finalizedTxData);
    deserializeLedger9CompactContractState.mockReturnValue(contractState);
    vi.mocked(providers.publicDataProvider.queryDeployContractState).mockResolvedValue(contractStateReadStub('v9'));
    vi.mocked(providers.publicDataProvider.queryContractState).mockResolvedValue(contractStateAndParametersReadStub('v9'));
    vi.mocked(providers.zkConfigProvider.getVerifierKeys).mockResolvedValue(verifierKeys);
  };

  const expectBasicResult = (result: Ledger9FoundContract<Contract.Any> | Ledger10FoundContract<Contract.Any>) => {
    expect(result).toBeDefined();
    // `findDeployedContract` routes on the artifact's era, and this provider set serves ledger 9
    // artifacts. Narrowed here rather than at each call site so the assertions below read as the
    // ledger 9 ones they are.
    assert(result.era === 'v9');
    // IDENTITY, not shape: the handle promises the artifact the caller passed
    // and the address it asked for. A key-set parity gate proves both members
    // exist and cannot tell either from a copy, or from the address the
    // indexer happened to echo back on the deploy record.
    expect(result.compiledContract).toBe(compiledContract);
    expect(result.contractAddress).toBe(contractAddress);
    expect(result.deployTxData).toBeDefined();
    expect(result.deployTxData.public.contractAddress).toBe(contractAddress);
    assert(result.deployTxData.public.era === 'v9');
    expect(result.deployTxData.public.initialContractState.era).toBe('v9');
    expect(result.deployTxData.public.initialContractState.serialize()).toEqual(
      contractStateReadStub('v9').contractState.serialize()
    );
    expect(result.callTx).toBeDefined();
    expect(result.circuitMaintenanceTx).toBeDefined();
    expect(result.contractMaintenanceTx).toBeDefined();
  };

  const expectCommonProviderCalls = () => {
    expect(providers.publicDataProvider.watchForDeployTxData).toHaveBeenCalledWith(contractAddress);
    expect(providers.publicDataProvider.queryDeployContractState).toHaveBeenCalledWith(contractAddress);
    expect(providers.publicDataProvider.queryContractState).toHaveBeenCalledWith(contractAddress);
    expect(providers.zkConfigProvider.getVerifierKeys).toHaveBeenCalledWith(['testCircuit']);
  };

  beforeEach(() => {
    builtCallTx.current = { call: 'mock-call-interface' };
    providers = createMockProviders();
    contractAddress = createMockContractAddress();
    compiledContract = createMockCompiledContract();
    finalizedTxData = createMockFinalizedTxData();
    contractState = createMockContractState();
    verifierKeys = createMockVerifierKeys();

    setupCommonMocks();
  });

  it('finds a ledger 9 deploy when the indexer serves both states as ledger 10', async () => {
    const deploy = contractStateReadStub('v10', 3_000_000);
    const current = contractStateAndParametersReadStub('v10', 3_000_000);
    vi.mocked(providers.publicDataProvider.queryDeployContractState).mockResolvedValue(deploy);
    vi.mocked(providers.publicDataProvider.queryContractState).mockResolvedValue(current);
    deserializeLedger10CompactContractState.mockReturnValue(contractState);

    const found = await findDeployedContract(providers, { compiledContract, contractAddress });

    expect(found.era).toBe('v9');
    expect(found.deployTxData.public.era).toBe('v9');
    expect(found.deployTxData.public.initialContractState.era).toBe('v10');
    expect(found.deployTxData.public.initialContractState.serialize()).toEqual(deploy.contractState.serialize());
    expect(deserializeLedger10CompactContractState).toHaveBeenCalledWith(current.contractState.serialize(), expect.anything());
    expectCommonProviderCalls();
  });

  describe('a deploy record with no readable era tag', () => {
    const rejectionOf = async (): Promise<unknown> =>
      findDeployedContract(providers, { compiledContract, contractAddress }).then(
        () => undefined,
        (error: unknown) => error
      );

    it('rejects an untagged deploy record, the pre-5.0.0 shape', async () => {
      const { era: _dropped, ...untaggedRecord } = finalizedTxData;
      // @ts-expect-error the pre-5.0.0 record carries no version
      vi.mocked(providers.publicDataProvider.watchForDeployTxData).mockResolvedValue(untaggedRecord);

      const rejection = await rejectionOf();

      assert(rejection instanceof UnknownLedgerEraError);
      expect(hasErrorCode(rejection, PROTOCOL_ERROR_CODES.UNKNOWN_LEDGER_ERA)).toBe(true);
      expect(rejection.requestedVersion).toBeUndefined();
    });
  });

  describe('a v9 deploy record whose deploy state is served from the other era', () => {
    it('refuses the attach rather than reporting a v8 state as the v9 initial state', async () => {
      vi.mocked(providers.publicDataProvider.queryDeployContractState).mockResolvedValue(contractStateReadStub('v8'));

      const rejection = await findDeployedContract(providers, { compiledContract, contractAddress }).then(
        () => undefined,
        (error: unknown) => error
      );

      assert(rejection instanceof EraInvariantViolationError);
      expect(rejection.method).toBe('queryDeployContractState');
      expect(rejection.expected).toBe('v9');
      expect(rejection.received).toBe('v8');
      expect(rejection.contractAddress).toBe(contractAddress);
      expect(rejection.message).toContain(contractAddress);
    });
  });

  describe('a v9 deploy record whose deploy state carries no era tag', () => {
    it('rejects the untagged deploy state as the shape of a pre-5.0.0 provider, not as the other era', async () => {
      providers.publicDataProvider.queryDeployContractState = vi.fn().mockResolvedValue(contractState);

      const rejection = await findDeployedContract(providers, { compiledContract, contractAddress }).then(
        () => undefined,
        (error: unknown) => error
      );

      assert(rejection instanceof UnknownLedgerEraError);
      expect(hasErrorCode(rejection, PROTOCOL_ERROR_CODES.UNKNOWN_LEDGER_ERA)).toBe(true);
      expect(rejection.requestedVersion).toBeUndefined();
      expect(rejection.context).toBe('queryDeployContractState');
    });

    it('rejects a deploy state that is not an object with the coded error naming the operation, not a TypeError', async () => {
      providers.publicDataProvider.queryDeployContractState = vi.fn().mockResolvedValue('v9');

      const rejection = await findDeployedContract(providers, { compiledContract, contractAddress }).then(
        () => undefined,
        (error: unknown) => error
      );

      assert(rejection instanceof UnknownLedgerEraError);
      expect(hasErrorCode(rejection, PROTOCOL_ERROR_CODES.UNKNOWN_LEDGER_ERA)).toBe(true);
      expect(rejection.requestedVersion).toBeUndefined();
      expect(rejection.context).toBe('queryDeployContractState');
    });
  });

  describe('a contract deployed before the ledger fork, found with recompiled artifacts', () => {
    const ledger8DeployRecord = createMockLedger8FinalizedTxData();

    beforeEach(() => {
      vi.mocked(providers.publicDataProvider.watchForDeployTxData).mockResolvedValue(ledger8DeployRecord);
      vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(null);
      vi.mocked(providers.privateStateProvider.setSigningKey).mockResolvedValue(undefined);
    });

    it('attaches and reports the deploy record tagged v8 with the contract address', async () => {
      const result = await findDeployedContract(providers, { compiledContract, contractAddress });

      expect(result.contractAddress).toBe(contractAddress);
      expect(result.deployTxData.public.era).toBe('v8');
      expect(result.deployTxData.public.contractAddress).toBe(contractAddress);
      expect(result.deployTxData.public.txId).toBe(ledger8DeployRecord.txId);
      expect(result.callTx).toBeDefined();
      expect(result.circuitMaintenanceTx).toBeDefined();
      expect(result.contractMaintenanceTx).toBeDefined();
    });

    it('reports the deploy-time state as served, as bytes the caller decodes', async () => {
      const deployState = contractStateReadStub('v8');
      vi.mocked(providers.publicDataProvider.queryDeployContractState).mockResolvedValue(deployState);

      const result = await findDeployedContract(providers, { compiledContract, contractAddress });

      assert(result.deployTxData.public.era === 'v8');
      expect(result.deployTxData.public.initialContractState.era).toBe('v8');
      expect(result.deployTxData.public.initialContractState.serialize()).toEqual(deployState.contractState.serialize());
      expect(providers.publicDataProvider.queryDeployContractState).toHaveBeenCalledWith(contractAddress);
      expect(providers.zkConfigProvider.getVerifierKeys).toHaveBeenCalledWith(['testCircuit']);
    });

    it('reports a deploy-time state a later update wrote in the v9 ledger with its own era', async () => {
      vi.mocked(providers.publicDataProvider.queryDeployContractState).mockResolvedValue(contractStateReadStub('v9'));

      const result = await findDeployedContract(providers, { compiledContract, contractAddress });

      assert(result.deployTxData.public.era === 'v8');
      expect(result.deployTxData.public.initialContractState.era).toBe('v9');
    });

    it('samples and stores a signing key when none is stored, exactly as for a current-era deploy', async () => {
      const result = await findDeployedContract(providers, { compiledContract, contractAddress });

      expect(providers.privateStateProvider.setSigningKey).toHaveBeenCalledTimes(1);
      expect(providers.privateStateProvider.setSigningKey).toHaveBeenCalledWith(
        contractAddress,
        result.deployTxData.private.signingKey
      );
    });

    it('keeps the signing key the pre-fork deploy stored and writes none', async () => {
      const storedByPreForkDeploy = toStoredLedger8SigningKey('ab'.repeat(32));
      vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(storedByPreForkDeploy);

      const result = await findDeployedContract(providers, { compiledContract, contractAddress });

      expect(result.deployTxData.private.signingKey).toEqual(storedByPreForkDeploy);
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    });

    it('stores a supplied signing key once and reports it', async () => {
      const signingKey = createMockSigningKey();

      const result = await findDeployedContract(providers, { compiledContract, contractAddress, signingKey });

      expect(result.deployTxData.private.signingKey).toBe(signingKey);
      expect(providers.privateStateProvider.setSigningKey).toHaveBeenCalledTimes(1);
      expect(providers.privateStateProvider.setSigningKey).toHaveBeenCalledWith(contractAddress, signingKey);
    });

    it('stores and returns the initial private state exactly as for a current-era deploy', async () => {
      const privateStateId = createMockPrivateStateId();
      const initialPrivateState = { test: 'initial-private-state' };
      vi.mocked(contractStatesOf(providers.privateStateProvider).set).mockResolvedValue(undefined);

      const result = await findDeployedContract(providers, {
        compiledContract,
        contractAddress,
        privateStateId,
        initialPrivateState
      });

      expect(result.deployTxData.private.initialPrivateState).toBe(initialPrivateState);
      expect(contractStatesOf(providers.privateStateProvider).set).toHaveBeenCalledWith(privateStateId, initialPrivateState);
    });

    it('still refuses artifacts whose verifier key the current state does not carry', async () => {
      vi.mocked(contractState.operation).mockReturnValue(new ContractOperation());

      const rejection = await findDeployedContract(providers, { compiledContract, contractAddress }).then(
        () => undefined,
        (error: unknown) => error
      );

      assert(rejection instanceof ContractTypeError);
      expect(rejection.keylessCircuitIds).toEqual(['testCircuit']);
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
      expect(contractStatesOf(providers.privateStateProvider).set).not.toHaveBeenCalled();
    });

    it('refuses a current contract state written by the v8 ledger before reading verifier keys', async () => {
      vi.mocked(providers.publicDataProvider.queryContractState).mockResolvedValue(contractStateAndParametersReadStub('v8'));

      const rejection = await findDeployedContract(providers, { compiledContract, contractAddress }).then(
        () => undefined,
        (error: unknown) => error
      );

      expect(rejection).toBeInstanceOf(EraMismatchError);
      expect(rejection).toMatchObject({ reason: 'ledger8-contract-state-unsupported', code: 'MIDNIGHT_JS_C_ERA_MISMATCH' });
      expect((rejection as EraMismatchError).message).toContain(contractAddress);
      expect((rejection as EraMismatchError).contractAddress).toBe(contractAddress);
      expect((rejection as EraMismatchError).message).toContain('findDeployedContract');
      expect(providers.zkConfigProvider.getVerifierKeys).not.toHaveBeenCalled();
    });

    it('still refuses an address with no current contract state', async () => {
      vi.mocked(providers.publicDataProvider.queryContractState).mockResolvedValue(null);

      const rejection = await findDeployedContract(providers, { compiledContract, contractAddress }).then(
        () => undefined,
        (error: unknown) => error
      );

      expect(rejection).toBeInstanceOf(ContractNotFoundError);
      expect(rejection).toMatchObject({
        code: CONTRACTS_ERROR_CODES.CONTRACT_NOT_FOUND,
        category: 'USAGE',
        message: `No contract deployed at contract address '${contractAddress}'`
      });
      expect(providers.zkConfigProvider.getVerifierKeys).not.toHaveBeenCalled();
    });
  });

  it('should find deployed contract without private state', async () => {
    vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(null);
    vi.mocked(providers.privateStateProvider.setSigningKey).mockResolvedValue(undefined);

    const options = {
      compiledContract,
      contractAddress
    };

    const result = await findDeployedContract(providers, options);

    expectBasicResult(result);
    expectCommonProviderCalls();
  });

  it('should find deployed contract with provided signing key', async () => {
    const signingKey = createMockSigningKey();
    vi.mocked(providers.privateStateProvider.setSigningKey).mockResolvedValue(undefined);

    const options = {
      compiledContract,
      contractAddress,
      signingKey
    };

    const result = await findDeployedContract(providers, options);

    expectBasicResult(result);
    expect(result.deployTxData.private.signingKey).toBe(signingKey);
    expect(providers.privateStateProvider.setSigningKey).toHaveBeenCalledWith(contractAddress, signingKey);
  });

  describe('a supplied signing key when a key is already stored for the address', () => {
    const STORED_VALUE = 'ab'.repeat(32);
    const SUPPLIED_VALUE = 'cd'.repeat(32);
    const stored: SigningKey = { tag: 'schnorr', value: STORED_VALUE };
    const supplied: SigningKey = { tag: 'schnorr', value: SUPPLIED_VALUE };

    it('refuses a different key as StoredSigningKeyConflictError and stores nothing', async () => {
      vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(stored);
      const privateStateId = createMockPrivateStateId();

      const rejection: unknown = await findDeployedContract(providers, {
        compiledContract,
        contractAddress,
        signingKey: supplied,
        privateStateId,
        initialPrivateState: { test: 'new-state' }
      }).catch((error: unknown) => error);

      expect(rejection).toBeInstanceOf(StoredSigningKeyConflictError);
      expect(rejection).toMatchObject({
        code: CONTRACTS_ERROR_CODES.STORED_SIGNING_KEY_CONFLICT,
        category: 'USAGE',
        contractAddress
      });
      expect(providers.privateStateProvider.getSigningKey).toHaveBeenCalledWith(contractAddress);
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
      expect(contractStatesOf(providers.privateStateProvider).set).not.toHaveBeenCalled();
    });

    it('renders neither key on the refusal', async () => {
      vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(stored);

      const rejection: unknown = await findDeployedContract(providers, {
        compiledContract,
        contractAddress,
        signingKey: supplied
      }).catch((error: unknown) => error);

      const rendered = `${(rejection as Error).message} ${JSON.stringify(rejection)}`;
      expect(rendered).not.toContain(STORED_VALUE);
      expect(rendered).not.toContain(SUPPLIED_VALUE);
    });

    it('refuses the same value under the other signature kind', async () => {
      vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue({ tag: 'ecdsa', value: SUPPLIED_VALUE });

      const rejection = findDeployedContract(providers, { compiledContract, contractAddress, signingKey: supplied });

      await expect(rejection).rejects.toBeInstanceOf(StoredSigningKeyConflictError);
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    });

    it('replaces a different key when replaceStoredSigningKey is true', async () => {
      vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(stored);

      const result = await findDeployedContract(providers, {
        compiledContract,
        contractAddress,
        signingKey: supplied,
        replaceStoredSigningKey: true
      });

      expect(result.deployTxData.private.signingKey).toBe(supplied);
      expect(providers.privateStateProvider.setSigningKey).toHaveBeenCalledTimes(1);
      expect(providers.privateStateProvider.setSigningKey).toHaveBeenCalledWith(contractAddress, supplied);
    });

    it.each([
      ['the same key', SUPPLIED_VALUE],
      ['the same key in the other hex case', SUPPLIED_VALUE.toUpperCase()]
    ])('accepts %s, reports the supplied key and writes nothing', async (_case, storedValue) => {
      vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue({ tag: 'schnorr', value: storedValue });

      const result = await findDeployedContract(providers, { compiledContract, contractAddress, signingKey: supplied });

      expect(result.deployTxData.private.signingKey).toBe(supplied);
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    });

    it('rejects with the store failure when the stored key cannot be read, and writes nothing', async () => {
      const storeFailure = new Error('decryption failed');
      vi.mocked(providers.privateStateProvider.getSigningKey).mockRejectedValue(storeFailure);

      const rejection = findDeployedContract(providers, { compiledContract, contractAddress, signingKey: supplied });

      await expect(rejection).rejects.toBe(storeFailure);
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    });
  });

  describe('concurrent finds of one address that share a signing key store', () => {
    const first: SigningKey = { tag: 'schnorr', value: '0a'.repeat(32) };
    const second: SigningKey = { tag: 'schnorr', value: '0b'.repeat(32) };

    // Each read and write completes on a later tick, as a real store's does, so two finds interleave.
    const shareSigningKeyStore = (...sets: ReturnType<typeof createMockProviders>[]): Map<string, SigningKey> => {
      const stored = new Map<string, SigningKey>();
      for (const { privateStateProvider } of sets) {
        vi.mocked(privateStateProvider.getSigningKey).mockImplementation(async (address) => {
          await new Promise((resolve) => setTimeout(resolve, 0));
          return stored.get(address) ?? null;
        });
        vi.mocked(privateStateProvider.setSigningKey).mockImplementation(async (address, key) => {
          await new Promise((resolve) => setTimeout(resolve, 0));
          stored.set(address, key);
        });
      }
      return stored;
    };

    const otherProviders = (): ReturnType<typeof createMockProviders> => {
      const others = createMockProviders();
      vi.mocked(others.publicDataProvider.watchForDeployTxData).mockResolvedValue(finalizedTxData);
      vi.mocked(others.publicDataProvider.queryDeployContractState).mockResolvedValue(contractStateReadStub('v9'));
      vi.mocked(others.publicDataProvider.queryContractState).mockResolvedValue(contractStateAndParametersReadStub('v9'));
      vi.mocked(others.zkConfigProvider.getVerifierKeys).mockResolvedValue(verifierKeys);
      return others;
    };

    it('stores one of two different supplied keys and refuses the other, across provider instances', async () => {
      const others = otherProviders();
      const stored = shareSigningKeyStore(providers, others);

      const outcomes = await Promise.allSettled([
        findDeployedContract(providers, { compiledContract, contractAddress, signingKey: first }),
        findDeployedContract(others, { compiledContract, contractAddress, signingKey: second })
      ]);

      const [fulfilled] = outcomes.filter((outcome) => outcome.status === 'fulfilled');
      const [rejected] = outcomes.filter((outcome) => outcome.status === 'rejected');
      assert(fulfilled !== undefined && rejected !== undefined);
      expect(rejected.reason).toBeInstanceOf(StoredSigningKeyConflictError);
      expect(stored.get(contractAddress)).toEqual(fulfilled.value.deployTxData.private.signingKey);
    });

    it('reports the one stored key from a find that supplies a key and a find that samples one', async () => {
      const stored = shareSigningKeyStore(providers);

      const outcomes = await Promise.allSettled([
        findDeployedContract(providers, { compiledContract, contractAddress }),
        findDeployedContract(providers, { compiledContract, contractAddress, signingKey: first })
      ]);

      const reported = outcomes.flatMap((outcome) =>
        outcome.status === 'fulfilled' ? [outcome.value.deployTxData.private.signingKey] : []
      );
      expect(reported.length).toBeGreaterThan(0);
      for (const key of reported) {
        expect(key).toEqual(stored.get(contractAddress));
      }
    });

    it('lets a find of the address proceed after one that was refused', async () => {
      const stored = shareSigningKeyStore(providers);
      stored.set(contractAddress, first);
      await findDeployedContract(providers, { compiledContract, contractAddress, signingKey: second }).catch(() => undefined);

      const found = await findDeployedContract(providers, { compiledContract, contractAddress, signingKey: first });

      expect(found.deployTxData.private.signingKey).toBe(first);
    });
  });

  it('should find deployed contract with existing private state', async () => {
    const privateStateId = createMockPrivateStateId();
    const existingPrivateState = { test: 'existing-private-state' };

    vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(null);
    vi.mocked(providers.privateStateProvider.setSigningKey).mockResolvedValue(undefined);
    vi.mocked(contractStatesOf(providers.privateStateProvider).get).mockResolvedValue(existingPrivateState);

    const options = {
      compiledContract,
      contractAddress,
      privateStateId
    };

    const result = await findDeployedContract(providers, options);

    expectBasicResult(result);
    expect(result.deployTxData.private.initialPrivateState).toBe(existingPrivateState);
    expect(contractStatesOf(providers.privateStateProvider).get).toHaveBeenCalledWith(privateStateId);
  });

  it('reports the stored private state of the found contract, not of another contract with the same id', async () => {
    const privateStateId = createMockPrivateStateId();
    const existingPrivateState = { test: 'existing-private-state' };
    vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(null);
    const stored = separateContractStates(providers.privateStateProvider);
    stored.set(`${createMockContractAddress()}:${privateStateId}`, 'other-state');
    stored.set(`${contractAddress}:${privateStateId}`, existingPrivateState);

    const options = { compiledContract, contractAddress, privateStateId };
    const result = await findDeployedContract(providers, options);

    expect(result.deployTxData.private.initialPrivateState).toBe(existingPrivateState);
  });

  it('refuses a private state id under which nothing is stored as PrivateStateNotFoundError', async () => {
    const privateStateId = createMockPrivateStateId();
    vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(null);
    vi.mocked(contractStatesOf(providers.privateStateProvider).get).mockResolvedValue(null);

    const rejection = await findDeployedContract(providers, { compiledContract, contractAddress, privateStateId }).then(
      () => undefined,
      (error: unknown) => error
    );

    expect(rejection).toBeInstanceOf(PrivateStateNotFoundError);
    expect(rejection).toMatchObject({
      code: CONTRACTS_ERROR_CODES.PRIVATE_STATE_NOT_FOUND,
      category: 'USAGE',
      message: `No private state found at private state ID '${privateStateId}'`
    });
  });

  it('refuses a private state id given as undefined as InvalidArgumentError', async () => {
    const options = { compiledContract, contractAddress, privateStateId: undefined };

    const rejection = await findDeployedContract(providers, options).then(
      () => undefined,
      (error: unknown) => error
    );

    expect(rejection).toBeInstanceOf(InvalidArgumentError);
    expect(rejection).toMatchObject({
      message:
        "'privateStateId' was given as undefined. Name a private state id, or omit the property entirely " +
        'for a contract that carries no private state.'
    });
    expect(contractStatesOf(providers.privateStateProvider).get).not.toHaveBeenCalled();
  });

  it('should find deployed contract and store new private state', async () => {
    const privateStateId = createMockPrivateStateId();
    const initialPrivateState = { test: 'initial-private-state' };

    vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(null);
    vi.mocked(providers.privateStateProvider.setSigningKey).mockResolvedValue(undefined);
    vi.mocked(contractStatesOf(providers.privateStateProvider).set).mockResolvedValue(undefined);

    const options = {
      compiledContract,
      contractAddress,
      privateStateId,
      initialPrivateState
    };

    const result = await findDeployedContract(providers, options);

    expectBasicResult(result);
    expect(result.deployTxData.private.initialPrivateState).toBe(initialPrivateState);
    expect(contractStatesOf(providers.privateStateProvider).set).toHaveBeenCalledWith(privateStateId, initialPrivateState);
  });

  it('writes the initial private state through the view of the found contract', async () => {
    const stored = separateContractStates(providers.privateStateProvider);
    const otherContract = createMockContractAddress();
    const privateStateId = createMockPrivateStateId();
    const initialPrivateState = { test: 'initial-private-state' };
    vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(null);
    const readVerifierKeys = providers.zkConfigProvider.getVerifierKeys.bind(providers.zkConfigProvider);
    vi.mocked(providers.zkConfigProvider.getVerifierKeys).mockImplementationOnce(async (circuitIds) => {
      await providers.privateStateProvider.forContract(otherContract).set(privateStateId, 'other-state');
      return readVerifierKeys(circuitIds);
    });

    const options = { compiledContract, contractAddress, privateStateId, initialPrivateState };
    await findDeployedContract(providers, options);

    expect(stored).toEqual(
      new Map<string, unknown>([
        [`${otherContract}:${privateStateId}`, 'other-state'],
        [`${contractAddress}:${privateStateId}`, initialPrivateState]
      ])
    );
  });

  it('should find deployed contract with existing signing key', async () => {
    const existingSigningKey = createMockSigningKey();
    vi.mocked(providers.privateStateProvider.getSigningKey).mockResolvedValue(existingSigningKey);

    const options = {
      compiledContract,
      contractAddress
    };

    const result = await findDeployedContract(providers, options);

    expectBasicResult(result);
    expect(result.deployTxData.private.signingKey).toBe(existingSigningKey);
    expect(providers.privateStateProvider.getSigningKey).toHaveBeenCalledWith(contractAddress);
    expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
  });

  it('should throw error when contract is not found', async () => {
    vi.mocked(providers.publicDataProvider.watchForDeployTxData).mockResolvedValue(finalizedTxData);
    vi.mocked(providers.publicDataProvider.queryDeployContractState).mockResolvedValue(null);

    const options = {
      compiledContract,
      contractAddress
    };

    const rejection = await findDeployedContract(providers, options).then(
      () => undefined,
      (error: unknown) => error
    );

    expect(rejection).toBeInstanceOf(ContractNotFoundError);
    expect(rejection).toMatchObject({
      code: CONTRACTS_ERROR_CODES.CONTRACT_NOT_FOUND,
      category: 'USAGE',
      message: `No contract deployed at contract address '${contractAddress}'`
    });
    expect(providers.publicDataProvider.watchForDeployTxData).toHaveBeenCalledWith(contractAddress);
    expect(providers.publicDataProvider.queryDeployContractState).toHaveBeenCalledWith(contractAddress);
    expect(providers.publicDataProvider.queryContractState).not.toHaveBeenCalled();
    expect(providers.zkConfigProvider.getVerifierKeys).not.toHaveBeenCalled();
  });

  it('should throw when the deployed state registers no operation for a circuit', async () => {
    vi.mocked(contractState.operation).mockReturnValue(undefined);

    await expect(findDeployedContract(providers, { compiledContract, contractAddress })).rejects.toThrow(
      ContractTypeError
    );

    expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    expect(contractStatesOf(providers.privateStateProvider).set).not.toHaveBeenCalled();
  });

  // A default-constructed operation is exactly the keyless shape: registered on the state, but
  // carrying no verifier key.
  it('should throw when the deployed operation carries no verifier key', async () => {
    vi.mocked(contractState.operation).mockReturnValue(new ContractOperation());

    let thrown: unknown;
    try {
      await findDeployedContract(providers, { compiledContract, contractAddress });
    } catch (error) {
      thrown = error;
    }

    assert(thrown instanceof ContractTypeError);
    expect(thrown.keylessCircuitIds).toEqual(['testCircuit']);
    expect(thrown.contractAddress).toBe(contractAddress);
    expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    expect(contractStatesOf(providers.privateStateProvider).set).not.toHaveBeenCalled();
  });

  describe('circuitIds', () => {
    const callA = vi.fn();
    const callB = vi.fn();
    const callC = vi.fn();

    const rejectionOf = async (promise: Promise<unknown>): Promise<unknown> =>
      promise.then(
        () => undefined,
        (error: unknown) => error
      );

    // The mock contract's circuits are typed loosely, so their parameter list resolves to `never`.
    const callWithoutArguments = (call: () => Promise<unknown>): Promise<unknown> => call();

    beforeEach(() => {
      compiledContract = createMockCompiledContract({
        circuits: { a: createDefaultCircuit(), b: createDefaultCircuit(), c: createDefaultCircuit() }
      });
      builtCallTx.current = { a: callA, b: callB, c: callC };
      vi.mocked(providers.zkConfigProvider.getVerifierKeys).mockImplementation(async (circuitIds) =>
        circuitIds.map((circuitId) => [circuitId, new Uint8Array(32) as VerifierKey])
      );
      vi.mocked(contractState.operation).mockImplementation((circuitId) =>
        circuitId === 'c' ? undefined : { verifierKey: new Uint8Array(32) } as ContractOperation
      );
    });

    it('attaches when every named circuit is on chain although others are missing', async () => {
      const found = await findDeployedContract(providers, { compiledContract, contractAddress, circuitIds: ['a'] });

      expect(found.contractAddress).toBe(contractAddress);
      expect(providers.zkConfigProvider.getVerifierKeys).toHaveBeenCalledWith(['a']);
    });

    it('keeps the call of a named circuit as built', async () => {
      const found = await findDeployedContract(providers, { compiledContract, contractAddress, circuitIds: ['a'] });

      expect(found.callTx.a).toBe(callA);
    });

    it('refuses a call to a circuit that was not named, before it is built', async () => {
      const found = await findDeployedContract(providers, { compiledContract, contractAddress, circuitIds: ['a'] });

      const rejection = await rejectionOf(callWithoutArguments(found.callTx.b));

      expect(rejection).toBeInstanceOf(InvalidArgumentError);
      expect(callB).not.toHaveBeenCalled();
    });

    it('refuses a named circuit missing on chain and writes nothing', async () => {
      const rejection = await rejectionOf(
        findDeployedContract(providers, { compiledContract, contractAddress, circuitIds: ['a', 'c'] })
      );

      assert(rejection instanceof ContractTypeError);
      expect(rejection.missingCircuitIds).toEqual(['c']);
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
      expect(contractStatesOf(providers.privateStateProvider).set).not.toHaveBeenCalled();
    });

    it('refuses an empty circuit list before reading the chain', async () => {
      const rejection = await rejectionOf(
        findDeployedContract(providers, { compiledContract, contractAddress, circuitIds: [] })
      );

      expect(rejection).toBeInstanceOf(InvalidArgumentError);
      expect(providers.publicDataProvider.watchForDeployTxData).not.toHaveBeenCalled();
    });

    it('refuses a circuit id the contract does not declare before reading the chain', async () => {
      const rejection = await rejectionOf(
        findDeployedContract(providers, { compiledContract, contractAddress, circuitIds: ['a', 'nope'] })
      );

      assert(rejection instanceof InvalidArgumentError);
      expect(rejection.message).toContain('nope');
      expect(providers.publicDataProvider.watchForDeployTxData).not.toHaveBeenCalled();
    });

    it('guards the same list it checked', async () => {
      const circuitIds = ['a'];
      vi.mocked(providers.zkConfigProvider.getVerifierKeys).mockImplementation(async (requested) => {
        const keys = requested.map((circuitId): [string, VerifierKey] => [circuitId, new Uint8Array(32) as VerifierKey]);
        circuitIds.push('c');
        return keys;
      });

      const found = await findDeployedContract(providers, { compiledContract, contractAddress, circuitIds });
      const rejection = await rejectionOf(callWithoutArguments(found.callTx.c));

      expect(providers.zkConfigProvider.getVerifierKeys).toHaveBeenCalledWith(['a']);
      expect(rejection).toBeInstanceOf(InvalidArgumentError);
      expect(callC).not.toHaveBeenCalled();
    });

    it('keeps every call as built when circuitIds is omitted', async () => {
      vi.mocked(contractState.operation).mockReturnValue({ verifierKey: new Uint8Array(32) } as ContractOperation);

      const found = await findDeployedContract(providers, { compiledContract, contractAddress });

      expect(found.callTx).toBe(builtCallTx.current);
    });

    it('attaches a contract with no provable circuits when circuitIds is omitted', async () => {
      compiledContract = createMockCompiledContract({ circuits: {} });

      const found = await findDeployedContract(providers, { compiledContract, contractAddress });

      expect(found.contractAddress).toBe(contractAddress);
      expect(providers.zkConfigProvider.getVerifierKeys).toHaveBeenCalledWith([]);
    });
  });
});
