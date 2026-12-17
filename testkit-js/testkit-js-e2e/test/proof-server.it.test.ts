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
  createUnprovenCallTxFromInitialStates,
  createUnprovenDeployTxFromVerifierKeys
} from '@midnightntwrk/midnight-js-contracts';
import { DEFAULT_CONFIG, httpClientProofProvider } from '@midnightntwrk/midnight-js-http-client-proof-provider';
import { NodeZkConfigProvider } from '@midnightntwrk/midnight-js-node-zk-config-provider';
import {
  ContractCall,
  ContractDeploy,
  LedgerParameters,
  LedgerState,
  type Proof,
  sampleCoinPublicKey,
  sampleEncryptionPublicKey,
  Transaction,
  type UnprovenTransaction,
  WellFormedStrictness,
  ZswapChainState
} from '@midnightntwrk/midnight-js-protocol/v9';
import { sampleSigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import {
  type Ledger9UnboundTransaction,
  LedgerTransaction,
  type ProofProvider,
  type ProveTxConfig,
  SerializedLedgerParameters,
  SerializedZswapChainState
} from '@midnightntwrk/midnight-js-types';
import {
  atLedger9,
  createLogger,
  DynamicProofServerContainer,
  type ProofServerContainer
} from '@midnightntwrk/testkit-js';
import path from 'path';

import { createInitialPrivateState } from '../src/contract/witnesses';
import * as api from '../src/counter-api';
import { CounterConfiguration } from '../src/counter-api';
import type { CounterCircuit } from '../src/types/counter-types';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `proof_server_${new Date().toISOString()}.log`)
);

const MIDNIGHT_CONFIG = { networkId: 'undeployed', ttlSeconds: 3600 };

