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

import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createUnprovenCallTxFromInitialStates, createUnprovenDeployTxFromVerifierKeys } from '@midnightntwrk/midnight-js-contracts';
import {
  LedgerParameters,
  sampleCoinPublicKey,
  sampleContractAddress,
  sampleEncryptionPublicKey,
  Transaction,
  type UnprovenTransaction,
  ZswapChainState
} from '@midnightntwrk/midnight-js-protocol/v9';
import { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import {
  type CoinPublicKey,
  createConstructorContext,
  emptyZswapLocalState,
  sampleSigningKey} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { createProverKey,
  createVerifierKey,
  createZKIR,
  type ProverKey,
  SerializedLedgerParameters,
  SerializedZswapChainState,
  type VerifierKey,
  ZKConfigProvider,
  type ZKIR } from '@midnightntwrk/midnight-js-types';
import { parseCoinPublicKeyToHex } from '@midnightntwrk/midnight-js-utils';
import fs from 'fs/promises';

const TEST_CONFIG = { networkId: 'undeployed', ttlSeconds: 3600 };

const currentDir = dirname(fileURLToPath(import.meta.url));

export const resourceDir = `${currentDir}/resources`;

const CONTRACT = `simple`;
const CIRCUIT_ID = 'add';

export const getValidZKConfig = async () => ({
  circuitId: CIRCUIT_ID,
  proverKey: createProverKey(await fs.readFile(`${resourceDir}/compiled/${CONTRACT}/keys/${CIRCUIT_ID}.prover`)),
  verifierKey: createVerifierKey(await fs.readFile(`${resourceDir}/compiled/${CONTRACT}/keys/${CIRCUIT_ID}.verifier`)),
  zkir: createZKIR(await fs.readFile(`${resourceDir}/compiled/${CONTRACT}/zkir/${CIRCUIT_ID}.bzkir`))
});

const createMockContractClass = (contractModule: any, coinPublicKey: CoinPublicKey) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  return class {
    constructor(witnesses: Contract.Witnesses<any>) { // eslint-disable-line @typescript-eslint/no-explicit-any
      const contract = new contractModule.Contract({});

      this.witnesses = witnesses;
      this.initialState = (ctx: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
        currentContractState: contract.initialState(
          createConstructorContext(
            undefined,
            parseCoinPublicKeyToHex(coinPublicKey, TEST_CONFIG.networkId)
          )
        ).currentContractState,
        currentPrivateState: { test: 'mock-private-state' },
        currentZswapLocalState: emptyZswapLocalState(ctx.initialZswapLocalState.coinPublicKey)
      });
      this.circuits = contract.circuits;
      this.provableCircuits = this.circuits;
    }
    initialState;
    circuits;
    provableCircuits;
    witnesses;
  }
}

export const createMockCompiledContract = (contractModule: any, coinPublicKey: CoinPublicKey): CompiledContract.CompiledContract<any, unknown, never> => { // eslint-disable-line @typescript-eslint/no-explicit-any
  return CompiledContract.make(CONTRACT, createMockContractClass(contractModule, coinPublicKey) as any).pipe( // eslint-disable-line @typescript-eslint/no-explicit-any
    CompiledContract.withVacantWitnesses
  ) as unknown as CompiledContract.CompiledContract<any, unknown, never>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

const createMockZKConfigProvider = (): ZKConfigProvider<string> => {
  return new (class extends ZKConfigProvider<string> {
    async getZKIR(_: string): Promise<ZKIR> {
      const config = await getValidZKConfig();
      return Promise.resolve(config.zkir);
    }
    async getProverKey(_: string): Promise<ProverKey> {
      const config = await getValidZKConfig();
      return Promise.resolve(config.proverKey);
    }
    async getVerifierKey(_: string): Promise<VerifierKey> {
      const config = await getValidZKConfig();
      return Promise.resolve(config.verifierKey);
    }
  })();
};

/**
 * Creates a valid UnprovenTransaction for testing using proper object construction
 * from the topic contract instead of binary data.
 */
export const getValidUnprovenTx = async (): Promise<UnprovenTransaction> => {
  const mockZKConfigProvider = createMockZKConfigProvider();
  const contractModule = await import(`${resourceDir}/managed/${CONTRACT}/contract/index.js`);
  const coinPublicKey = sampleCoinPublicKey();
  const mockCompiledContract = createMockCompiledContract(contractModule, coinPublicKey);
  const encryptionPublicKey = sampleEncryptionPublicKey();

  const deploy = await createUnprovenDeployTxFromVerifierKeys(
    mockZKConfigProvider,
    coinPublicKey,
    {
      compiledContract: mockCompiledContract,
      signingKey: sampleSigningKey()
    },
    encryptionPublicKey,
    TEST_CONFIG
  );


  const callOptions = {
    compiledContract: mockCompiledContract,
    circuitId: CIRCUIT_ID,
    contractAddress: sampleContractAddress(),
    coinPublicKey,
    initialContractState: deploy.public.initialContractState,
    initialZswapChainState: SerializedZswapChainState.fromBytes('v9', new ZswapChainState().serialize()),
    ledgerParameters: SerializedLedgerParameters.fromBytes('v9', LedgerParameters.initialParameters().serialize()),
    config: TEST_CONFIG,
    arguments: []
  };

  const result = await createUnprovenCallTxFromInitialStates(
    createMockZKConfigProvider(),
    callOptions,
    encryptionPublicKey
  );

  // The router answers with both post-fork eras; this fixture serves ledger 9 artifacts, so it
  // is the ledger 9 handle that comes back and the ledger 9 decoder that reads it.
  if (result.era !== 'v9') {
    throw new Error(`the ledger 9 fixture produced a ${result.era} call`);
  }

  return result.private.unprovenTx.deserialize({ v9: Transaction });
};
