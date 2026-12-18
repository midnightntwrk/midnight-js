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

/**
 * The ledger 10 half of `internal/era.ts`: the era resolution an artifact declaring the v10 on-chain
 * runtime takes, and the state guards a v10 operation runs behind. Each is the twin of a v9 path
 * covered elsewhere — `era-dispatch.test.ts` for resolution, `decode-public-states.test.ts` for the
 * read guards — and the twins are what makes a copy-paste between them visible.
 */

import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol';
import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import { LEDGER_STATE_TAGS } from '@midnightntwrk/midnight-js-protocol/version';
import {
  SerializedContractState,
  SerializedLedgerParameters,
  SerializedZswapChainState
} from '@midnightntwrk/midnight-js-types';
import type * as MidnightJsUtils from '@midnightntwrk/midnight-js-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EraMismatchError } from '../errors';
import {
  decodeLedger10ContractState,
  decodeLedger10InitialStates,
  requireLedger9Contract,
  requireLedger9ContractStateRead,
  requireLedger10Contract,
  requireLedger10ContractStateRead,
  resolveArtifactEra,
  resolveContractEraRequest,
  resolveEraRequest
} from '../internal/era';
import { contractStateReadStub, createMockCompiledContract, createMockContractAddress } from './test-mocks';

const decode = vi.hoisted(() => ({
  deserializeLedger10CompactContractState: vi.fn(),
  deserializeLedger10ZswapChainState: vi.fn(),
  deserializeLedger10Parameters: vi.fn()
}));

vi.mock('@midnightntwrk/midnight-js-utils', async (importOriginal) => ({
  ...(await importOriginal<typeof MidnightJsUtils>()),
  ...decode
}));

// compactc 0.38 declares `runtime-version 0.23.0` in BOTH ledger modes, so only the on-chain
// runtime line separates a v10 artifact from a v9 one: `5.0` is compact-runtime-v2, `4.0` is v1.
const LEDGER10_BUNDLE = {
  getArtifactRuntimeVersion: (): Promise<string> => Promise.resolve('0.23.0'),
  getArtifactOnchainRuntimeVersion: (): Promise<string> => Promise.resolve('5.0.0')
};

const LEDGER9_BUNDLE = {
  getArtifactRuntimeVersion: (): Promise<string> => Promise.resolve('0.23.0'),
  getArtifactOnchainRuntimeVersion: (): Promise<string> => Promise.resolve('4.0.2')
};

const contractAddress = createMockContractAddress();
const CALLER = { caller: '@midnightntwrk/midnight-js-contracts:createUnprovenCallTx' };

const tagged = (era: LedgerEra, kind: keyof typeof LEDGER_STATE_TAGS, body: string): Uint8Array =>
  new TextEncoder().encode(`${LEDGER_STATE_TAGS[kind][era]}:${body}`);

const initialStatesOf = (era: LedgerEra) => ({
  initialContractState: SerializedContractState.fromBytes(era, tagged(era, 'ContractState', 'state')),
  initialZswapChainState: SerializedZswapChainState.fromBytes(era, tagged(era, 'ZswapChainState', 'zswap')),
  ledgerParameters: SerializedLedgerParameters.fromBytes(era, tagged(era, 'LedgerParameters', 'parameters'))
});

const rejectionOf = (act: () => unknown): unknown => {
  try {
    act();
  } catch (error: unknown) {
    return error;
  }
  throw new Error('expected the call to throw');
};

