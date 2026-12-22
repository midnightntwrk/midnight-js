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
import path from 'node:path';

import { deployContract, type DeployedContract } from '@midnightntwrk/midnight-js-contracts';
import { ContractExecutionError } from '@midnightntwrk/midnight-js-protocol/errors';
import { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v10/compact-js';
import { ContractState, type WitnessContext } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import { type MidnightProviders, SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import {
  type ContractConfiguration,
  createLogger,
  getTestEnvironment,
  initializeMidnightProviders,
  type TestEnvironment
} from '@midnightntwrk/testkit-js';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { VERY_SLOW_TEST_TIMEOUT } from '../src/constants';
import {
  Contract as VerifyProofContract,
  type Ledger,
  ledger
} from '../src/contract/compiled-ledger10/verify-proof/contract/index.js';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `contracts_verify_proof_v10era_${new Date().toISOString()}.log`)
);

/**
 * A ledger 10 circuit that verifies another proof (recursive proof verification), proven by the
 * ledger 10 proof server and accepted by a ledger 10 node. The inner proof attests one public
 * input, {@link ATTESTED_VALUE}, against the verifier key compiled into the contract.
 */
const ARTIFACT_PATH = path.resolve(__dirname, '../src/contract/compiled-ledger10/verify-proof');
const INNER_PROOF_PATH = path.resolve(__dirname, '../src/contract/inner-proofs/simple_constraint.json');
const PRIVATE_STATE_ID = 'verifyProofPrivateState';

type VerifyProofPrivateState = Record<string, never>;
type VerifyProofCircuit = 'verify';

const readInnerProof = (): { readonly proof: Uint8Array; readonly attestedValue: bigint } => {
  const bundle: unknown = JSON.parse(readFileSync(INNER_PROOF_PATH, 'utf8'));
  if (
    typeof bundle !== 'object' || bundle === null ||
    !('proof' in bundle) || typeof bundle.proof !== 'string' ||
    !('instance' in bundle) || !Array.isArray(bundle.instance) || typeof bundle.instance[0] !== 'string'
  ) {
    throw new Error(`${INNER_PROOF_PATH} is not an inner proof bundle with a proof and one public input`);
  }
  return { proof: Uint8Array.from(Buffer.from(bundle.proof, 'base64')), attestedValue: BigInt(bundle.instance[0]) };
};

const { proof: INNER_PROOF, attestedValue: ATTESTED_VALUE } = readInnerProof();

const witnesses = {
  innerProof: ({
    privateState
  }: WitnessContext<Ledger, VerifyProofPrivateState>): [VerifyProofPrivateState, Uint8Array] => [
    privateState,
    INNER_PROOF
  ]
};

const CompiledVerifyProof = CompiledContract.make<VerifyProofContract<VerifyProofPrivateState>>(
  'VerifyProof',
  VerifyProofContract<VerifyProofPrivateState>
).pipe(CompiledContract.withWitnesses(witnesses), CompiledContract.withCompiledFileAssets(ARTIFACT_PATH));

class VerifyProofConfiguration implements ContractConfiguration {
  readonly privateStateStoreName = `contracts-verify-proof-v10era-private-store-${Date.now()}`;

  readonly zkConfigPath = ARTIFACT_PATH;
}

const occurrences = (haystack: Uint8Array, needle: Uint8Array): number => {
  const bytes = Buffer.from(haystack);
  let count = 0;
  for (let at = bytes.indexOf(needle); at !== -1; at = bytes.indexOf(needle, at + 1)) count++;
  return count;
};

describe('A ledger 10 contract that verifies an inner proof', () => {
  let testEnvironment: TestEnvironment;
  let providers: MidnightProviders<VerifyProofCircuit, typeof PRIVATE_STATE_ID, VerifyProofPrivateState>;
  let deployed: DeployedContract<VerifyProofContract<VerifyProofPrivateState>>;

  const attestedValueOnChain = async (): Promise<bigint> => {
    const onChain = await providers.publicDataProvider.queryContractState(deployed.deployTxData.public.contractAddress);
    return ledger(onChain!.contractState.deserialize({ v10: ContractState }).data).attestedValue;
  };

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    const environmentConfiguration = await testEnvironment.start();
    const wallet = await testEnvironment.getMidnightWalletProvider();
    providers = initializeMidnightProviders<VerifyProofCircuit, VerifyProofPrivateState>(
      wallet,
      environmentConfiguration,
      new VerifyProofConfiguration()
    );
    deployed = await deployContract(providers, {
      compiledContract: CompiledVerifyProof,
      privateStateId: PRIVATE_STATE_ID,
      initialPrivateState: {}
    });
    logger.info(`Deployed ledger 10 verify-proof at address: ${deployed.deployTxData.public.contractAddress}`);
  }, VERY_SLOW_TEST_TIMEOUT);

  afterAll(async () => {
    await testEnvironment?.shutdown();
  }, VERY_SLOW_TEST_TIMEOUT);

  test(
    'refuses a call whose public input the inner proof does not attest, before anything is submitted',
    async () => {
      // Arrange.
      const before = await attestedValueOnChain();

      // Act.
      const error: unknown = await deployed.callTx.verify(ATTESTED_VALUE + 1n).catch((reason: unknown) => reason);

      // Assert.
      expect(error).toBeInstanceOf(ContractExecutionError);
      expect(error).toHaveProperty('message', expect.stringMatching(/inner proof does not hold/));
      expect(await attestedValueOnChain()).toBe(before);
    },
    VERY_SLOW_TEST_TIMEOUT
  );

  test(
    'is called with the proof its witness supplies, and the node accepts the proven call',
    async () => {
      // Act.
      const called = await deployed.callTx.verify(ATTESTED_VALUE);

      // Assert.
      expect(called.era).toBe('v10');
      expect(called.private.result).toBe(ATTESTED_VALUE);
      expect(occurrences(called.private.unprovenTx.serialize(), INNER_PROOF)).toBe(1);
      expect(called.public.status).toBe(SucceedEntirely);
      expect(await attestedValueOnChain()).toBe(ATTESTED_VALUE);
    },
    VERY_SLOW_TEST_TIMEOUT
  );
});
