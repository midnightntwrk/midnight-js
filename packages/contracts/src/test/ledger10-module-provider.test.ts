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

import * as ledger from '@midnightntwrk/midnight-js-protocol/v10';
import {
  type ChargedState,
  type CircuitContext,
  type ContractModuleProvider,
  crossContractCall,
  finalizeCallProofData,
  type ProofData,
  QueryContext,
  verifierKeyHashOf
} from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import { SerializedContractState, SerializedLedgerParameters, SerializedZswapChainState } from '@midnightntwrk/midnight-js-types';
import { describe, expect, it, vi } from 'vitest';

import { checkedLedger10ModuleProvider } from '../internal/utils/contract-state-provider10';
import { createUnprovenCallTx } from '../unproven-call-tx';
import * as ledger9Module from './resources/compiled/shielded-map/contract/index.js';
import { createMockCompiledContract, createMockProviders } from './test-mocks';

const blockHash = 'ab'.repeat(32);
const contractAddress = ledger.sampleContractAddress();
const calleeAddress = ledger.sampleContractAddress();
const key = new Uint8Array(readFileSync(new URL('./resources/compiled/shielded-map/keys/deposit.verifier', import.meta.url)));
const signature = { argumentTypes: [], resultType: { tag: 'Tuple', types: [] } } as const;
const proofData = (): ProofData => ({
  input: { value: [], alignment: [] },
  output: { value: [], alignment: [] },
  publicTranscript: [],
  privateTranscriptOutputs: [],
  innerProofs: []
});

const compiledContract = createMockCompiledContract({
  testCircuit: vi.fn(async (context: CircuitContext) => {
    const partialProofData = proofData();
    await crossContractCall({
      context,
      interfaceName: 'Vault',
      declaration: { deposit: signature },
      calleeCircuitId: 'deposit',
      calleeAddress,
      partialProofData,
      args: []
    });
    finalizeCallProofData(context, partialProofData);
    return { result: [], context, gasCost: context.callContext.currentGasCost };
  })
});
const options = { compiledContract, contractAddress, circuitId: 'testCircuit' };

const providersForCall = () => {
  const providers = createMockProviders();
  const state = new ledger.ContractState();
  const operation = new ledger.ContractOperation();
  operation.verifierKey = key;
  state.setOperation('deposit', operation);
  state.setOperation('testCircuit', operation);
  const protocolVersion = 3_000_000;
  providers.zkConfigProvider.getArtifactOnchainRuntimeVersion = vi.fn().mockResolvedValue('5.0');
  vi.mocked(providers.publicDataProvider.queryBlock).mockResolvedValue({ hash: blockHash, height: 1, protocolVersion });
  vi.mocked(providers.publicDataProvider.queryZSwapAndContractState).mockResolvedValue({
    protocolVersion,
    contractState: SerializedContractState.fromBytes('v10', state.serialize()),
    ledgerParameters: SerializedLedgerParameters.fromBytes('v10', ledger.LedgerParameters.initialParameters().serialize()),
    zswapChainState: SerializedZswapChainState.fromBytes('v10', new ledger.ZswapChainState().serialize())
  });
  return providers;
};

const ledger10Module = {
  ledger: (state: ChargedState) => new QueryContext(state, calleeAddress),
  Contract: class {
    readonly provableCircuits = {
      deposit: async (context: CircuitContext) => {
        finalizeCallProofData(context, { ...proofData(), publicTranscript: [{ noop: { n: 1 } }] });
        return { context, gasCost: context.callContext.currentGasCost, result: [] };
      }
    };
  },
  expectedVk: { deposit: verifierKeyHashOf(key) },
  circuitSignatures: { deposit: { ...signature, pure: false, provable: true } },
  declaredInterfaces: {}
};

