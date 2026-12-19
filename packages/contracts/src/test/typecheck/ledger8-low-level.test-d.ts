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

import type { SerializedContractState, SerializedLedgerParameters } from '@midnightntwrk/midnight-js-types';
import { describe, expectTypeOf, it } from 'vitest';

import type { Contract as Twin018Contract } from '../../../../../testkit-js/testkit-js/src/fixtures/hf/twin-contract/compiled/contract/index.js';
import {
  createLedger8UnprovenCallTxFromInitialStates,
  createUnprovenCallTx,
  createUnprovenCallTxFromInitialStates,
  createUnprovenDeployTx,
  createUnprovenDeployTxFromVerifierKeys,
  type Ledger8CallOptionsWithInitialStates,
  type Ledger8ContractProviders,
  type Ledger8FinalizedDeployTxData,
  type Ledger8UnsubmittedCallTxData,
  type Ledger8UnsubmittedDeployTxData,
  type Ledger9CallOptionsWithPrivateState,
  type Ledger9CallTxOptionsWithPrivateStateId,
  type Ledger9ContractProviders,
  type Ledger9DeployTxOptionsBase,
  type Ledger9DeployTxOptionsWithPrivateState,
  type Ledger9DeployTxOptionsWithPrivateStateId,
  type Ledger9FinalizedDeployTxData,
  type Ledger9UnprovenCallTxProvidersWithPrivateState,
  type Ledger9UnprovenDeployTxProviders,
  type Ledger9UnsubmittedCallTxData,
  type Ledger9UnsubmittedDeployTxData,
  type Ledger10FinalizedDeployTxData,
  submitDeployTx
} from '../../index';
// Through the module, not the barrel: the ledger 10 result types are not re-exported from
// `index` yet, while the unprefixed routers above already answer with them.
import type { Ledger10UnsubmittedCallTxData, Ledger10UnsubmittedDeployTxData } from '../../tx-model';
import type { CoinReceiver016Coin, CoinReceiver016Contract, Counter016Contract } from '../ledger8-fixture-types';

declare const zkConfigProvider: Parameters<typeof createLedger8UnprovenCallTxFromInitialStates>[0];
declare const encryptionPublicKey: Parameters<typeof createLedger8UnprovenCallTxFromInitialStates>[2];
declare const coinReceiver: CoinReceiver016Contract;
declare const counter: Counter016Contract;
declare const coin: CoinReceiver016Coin;
declare const contractState: SerializedContractState;
declare const ledgerParameters: SerializedLedgerParameters;

const states = {
  contractAddress: '00'.repeat(32),
  head: 'v9',
  initialContractState: contractState,
  ledgerParameters,
  coinPublicKey: '00'.repeat(32),
  config: { networkId: 'undeployed', ttlSeconds: 60 }
} as const;

describe('createLedger8UnprovenCallTxFromInitialStates', () => {
  it('answers with the ledger 8 unsubmitted call data of the contract and circuit', () => {
    expectTypeOf(
      createLedger8UnprovenCallTxFromInitialStates(
        zkConfigProvider,
        { ...states, compiledContract: coinReceiver, circuitId: 'receive_coin', args: [coin] },
        encryptionPublicKey
      )
    ).resolves.toEqualTypeOf<Ledger8UnsubmittedCallTxData<CoinReceiver016Contract, 'receive_coin'>>();
  });

  it('requires the circuit arguments of a circuit that takes some', () => {
    createLedger8UnprovenCallTxFromInitialStates(
      zkConfigProvider,
      // @ts-expect-error - `receive_coin` takes a coin
      { ...states, compiledContract: coinReceiver, circuitId: 'receive_coin' },
      encryptionPublicKey
    );
  });

  it('refuses circuit arguments of the wrong type', () => {
    createLedger8UnprovenCallTxFromInitialStates(
      zkConfigProvider,
      // @ts-expect-error - a string is not a coin
      { ...states, compiledContract: coinReceiver, circuitId: 'receive_coin', args: ['not a coin'] },
      encryptionPublicKey
    );
  });

  it('takes no arguments for a circuit that has none', () => {
    createLedger8UnprovenCallTxFromInitialStates(
      zkConfigProvider,
      { ...states, compiledContract: counter, circuitId: 'increment' },
      encryptionPublicKey
    );
  });

  it('requires the head era the transaction is built for', () => {
    expectTypeOf<Ledger8CallOptionsWithInitialStates<Counter016Contract, 'increment'>>().toHaveProperty('head');
    expectTypeOf<Ledger8CallOptionsWithInitialStates<Counter016Contract, 'increment'>['head']>().toEqualTypeOf<
      'v8' | 'v9' | 'v10'
    >();
  });

  it('refuses a decoded state labelled with its era, the shape it took before', () => {
    createLedger8UnprovenCallTxFromInitialStates(
      zkConfigProvider,
      {
        ...states,
        compiledContract: counter,
        circuitId: 'increment',
        // @ts-expect-error - a state is a SerializedContractState, as a read returns it
        initialContractState: { era: 'v8', state: contractState }
      },
      encryptionPublicKey
    );
  });

  it('refuses ledger parameters in place of the contract state', () => {
    createLedger8UnprovenCallTxFromInitialStates(
      zkConfigProvider,
      {
        ...states,
        compiledContract: counter,
        circuitId: 'increment',
        // @ts-expect-error - the kinds are not assignable to each other
        initialContractState: ledgerParameters
      },
      encryptionPublicKey
    );
  });
});

declare const counterProviders: Ledger8ContractProviders<Counter016Contract, 'increment'>;