describe('resolving an artifact that declares the ledger 10 on-chain runtime', () => {
  it('routes a container declaring on-chain runtime 5.0 to the ledger 10 pipeline', async () => {
    await expect(resolveArtifactEra(createMockCompiledContract(), LEDGER10_BUNDLE)).resolves.toBe(
      'v10' satisfies LedgerEra
    );
  });

  // The two bundles differ in that line and nothing else, which is the whole reason the line is
  // read: on `runtime-version` alone both of these resolve to v9.
  it('routes a container declaring on-chain runtime 4.0 to the ledger 9 pipeline', async () => {
    await expect(resolveArtifactEra(createMockCompiledContract(), LEDGER9_BUNDLE)).resolves.toBe(
      'v9' satisfies LedgerEra
    );
  });

  // Declaring NO line is every bundle built before compactc 0.38, so it must resolve exactly as it
  // did before ledger 10 existed. This is the ONLY case that falls back.
  it('falls back to runtime-version when no on-chain runtime line is declared at all', async () => {
    const bundle = {
      getArtifactRuntimeVersion: (): Promise<string> => Promise.resolve('0.23.0'),
      getArtifactOnchainRuntimeVersion: (): Promise<string | undefined> => Promise.resolve(undefined)
    };

    await expect(resolveArtifactEra(createMockCompiledContract(), bundle)).resolves.toBe('v9' satisfies LedgerEra);
  });

  // A bundle that DOES declare a line this build knows no era for is a toolchain from the future.
  // Falling back would read it as ledger 9, because `0.23` is the line both eras share -- and the
  // mismatch would then surface as a WASM pointer error, not as a refusal naming the cause.
  it.each([
    ['names a line this build places on no era', '6.0.0'],
    ['is not a version at all', 'not-a-version']
  ])('refuses the artifact when the on-chain runtime line %s', async (_label, declared) => {
    const bundle = {
      getArtifactRuntimeVersion: (): Promise<string> => Promise.resolve('0.23.0'),
      getArtifactOnchainRuntimeVersion: (): Promise<string> => Promise.resolve(declared)
    };

    const rejection = await resolveArtifactEra(createMockCompiledContract(), bundle).catch((error: unknown) => error);

    expect(rejection).toBeInstanceOf(EraMismatchError);
    expect(rejection).toMatchObject({ reason: 'unknown-artifact-runtime-version' });
    // The detail names the on-chain line, so this refusal is told apart from the `runtime-version`
    // one that shares its reason.
    expect((rejection as EraMismatchError).detail).toBe(`The artifacts declare on-chain runtime ${declared}.`);
  });

  it('tags a routed request with the era its artifacts declare', async () => {
    const options = { compiledContract: createMockCompiledContract() };

    const request = await resolveEraRequest(options, LEDGER10_BUNDLE);

    expect(request).toEqual({ era: 'v10', options });
  });

  it('tags a governance contract with the era its artifacts declare', async () => {
    const compiledContract = createMockCompiledContract();

    const request = await resolveContractEraRequest(compiledContract, LEDGER10_BUNDLE);

    expect(request).toEqual({ era: 'v10', compiledContract });
  });

  it('accepts a v10 contract where a ledger 10 function requires one', async () => {
    await expect(requireLedger10Contract(createMockCompiledContract(), LEDGER10_BUNDLE, 'deployContract')).resolves.toBeUndefined();
  });

  it('refuses a v9 contract where a ledger 10 function requires one, naming the function', async () => {
    const rejection = await requireLedger10Contract(createMockCompiledContract(), LEDGER9_BUNDLE, 'deployContract').catch(
      (error: unknown) => error
    );

    expect(rejection).toBeInstanceOf(EraMismatchError);
    expect(rejection).toMatchObject({ reason: 'contract-era-unsupported' });
    expect((rejection as EraMismatchError).message).toContain('deployContract');
  });

  it('refuses a v10 contract where a ledger 9 function requires one', async () => {
    const rejection = await requireLedger9Contract(createMockCompiledContract(), LEDGER10_BUNDLE, 'deployContract').catch(
      (error: unknown) => error
    );

    expect(rejection).toBeInstanceOf(EraMismatchError);
    expect(rejection).toMatchObject({ reason: 'contract-era-unsupported' });
  });
});

