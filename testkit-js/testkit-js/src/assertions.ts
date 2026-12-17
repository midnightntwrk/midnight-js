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

import type {
  Ledger9CallTxOptions,
  Ledger9DeployContractOptions,
  Ledger9DeployTxOptions,
  Ledger9FinalizedCallTxData,
  Ledger9FinalizedDeployTxData,
  Ledger9FoundDeployTxData,
  Ledger9FoundDeployTxPublicData} from '@midnightntwrk/midnight-js-contracts';
import { type Bindingish, type Proofish, type Signaturish, Transaction } from '@midnightntwrk/midnight-js-protocol/v9';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { ContractState, type StateValue } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import {
  type Ledger9FinalizedTxData,
  type Ledger10FinalizedTxData,
  type MidnightProviders,
  type PrivateStateId,
  SucceedEntirely
} from '@midnightntwrk/midnight-js-types';
import { assertDefined } from '@midnightntwrk/midnight-js-utils';

export const stateValueEqual = (a: StateValue, b: StateValue): boolean => {
  return a.toString(false) === b.toString(false);
};

export const txsEqual = <S extends Signaturish, P extends Proofish, B extends Bindingish>(a: Transaction<S, P, B>, b: Transaction<S, P, B>): boolean => {
  return a.toString(false) === b.toString(false);
};

// Narrowed to the FOUND shape, not the finalized one: a found deploy's state is read back from
// chain, so its era follows the head and widens to v10 once the head crosses the ledger 10 fork,
// while the deploy RECORD this narrows on stays v9 (#1872).
const ledger9DeployPublicData = <C extends Contract.Any>(
  foundDeployTxData: Ledger9FoundDeployTxData<C>
): Ledger9FoundDeployTxPublicData => {
  const found = foundDeployTxData.public;
  if (found.era !== 'v9') {
    throw new Error(`expected a contract deployed in ledger 9, found one recorded in '${found.era}'`);
  }
  return found;
};

export const expectFoundAndDeployedTxPublicDataEqual = <C extends Contract.Any>(
  deployTxData: Ledger9FinalizedDeployTxData<C>,
  foundDeployTxData: Ledger9FoundDeployTxData<C>
): void => {
  const found = ledger9DeployPublicData(foundDeployTxData);
  expect(
    stateValueEqual(deployTxData.public.initialContractState.deserialize({ v9: ContractState }).data.state, found.initialContractState.deserialize({ v9: ContractState }).data.state)
  ).toBeTruthy();
  expect(deployTxData.public.contractAddress).toEqual(found.contractAddress);
  expect(deployTxData.public.blockHash).toEqual(found.blockHash);
  expect(deployTxData.public.blockHeight).toEqual(found.blockHeight);
  expect(deployTxData.public.txHash).toEqual(found.txHash);
  expect(deployTxData.public.identifiers).toEqual(found.identifiers);
  expect(deployTxData.public.status).toEqual(found.status);
  expect(
    txsEqual(deployTxData.public.tx.deserialize({ v9: Transaction }), found.tx.deserialize({ v9: Transaction }))
  ).toBeTruthy();
};

export const expectFoundAndDeployedTxPrivateDataEqual = <C extends Contract.Any>(
  deployTxData: Ledger9FinalizedDeployTxData<C>,
  foundDeployTxData: Ledger9FoundDeployTxData<C>
): void => {
  // For our purposes, we always find with the same private state that the contract is deployed with
  // so this comparison is justified.
  expect(deployTxData.private.initialPrivateState).toEqual(foundDeployTxData.private.initialPrivateState);
};

export const expectFoundAndDeployedTxDataEqual = <C extends Contract.Any>(
  deployTxData: Ledger9FinalizedDeployTxData<C>,
  foundDeployTxData: Ledger9FoundDeployTxData<C>
): void => {
  expectFoundAndDeployedTxPublicDataEqual(deployTxData, foundDeployTxData);
  expectFoundAndDeployedTxPrivateDataEqual(deployTxData, foundDeployTxData);
};

export const expectFoundAndDeployedStatesEqual = async <C extends Contract.Any>(
  providers: MidnightProviders<Contract.ProvableCircuitId<C>, PrivateStateId, Contract.PrivateState<C> | unknown>,
  deployTxData: Ledger9FinalizedDeployTxData<C>,
  foundDeployTxData: Ledger9FoundDeployTxData<C>,
  privateStateId?: PrivateStateId,
  initialPrivateState?: Contract.PrivateState<C>
): Promise<void> => {
  const found = ledger9DeployPublicData(foundDeployTxData);
  const deployedLedgerState = await providers.publicDataProvider.queryContractState(
    deployTxData.public.contractAddress
  );
  assertDefined(deployedLedgerState);
  const state = deployedLedgerState.contractState.deserialize({ v9: ContractState });
  expect(stateValueEqual(state.data.state, found.initialContractState.deserialize({ v9: ContractState }).data.state)).toBeTruthy();
  if (privateStateId) {
    const privateState = await providers.privateStateProvider
      .forContract(deployTxData.public.contractAddress)
      .get(privateStateId);
    expect(privateState).toEqual(foundDeployTxData.private.initialPrivateState);
    if (initialPrivateState !== undefined) {
      expect(privateState).toEqual(initialPrivateState);
    }
  }
};