describe('the unprefixed routers answer a ledger 8 contract with the ledger 8 result types', () => {
  it('createUnprovenCallTx', () => {
    expectTypeOf(
      createUnprovenCallTx(counterProviders, { compiledContract: counter, contractAddress: '00'.repeat(32), circuitId: 'increment' })
    ).resolves.toEqualTypeOf<Ledger8UnsubmittedCallTxData<Counter016Contract, 'increment'>>();
  });

  it('createUnprovenDeployTx', () => {
    expectTypeOf(createUnprovenDeployTx(counterProviders, { compiledContract: counter })).resolves.toEqualTypeOf<
      Ledger8UnsubmittedDeployTxData<Counter016Contract>
    >();
  });

  it('submitDeployTx', () => {
    expectTypeOf(submitDeployTx(counterProviders, { compiledContract: counter })).resolves.toEqualTypeOf<
      Ledger8FinalizedDeployTxData<Counter016Contract>
    >();
  });
});

declare const coinPublicKey: Parameters<typeof createUnprovenDeployTxFromVerifierKeys>[1];
declare const config: Parameters<typeof createUnprovenDeployTxFromVerifierKeys>[4];

describe('the ledger 8 overloads of the caller-supplied routers', () => {
  it('createUnprovenCallTxFromInitialStates', () => {
    expectTypeOf(
      createUnprovenCallTxFromInitialStates(
        zkConfigProvider,
        { ...states, compiledContract: counter, circuitId: 'increment' },
        encryptionPublicKey
      )
    ).resolves.toEqualTypeOf<Ledger8UnsubmittedCallTxData<Counter016Contract, 'increment'>>();
  });

  it('createUnprovenDeployTxFromVerifierKeys', () => {
    expectTypeOf(
      createUnprovenDeployTxFromVerifierKeys(zkConfigProvider, coinPublicKey, { compiledContract: counter }, encryptionPublicKey, config)
    ).resolves.toEqualTypeOf<Ledger8UnsubmittedDeployTxData<Counter016Contract>>();
  });
});

type Twin018 = Twin018Contract<{ readonly round: bigint }>;
declare const callProviders018: Ledger9UnprovenCallTxProvidersWithPrivateState<Twin018>;
declare const callOptions018: Ledger9CallTxOptionsWithPrivateStateId<Twin018, 'increment'>;
declare const statesOptions018: Ledger9CallOptionsWithPrivateState<Twin018, 'increment'>;
declare const deployProviders018: Ledger9UnprovenDeployTxProviders<Twin018>;
declare const deployOptions018: Ledger9DeployTxOptionsWithPrivateState<Twin018>;
type PublicTwin = Twin018Contract<undefined>;
declare const publicSubmitProviders: Ledger9ContractProviders<PublicTwin, 'increment', unknown>;
declare const publicSubmitOptions: Ledger9DeployTxOptionsBase<PublicTwin>;
declare const submitProviders018: Ledger9ContractProviders<Twin018>;
declare const submitOptions018: Ledger9DeployTxOptionsWithPrivateStateId<Twin018>;

// A ledger 9 CONTRACT TYPE no longer pins the result to ledger 9: the two post-fork pipelines
// share one `Contract` shape, and which of them runs is decided at run time from the artifact's
// declared on-chain runtime line, not from anything in the type. So the unprefixed routers answer
// with the union, and a caller narrows on `era`. Call the `Ledger9`-prefixed function to get the
// ledger 9 result type back as a static fact.
describe('the unprefixed routers answer a post-fork contract with both post-fork result types', () => {
  it('createUnprovenCallTx', () => {
    expectTypeOf(createUnprovenCallTx(callProviders018, callOptions018)).resolves.toEqualTypeOf<
      Ledger9UnsubmittedCallTxData<Twin018, 'increment'> | Ledger10UnsubmittedCallTxData<Twin018, 'increment'>
    >();
  });

  it('createUnprovenCallTxFromInitialStates', () => {
    expectTypeOf(
      createUnprovenCallTxFromInitialStates(zkConfigProvider, statesOptions018, encryptionPublicKey)
    ).resolves.toEqualTypeOf<
      Ledger9UnsubmittedCallTxData<Twin018, 'increment'> | Ledger10UnsubmittedCallTxData<Twin018, 'increment'>
    >();
  });

  it('createUnprovenDeployTx', () => {
    expectTypeOf(createUnprovenDeployTx(deployProviders018, deployOptions018)).resolves.toEqualTypeOf<
      Ledger9UnsubmittedDeployTxData<Twin018> | Ledger10UnsubmittedDeployTxData<Twin018>
    >();
  });

  it('createUnprovenDeployTxFromVerifierKeys', () => {
    expectTypeOf(
      createUnprovenDeployTxFromVerifierKeys(zkConfigProvider, coinPublicKey, deployOptions018, encryptionPublicKey, config)
    ).resolves.toEqualTypeOf<Ledger9UnsubmittedDeployTxData<Twin018> | Ledger10UnsubmittedDeployTxData<Twin018>>();
  });

  it('submitDeployTx', () => {
    expectTypeOf(submitDeployTx(submitProviders018, submitOptions018)).resolves.toEqualTypeOf<
      Ledger9FinalizedDeployTxData<Twin018> | Ledger10FinalizedDeployTxData<Twin018>
    >();
    expectTypeOf(submitDeployTx(publicSubmitProviders, publicSubmitOptions)).resolves.toEqualTypeOf<
      Ledger9FinalizedDeployTxData<PublicTwin> | Ledger10FinalizedDeployTxData<PublicTwin>
    >();
  });
});