describe('requireLedger10ContractStateRead', () => {
  it('accepts a v10 state, rebuilt from its own bytes', () => {
    const read = contractStateReadStub('v10', 3_000_000);

    const state = requireLedger10ContractStateRead(read, contractAddress, 'createUnprovenCallTx', 'queryContractState');

    expect(state.era).toBe('v10');
    expect(state.serialize()).toEqual(read.contractState.serialize());
  });

  // Each refusal names the pair, not merely "wrong era": which era wrote the state and which era the
  // operation runs in is what tells an operator whether to wait for the head or to re-read.
  it.each([
    ['v8', 'ledger8-contract-state-unsupported'],
    ['v9', 'older-contract-state-unsupported']
  ] as const)('refuses a %s state with reason %s', (era, reason) => {
    const error = rejectionOf(() =>
      requireLedger10ContractStateRead(contractStateReadStub(era), contractAddress, 'createUnprovenCallTx', 'queryContractState')
    );

    expect(error).toBeInstanceOf(EraMismatchError);
    expect(error).toMatchObject({ reason, code: 'MIDNIGHT_JS_C_ERA_MISMATCH' });
    expect((error as EraMismatchError).message).toContain(contractAddress);
  });

  it('refuses a v10 state on the ledger 9 path as newer than that operation', () => {
    const error = rejectionOf(() =>
      requireLedger9ContractStateRead(
        contractStateReadStub('v10', 3_000_000),
        contractAddress,
        'createUnprovenCallTx',
        'queryContractState'
      )
    );

    expect(error).toBeInstanceOf(EraMismatchError);
    expect(error).toMatchObject({ reason: 'newer-contract-state-unsupported' });
  });
});

describe('decodeLedger10ContractState', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    decode.deserializeLedger10CompactContractState.mockReturnValue('contract state');
  });

  it('decodes the state with the v10 decoder, naming the operation as the caller', () => {
    const read = contractStateReadStub('v10', 3_000_000);

    const state = decodeLedger10ContractState(read, contractAddress, 'createUnprovenCallTx', 'queryContractState');

    expect(state).toBe('contract state');
    expect(decode.deserializeLedger10CompactContractState).toHaveBeenCalledWith(read.contractState.serialize(), CALLER);
  });

  it('refuses a v9 state before decoding anything', () => {
    const error = rejectionOf(() =>
      decodeLedger10ContractState(contractStateReadStub('v9'), contractAddress, 'createUnprovenCallTx', 'queryContractState')
    );

    expect(error).toBeInstanceOf(EraMismatchError);
    expect(decode.deserializeLedger10CompactContractState).not.toHaveBeenCalled();
  });
});

describe('decodeLedger10InitialStates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    decode.deserializeLedger10CompactContractState.mockReturnValue('contract state');
    decode.deserializeLedger10Parameters.mockReturnValue('ledger parameters');
    decode.deserializeLedger10ZswapChainState.mockReturnValue('zswap chain state');
  });

  it('decodes the three states a caller passed with the v10 decoder of each kind', () => {
    const states = initialStatesOf('v10');

    const decoded = decodeLedger10InitialStates(states, contractAddress, 'createUnprovenCallTx');

    expect(decoded).toEqual({
      contractState: 'contract state',
      ledgerParameters: 'ledger parameters',
      zswapChainState: 'zswap chain state'
    });
    expect(decode.deserializeLedger10CompactContractState).toHaveBeenCalledWith(
      states.initialContractState.serialize(),
      CALLER
    );
  });

  it.each([
    ['v8', 'ledger8-contract-state-unsupported'],
    ['v9', 'older-contract-state-unsupported']
  ] as const)('refuses a %s contract state with reason %s', (era, reason) => {
    const error = rejectionOf(() =>
      decodeLedger10InitialStates(
        { ...initialStatesOf('v10'), initialContractState: initialStatesOf(era).initialContractState },
        contractAddress,
        'createUnprovenCallTx'
      )
    );

    expect(error).toBeInstanceOf(EraMismatchError);
    expect(error).toMatchObject({ reason });
    expect(decode.deserializeLedger10CompactContractState).not.toHaveBeenCalled();
  });

  // The zswap chain state and the ledger parameters carry the SAME tag in v9 and v10 (#1865), so
  // the era each names is the only thing that can refuse a v9 one here.
  it.each(['initialZswapChainState', 'ledgerParameters'] as const)(
    'refuses a v9 %s passed beside a v10 contract state, naming the option',
    (option) => {
      const error = rejectionOf(() =>
        decodeLedger10InitialStates(
          { ...initialStatesOf('v10'), [option]: initialStatesOf('v9')[option] },
          contractAddress,
          'createUnprovenCallTx'
        )
      );

      expect(error).toBeInstanceOf(InvalidArgumentError);
      expect(String(error)).toContain(`options.${option}`);
      expect(String(error)).toContain('v9');
      expect(decode.deserializeLedger10CompactContractState).not.toHaveBeenCalled();
    }
  );
});