describe('ledger 10 callee resolution', () => {
  it('executes a callee from the same block as the caller', async () => {
    const contractModuleProvider: ContractModuleProvider = { resolve: vi.fn(() => async () => ledger10Module) };
    const providers = { ...providersForCall(), contractModuleProvider };

    const result = await createUnprovenCallTx(providers, options);

    expect(result.era).toBe('v10');
    expect(result.calls.map((call) => call.contractAddress)).toEqual([calleeAddress, contractAddress]);
    expect(contractModuleProvider.resolve).toHaveBeenCalledExactlyOnceWith(calleeAddress);
    const query = providers.publicDataProvider.queryZSwapAndContractState;
    expect(query).toHaveBeenCalledTimes(2);
    expect(query).toHaveBeenCalledWith(contractAddress, { type: 'blockHash', blockHash });
    expect(query).toHaveBeenCalledWith(calleeAddress, { type: 'blockHash', blockHash });
  });

  it('names the callee when a ledger 9 module is resolved during ledger 10 execution', async () => {
    const providers = { ...providersForCall(), contractModuleProvider: { resolve: () => async () => ledger9Module } };

    await expect(createUnprovenCallTx(providers, options)).rejects.toMatchObject({
      name: 'EraMismatchError',
      reason: 'incompatible-callee-module',
      contractAddress: calleeAddress,
      message: expect.stringContaining(calleeAddress)
    });
  });

  it('preserves the Compact error for an unregistered callee', async () => {
    const providers = { ...providersForCall(), contractModuleProvider: { resolve: () => undefined } };

    await expect(createUnprovenCallTx(providers, options)).rejects.toMatchObject({
      name: 'ContractExecutionError',
      cause: { cause: { failure: { kind: 'UnsupportedImplementation' } } }
    });
  });

  it('leaves a non-function result from resolve for Compact to report', async () => {
    const resolve = vi.fn().mockReturnValue('invalid loader');
    const providers = { ...providersForCall(), contractModuleProvider: { resolve } };

    await expect(createUnprovenCallTx(providers, options)).rejects.toMatchObject({
      name: 'ContractExecutionError',
      cause: { cause: { failure: { kind: 'ProviderThrew', cause: 'invalid loader' } } }
    });
  });

  it.each([null, undefined])('leaves a loader returning %s for Compact to report', async (value) => {
    const load = vi.fn().mockResolvedValue(value);
    const providers = { ...providersForCall(), contractModuleProvider: { resolve: () => load } };

    await expect(createUnprovenCallTx(providers, options)).rejects.toMatchObject({
      name: 'ContractExecutionError',
      cause: { cause: { failure: { kind: 'ProviderThrew', cause: value } } }
    });
  });

  it('treats a module load before the state read as a broken invariant', async () => {
    const provider = checkedLedger10ModuleProvider({ resolve: () => async () => ledger10Module }, new Map());
    const load = provider.resolve(calleeAddress);

    await expect(load?.()).rejects.toMatchObject({
      name: 'InvariantViolationError',
      message: expect.stringContaining(calleeAddress)
    });
  });

  it('refuses a stripped module when its runtime cannot be checked', async () => {
    const { Contract, circuitSignatures, declaredInterfaces, expectedVk } = ledger10Module;
    const load = async () => ({ Contract, circuitSignatures, declaredInterfaces, expectedVk });
    const providers = { ...providersForCall(), contractModuleProvider: { resolve: () => load } };

    await expect(createUnprovenCallTx(providers, options)).rejects.toMatchObject({
      name: 'EraMismatchError',
      contractAddress: calleeAddress,
      message: expect.stringContaining('ledger export')
    });
  });

  it('preserves an error from loading the module', async () => {
    const cause = new Error('module chunk unavailable');
    const providers = { ...providersForCall(), contractModuleProvider: { resolve: () => () => Promise.reject(cause) } };

    await expect(createUnprovenCallTx(providers, options)).rejects.toMatchObject({
      name: 'ContractExecutionError',
      cause: { cause: { failure: { kind: 'ModuleLoadRejected', cause } } }
    });
  });

  it('keeps a stale ledger 10 verifier key distinct from a runtime mismatch', async () => {
    const stale = { ...ledger10Module, expectedVk: { deposit: 'ab'.repeat(32) } };
    const providers = { ...providersForCall(), contractModuleProvider: { resolve: () => async () => stale } };

    await expect(createUnprovenCallTx(providers, options)).rejects.toMatchObject({
      name: 'ContractExecutionError',
      cause: { cause: { failure: { kind: 'ImplementationMismatch' } } }
    });
  });
});