// Takes a record of EITHER post-fork era: every field it reads is on the shared base, and a ledger
// 9 contract's call is recorded by whichever ledger the head was on (#1872).
export const expectSuccessfulTxData = (finalizedTxData: Ledger9FinalizedTxData | Ledger10FinalizedTxData): void => {
  expect(finalizedTxData.status).toEqual(SucceedEntirely);
  expect(finalizedTxData.tx).toBeTruthy();
  expect(finalizedTxData.txId).toBeTruthy();
  expect(finalizedTxData.txHash).toBeTruthy();
  expect(finalizedTxData.blockHeight).toBeTruthy();
  expect(finalizedTxData.blockHash).toBeTruthy();
};

/**
 * Narrows a result of this framework to its ledger 9 variant, refusing any other era.
 *
 * `deployContract`, `findDeployedContract` and the call interfaces answer with the variant of the
 * era the NETWORK HEAD was on, which no type can predict — a ledger 9 and a ledger 10 contract are
 * the same TypeScript shape, so the era is settled at runtime. This testkit's assertions, and the
 * wallet provider behind them, serve ledger 9, so a result of another era is a mistake worth
 * naming here rather than a cast worth hiding.
 *
 * @param value Any result carrying the `era` it was produced in.
 * @returns The same value, typed as its ledger 9 variant.
 * @throws Error naming the era received, if it is not `v9`.
 */
export const atLedger9 = <T extends { readonly era: LedgerEra }>(value: T): Extract<T, { readonly era: 'v9' }> => {
  // A type predicate rather than a cast, so the narrowing is the compiler's and not an assertion
  // this function makes about bytes it never looked at.
  const isLedger9 = (candidate: T): candidate is Extract<T, { readonly era: 'v9' }> => candidate.era === 'v9';
  if (!isLedger9(value)) {
    throw new Error(
      `this testkit asserts against a ledger 9 network, but the result it was handed was produced in the '${value.era}' era. ` +
        'Run these assertions against a ledger 9 head, or use the assertions of the era the head is on.'
    );
  }
  return value;
};

export const expectSuccessfulDeployTx = async <C extends Contract.Any>(
  providers: MidnightProviders<Contract.ProvableCircuitId<C>, PrivateStateId, Contract.PrivateState<C> | unknown>,
  deployTxData: Ledger9FinalizedDeployTxData<C>,
  deployTxOptions?: Ledger9DeployContractOptions<C> | Ledger9DeployTxOptions<C>
): Promise<void> => {
  expectSuccessfulTxData(deployTxData.public);
  expect(deployTxData.public.contractAddress).toBeTruthy();
  const deployedLedgerState = await providers.publicDataProvider.queryContractState(
    deployTxData.public.contractAddress
  );
  assertDefined(deployedLedgerState);
  const state = deployedLedgerState.contractState.deserialize({ v9: ContractState });
  expect(stateValueEqual(deployTxData.public.initialContractState.deserialize({ v9: ContractState }).data.state, state.data.state)).toBeTruthy();
  expect(deployTxData.public.initialContractState).toBeTruthy();

  // Checks that the signing key and private state passed in the deploy configuration
  // were stored correctly.
  if (deployTxOptions) {
    if (deployTxOptions.signingKey) {
      expect(deployTxData.private.signingKey).toEqual(deployTxOptions.signingKey);
      const storedSigningKey = await providers.privateStateProvider.getSigningKey(deployTxData.public.contractAddress);
      expect(storedSigningKey).toBeDefined();
      expect(storedSigningKey).toEqual(deployTxOptions.signingKey);
    }
    // We only test contracts that pass 'initialPrivateState' through the contract constructor unchanged
    // so this equality comparison is justified.
    if ('privateStateId' in deployTxOptions && 'initialPrivateState' in deployTxOptions) {
      // `DeployContractOptionsBase` declares both members as `undefined`, so these `in` checks narrow
      // to presence only; both deploy entry points refuse an undefined id, so this only narrows the type.
      const { privateStateId, initialPrivateState } = deployTxOptions;
      assertDefined(privateStateId, "'privateStateId' was given as undefined");
      expect(deployTxData.private.initialPrivateState).toEqual(initialPrivateState);
      const storedPrivateState = await providers.privateStateProvider
        .forContract(deployTxData.public.contractAddress)
        .get(privateStateId);
      expect(storedPrivateState).toBeDefined();
      expect(storedPrivateState).toEqual(initialPrivateState);
    }
  }
};

export const expectSuccessfulCallTx = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: MidnightProviders<Contract.ProvableCircuitId<C>, PrivateStateId, Contract.PrivateState<C> | unknown>,
  callTxData: Ledger9FinalizedCallTxData<C, PCK>,
  callTxOptions?: Ledger9CallTxOptions<C, PCK>,
  nextPrivateState?: Contract.PrivateState<C>
): Promise<void> => {
  expectSuccessfulTxData(callTxData.public);
  expect(callTxData.public.nextContractState).toBeTruthy();
  expect(callTxData.private.nextZswapLocalState).toBeTruthy();
  if (callTxOptions) {
    if ('privateStateId' in callTxOptions) {
      const storedPrivateState = await providers.privateStateProvider
        .forContract(callTxOptions.contractAddress)
        .get(callTxOptions.privateStateId);
      expect(storedPrivateState).toBeDefined();
      expect(storedPrivateState).toEqual(callTxData.private.nextPrivateState);
      if (nextPrivateState) {
        expect(nextPrivateState).toEqual(callTxData.private.nextPrivateState);
      }
    }
  }
};