describe('Proof server integration', () => {
  const circuitId = 'increment';
  const privateStateZero = createInitialPrivateState(0);

  let proofServerContainer: ProofServerContainer;
  let proofProvider: ProofProvider;
  let unprovenDeployTx: UnprovenTransaction;
  let unprovenCallTx: UnprovenTransaction;
  let zkConfigProvider: NodeZkConfigProvider<CounterCircuit>;

  // `proveTx` carries a transaction handle in both directions. This suite only
  // ever sends v9 transactions, so it seals the request and decodes the v9
  // response once here, keeping every assertion below written against the
  // plain ledger transaction.
  const proveLedger9 = async (unprovenTx: UnprovenTransaction, config?: ProveTxConfig): Promise<Ledger9UnboundTransaction> =>
    (await proofProvider.proveTx(LedgerTransaction.seal('v9', 'Unproven', unprovenTx), config)).deserialize({
      v9: Transaction
    });

  beforeEach(() => {
    logger.info(`Running test=${expect.getState().currentTestName}`);
  });

  beforeAll(async () => {
    proofServerContainer = await DynamicProofServerContainer.start(logger);
    zkConfigProvider = new NodeZkConfigProvider<CounterCircuit>(new CounterConfiguration().zkConfigPath);
    proofProvider = httpClientProofProvider(proofServerContainer.getUrl(), zkConfigProvider);
    const coinPublicKey = sampleCoinPublicKey();
    const encryptionPublicKey = sampleEncryptionPublicKey();
    const signingKey = sampleSigningKey();
    const unprovenDeployTxResult = atLedger9(
      await createUnprovenDeployTxFromVerifierKeys(
        zkConfigProvider,
        coinPublicKey,
        {
          compiledContract: api.CompiledCounterContract,
          initialPrivateState: privateStateZero,
          signingKey
        },
        encryptionPublicKey,
        MIDNIGHT_CONFIG
      )
    );
    unprovenDeployTx = unprovenDeployTxResult.private.unprovenTx.deserialize({ v9: Transaction });
    const unprovenCallTxResult = atLedger9(
      await createUnprovenCallTxFromInitialStates(
        zkConfigProvider,
        {
          compiledContract: api.CompiledCounterContract,
          circuitId,
          contractAddress: unprovenDeployTxResult.public.contractAddress,
          coinPublicKey,
          initialContractState: unprovenDeployTxResult.public.initialContractState,
          initialZswapChainState: SerializedZswapChainState.fromBytes('v9', new ZswapChainState().serialize()),
          initialPrivateState: unprovenDeployTxResult.private.initialPrivateState,
          ledgerParameters: SerializedLedgerParameters.fromBytes('v9', LedgerParameters.initialParameters().serialize()),
          config: MIDNIGHT_CONFIG
        },
        encryptionPublicKey
      )
    );
    unprovenCallTx = unprovenCallTxResult.private.unprovenTx.deserialize({ v9: Transaction });
  });

  afterAll(async () => {
    await proofServerContainer.stop();
  });

  /**
   * Test successful proof creation for deploy and call transactions.
   *
   * @given A proof server container and proof provider
   * @and Unproven deploy and call transactions with valid configuration
   * @when Creating proofs for both deploy and call transactions
   * @then Should successfully generate proofs for both transaction types
   * @and Should return valid ContractDeploy and ContractCall instances
   */
  test('should create proofs successfully for deploy and call transactions', async () => {
    const provenDeployTx = await proveLedger9(unprovenDeployTx);
    const contractActions = provenDeployTx.intents?.get(1)?.actions;
    expect(contractActions?.length).toEqual(1);
    if (contractActions) {
      expect(contractActions[0]).toBeInstanceOf(ContractDeploy);
    }
    const provenCallTx = await proveLedger9(unprovenCallTx);
    expect(provenCallTx.intents?.size ?? 0).toEqual(1);
    const contractActionsCall = [...provenCallTx.intents!.entries()][0][1].actions;
    expect(contractActionsCall?.length).toEqual(1);
    if (contractActionsCall) {
      expect(contractActionsCall[0]).toBeInstanceOf(ContractCall);
      expect((contractActionsCall[0] as ContractCall<Proof>).entryPoint).toEqual(circuitId);
    }
  });

  test('should create proofs with transactions that has succesfull well-formedness', async () => {
    const zSwapChainState = new ZswapChainState();
    const ledgerState = new LedgerState(MIDNIGHT_CONFIG.networkId, zSwapChainState);
    const strictness = new WellFormedStrictness();
    strictness.verifyContractProofs = false;
    strictness.enforceBalancing = false;
    strictness.verifyNativeProofs = false;

    const provenDeployTx = await proveLedger9(unprovenDeployTx);
    expect(() => provenDeployTx.wellFormed(ledgerState, strictness, new Date())).not.toThrow();

    const provenCallTx = await proveLedger9(unprovenCallTx);
    expect(() => provenCallTx.wellFormed(ledgerState, strictness, new Date())).not.toThrow();
  });

  const numTxsToProve = 5;
  const timeout = numTxsToProve * DEFAULT_CONFIG.timeout;

  /**
   * Test parallel proof generation for multiple transactions.
   *
   * @given A proof provider and multiple identical unproven transactions
   * @and Valid ZKConfig and extended timeout configuration
   * @when Executing multiple proveTx calls in parallel
   * @then Should successfully prove all transactions without errors
   * @and Should return valid ContractCall instances for all results
   */
  test(`should execute ${numTxsToProve} proveTx calls in parallel without errors`, async () => {
    const results = await Promise.all(
      [...Array(numTxsToProve)].map(() =>
        proveLedger9(unprovenCallTx, {
          timeout
        })
      )
    );
    expect(results).toHaveLength(numTxsToProve);
    results.forEach((result) => {
      expect(result).toBeDefined();
      expect(result.intents?.size ?? 0).toEqual(1);
      const contractActions = [...result.intents!.entries()][0][1].actions;
      expect(contractActions).toBeDefined();
      if (contractActions) {
        expect(contractActions).toHaveLength(1);
        expect(contractActions[0]).toBeInstanceOf(ContractCall);
        const call = contractActions[0] as ContractCall<Proof>;
        expect(call.entryPoint).toEqual(circuitId);
      }
    });
  });
});
