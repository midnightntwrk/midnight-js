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
import { type Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { type ZswapLocalState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { AnyPrivateState } from '@midnightntwrk/midnight-js-types';
import { assert, beforeEach, describe, expect, it, type MockedFunction, vi } from 'vitest';

import { type Ledger9ContractProviders } from '../contract-providers';
import { deployContract, type Ledger9DeployContractOptionsBase, type Ledger9DeployedContract, type Ledger10DeployedContract } from '../deploy-contract';
import { IncompleteDeployContractPrivateStateConfig } from '../errors';
import type { submitLedger9DeployTx } from '../submit-deploy-tx';
import { type Ledger9FinalizedDeployTxData, type Ledger9UnsubmittedDeployTxData } from '../tx-model';
import {
  createMockCompiledContract,
  createMockFinalizedTxData,
  createMockPrivateStateId,
  createMockProviders,
  createMockSerializedContractState,
  createMockSigningKey,
  createMockUnprovenTx
} from './test-mocks';

vi.mock('../submit-deploy-tx', () => ({
  submitLedger9DeployTx: vi.fn()
}));

vi.mock('../tx-interfaces', () => ({
  createCircuitCallTxInterface: vi.fn().mockReturnValue({ call: 'mock-call-interface' })
}));

vi.mock('../governance/tx-interfaces', () => ({
  createCircuitMaintenanceTxInterfaces: vi.fn().mockReturnValue({ maintenance: 'mock-maintenance-interfaces' }),
  createContractMaintenanceTxInterface: vi.fn().mockReturnValue({ contractMaintenance: 'mock-contract-maintenance' })
}));

describe('deployContract', () => {
  let mockSubmitDeployTx: MockedFunction<typeof submitLedger9DeployTx>;

  // The tests resolve unsubmitted-level tx data where the real function
  // returns finalized-level data; the code under test forwards the value
  // opaquely, so the missing finalized fields are never read.
  const asFinalized = (data: Ledger9UnsubmittedDeployTxData<Contract.Any>): Ledger9FinalizedDeployTxData<Contract.Any> =>
    data as Ledger9FinalizedDeployTxData<Contract.Any>;
  let mockDeployTxData: Ledger9UnsubmittedDeployTxData<Contract.Any>;
  let providers: Ledger9ContractProviders;
  let baseOptions: Ledger9DeployContractOptionsBase<Contract.Any>;

  const createMockDeployTxData = (initialPrivateState?: AnyPrivateState): Ledger9UnsubmittedDeployTxData<Contract.Any> => ({
    era: 'v9',
    public: {
      ...createMockFinalizedTxData(),
      contractAddress: 'mock-contract-address',
      initialContractState: createMockSerializedContractState()
    },
    private: {
      signingKey: createMockSigningKey(),
      initialPrivateState,
      initialZswapState: {} as ZswapLocalState,
      unprovenTx: createMockUnprovenTx(),
      newCoins: []
    }
  });

  const assertDeployResult = (
    result: Ledger9DeployedContract<Contract.Any> | Ledger10DeployedContract<Contract.Any>,
    deployTxData: Ledger9UnsubmittedDeployTxData<Contract.Any>,
    options: Ledger9DeployContractOptionsBase<Contract.Any> = baseOptions
  ) => {
    expect(result).toBeDefined();
    // `deployContract` routes on the artifact's era, and this provider set serves ledger 9
    // artifacts. Narrowed here rather than at each call site so the assertions below read as the
    // ledger 9 ones they are.
    assert(result.era === 'v9');
    // IDENTITY, not shape: see the same pair in find-deployed-contract.test.ts.
    // `contractAddress` in particular is read off the deploy record, so a
    // shape assertion cannot tell it from any other address on that record.
    expect(result.compiledContract).toBe(options.compiledContract);
    expect(result.contractAddress).toBe(deployTxData.public.contractAddress);
    expect(result.deployTxData).toBe(deployTxData);
    expect(result.callTx).toBeDefined();
    expect(result.circuitMaintenanceTx).toBeDefined();
    expect(result.contractMaintenanceTx).toBeDefined();
  };

  beforeEach(async () => {
    const { submitLedger9DeployTx } = await import('../submit-deploy-tx');
    mockSubmitDeployTx = vi.mocked(submitLedger9DeployTx);
    vi.clearAllMocks();

    providers = createMockProviders();
    baseOptions = {
      compiledContract: createMockCompiledContract(),
      args: ['deploy-arg']
    };
  });

  it('should deploy contract without private state', async () => {
    mockDeployTxData = createMockDeployTxData();
    mockSubmitDeployTx.mockResolvedValue(asFinalized(mockDeployTxData));

    const result = await deployContract(providers, baseOptions);

    assertDeployResult(result, mockDeployTxData);
    expect(mockSubmitDeployTx).toHaveBeenCalledWith(
      providers,
      expect.objectContaining({
        compiledContract: baseOptions.compiledContract,
        args: baseOptions.args,
        signingKey: expect.not.objectContaining(createMockSigningKey())
      })
    );
  });

  it('should deploy contract with provided signing key', async () => {
    mockDeployTxData = createMockDeployTxData();
    mockSubmitDeployTx.mockResolvedValue(asFinalized(mockDeployTxData));

    const signingKey = createMockSigningKey();
    const options = { ...baseOptions, signingKey };

    const result = await deployContract(providers, options);

    assertDeployResult(result, mockDeployTxData);
    expect(mockSubmitDeployTx).toHaveBeenCalledWith(
      providers,
      expect.objectContaining({
        compiledContract: baseOptions.compiledContract,
        signingKey,
        args: options.args
      })
    );
  });

  // #1321: `{ compiledContract, privateStateId }` used to compile, because union
  // excess-property checking admits a member declared on the sibling variant. The type refuses that
  // shape now, so the only way left to reach the entry point with an unusable id is to write the
  // property with an undefined VALUE -- which the no-private-state variant still admits, and which is
  // a caller that believes it named an id.
  it('refuses a private state id written as undefined, before any transaction is built', async () => {
    const options = { ...baseOptions, privateStateId: undefined };

    await expect(deployContract(providers, options)).rejects.toMatchObject({
      name: 'InvalidArgumentError',
      code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
      message: expect.stringContaining("'privateStateId' was given as undefined")
    });

    expect(mockSubmitDeployTx).not.toHaveBeenCalled();
  });

  it('refuses a private state id written as undefined even when a state is beside it', async () => {
    const options = { ...baseOptions, privateStateId: undefined, initialPrivateState: { test: 'initial-private-state' } };

    // @ts-expect-error - an undefined id beside a state
    const deploying = deployContract(providers, options);

    await expect(deploying).rejects.toMatchObject({
      name: 'InvalidArgumentError',
      code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
      message: expect.stringContaining("'privateStateId' was given as undefined")
    });
    expect(mockSubmitDeployTx).not.toHaveBeenCalled();
  });

  it('deploys with an initial private state written as undefined and no id', async () => {
    mockDeployTxData = createMockDeployTxData();
    mockSubmitDeployTx.mockResolvedValue(asFinalized(mockDeployTxData));
    const options = { ...baseOptions, initialPrivateState: undefined };

    const result = await deployContract(providers, options);

    assertDeployResult(result, mockDeployTxData);
    expect(mockSubmitDeployTx).toHaveBeenCalledTimes(1);
  });

  it('refuses a private state id with no initial private state, before any transaction is built', async () => {
    const options = { ...baseOptions, privateStateId: createMockPrivateStateId() };

    // @ts-expect-error - an id with no state beside it
    const deploying = deployContract(providers, options);

    await expect(deploying).rejects.toBeInstanceOf(IncompleteDeployContractPrivateStateConfig);
    await expect(deploying).rejects.toThrow(
      "'privateStateId' was defined for contract deploy while 'initialPrivateState' was omitted"
    );
    expect(mockSubmitDeployTx).not.toHaveBeenCalled();
  });

  it('refuses an initial private state with no id to store it under, before any transaction is built', async () => {
    const options = { ...baseOptions, initialPrivateState: { test: 'initial-private-state' } };

    // @ts-expect-error - a private state with no id naming where it goes
    const deploying = deployContract(providers, options);

    await expect(deploying).rejects.toBeInstanceOf(IncompleteDeployContractPrivateStateConfig);
    await expect(deploying).rejects.toThrow(
      "'initialPrivateState' was defined for contract deploy while 'privateStateId' was undefined"
    );
    expect(mockSubmitDeployTx).not.toHaveBeenCalled();
    expect(providers.zkConfigProvider.getArtifactRuntimeVersion).not.toHaveBeenCalled();
  });

  it('deploys with an initial private state given as undefined beside an id', async () => {
    mockDeployTxData = createMockDeployTxData();
    mockSubmitDeployTx.mockResolvedValue(asFinalized(mockDeployTxData));
    const options = { ...baseOptions, privateStateId: createMockPrivateStateId(), initialPrivateState: undefined };

    const result = await deployContract(providers, options);

    assertDeployResult(result, mockDeployTxData);
    expect(mockSubmitDeployTx).toHaveBeenCalledWith(
      providers,
      expect.objectContaining({ privateStateId: options.privateStateId, initialPrivateState: undefined })
    );
  });

  it('should deploy contract with private state', async () => {
    const initialPrivateState = { test: 'initial-private-state' };
    mockDeployTxData = createMockDeployTxData(initialPrivateState);
    mockSubmitDeployTx.mockResolvedValue(asFinalized(mockDeployTxData));

    const options = {
      ...baseOptions,
      privateStateId: createMockPrivateStateId(),
      initialPrivateState
    };

    const result = await deployContract(providers, options);

    assertDeployResult(result, mockDeployTxData);
    expect(mockSubmitDeployTx).toHaveBeenCalledWith(
      providers,
      expect.objectContaining({
        compiledContract: baseOptions.compiledContract,
        privateStateId: options.privateStateId,
        initialPrivateState,
        args: options.args,
        signingKey: expect.not.objectContaining(createMockSigningKey())
      })
    );
  });

  it('should deploy contract with both custom signing key and private state', async () => {
    const initialPrivateState = { test: 'initial-private-state' };
    mockDeployTxData = createMockDeployTxData(initialPrivateState);
    mockSubmitDeployTx.mockResolvedValue(asFinalized(mockDeployTxData));

    const signingKey = createMockSigningKey();
    const options = {
      ...baseOptions,
      signingKey,
      privateStateId: createMockPrivateStateId(),
      initialPrivateState
    };

    const result = await deployContract(providers, options);

    assertDeployResult(result, mockDeployTxData);
    expect(mockSubmitDeployTx).toHaveBeenCalledWith(
      providers,
      expect.objectContaining({
        compiledContract: baseOptions.compiledContract,
        signingKey,
        privateStateId: options.privateStateId,
        initialPrivateState,
        args: options.args
      })
    );
  });
});
