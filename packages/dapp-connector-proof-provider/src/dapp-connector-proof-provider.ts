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

import type { KeyMaterialProvider, ProvingProvider } from '@midnightntwrk/dapp-connector-api';
import { loadLedger8Protocol } from '@midnightntwrk/midnight-js-protocol';
import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import { proveLedger8Transaction } from '@midnightntwrk/midnight-js-protocol/prove';
import { CostModel as CostModel9, Transaction } from '@midnightntwrk/midnight-js-protocol/v9';
import { CostModel as CostModel10, Transaction as Transaction10 } from '@midnightntwrk/midnight-js-protocol/v10';
import {
  createProofProviderFromHandlers,
  type ProofProvider,
  type ProveTxConfig,
  type ZKConfigProvider,
  type ZKConfigRegistry
} from '@midnightntwrk/midnight-js-types';

import { type DAppConnectorProvingAPI, dappConnectorProvingProvider } from './dapp-connector-proving-provider';

/**
 * The cost model each era proves with. Omit an era to prove with that ledger's
 * own initial cost model, as {@link createLedger9ProofProvider} and
 * {@link createLedger10ProofProvider} do. Ledger 8 has no entry: it proves
 * without a cost model.
 *
 * One slot per era rather than one shared value, because the eras' `CostModel`
 * classes are unrelated types that are STRUCTURALLY IDENTICAL. A single
 * parameter therefore accepts the wrong era's model without a compile error,
 * and the mistake surfaces only inside WASM at proving time, as
 * "expected instance of CostModel". Naming the era at the call site is what
 * makes that a type error instead.
 */
export interface DAppConnectorCostModels {
  /** The cost model ledger 9 transactions prove with. Defaults to ledger 9's initial cost model. */
  readonly v9?: CostModel9;
  /** The cost model ledger 10 transactions prove with. Defaults to ledger 10's initial cost model. */
  readonly v10?: CostModel10;
}

type Assert<T extends true> = T;
type Identical<A, B> = (<T>() => T extends A ? 1 : 0) extends <T>() => T extends B ? 1 : 0 ? true : false;

// The typecheck fails here once the wallet proving surface changes shape; forward a timeout then
// and drop refuseTimeout. See https://github.com/midnightntwrk/midnight-dapp-connector-api/issues/97
type _WalletProvingProviderUnchanged = Assert<
  Identical<
    ProvingProvider,
    {
      check(serializedPreimage: Uint8Array, keyLocation: string): Promise<(bigint | undefined)[]>;
      prove(serializedPreimage: Uint8Array, keyLocation: string, overwriteBindingInput?: bigint): Promise<Uint8Array>;
    }
  >
>;
type _GetProvingProviderUnchanged = Assert<
  Identical<
    DAppConnectorProvingAPI,
    { getProvingProvider(keyMaterialProvider: KeyMaterialProvider): Promise<ProvingProvider> }
  >
>;

const refuseTimeout = (config: ProveTxConfig | undefined): void => {
  if (config?.timeout !== undefined) {
    throw new InvalidArgumentError(
      'proveTxConfig.timeout is not supported by dappConnectorProofProvider: the wallet proving API takes no timeout. ' +
        'See https://github.com/midnightntwrk/midnight-dapp-connector-api/issues/97'
    );
  }
};

/**
 * Creates a {@link ProofProvider} that delegates proving to a DApp Connector wallet.
 *
 * @remarks
 * Combines a wallet-backed {@link dappConnectorProvingProvider} with the given `costModels`
 * to produce a transaction-level proof provider. The wallet's proving provider is obtained
 * once during initialization and reused for all subsequent `proveTx` calls.
 *
 * @typeParam K - Union of circuit identifier strings defined by the contract.
 * @param api - DApp Connector wallet API exposing `getProvingProvider`.
 * @param zkConfigProvider - A single {@link ZKConfigProvider} or a multi-source
 * {@link ZKConfigRegistry} that supplies ZK configuration artifacts and key material. A registry is
 * required to prove transactions that make cross-contract calls, which carry one proof per contract
 * in the call tree.
 * @param costModels - The cost model each era proves with, keyed by era. An era left out proves
 * with its own ledger's initial cost model. Ledger 8 has no entry: it proves without a cost model.
 * Keyed rather than a single value because the eras' `CostModel` classes are structurally
 * identical, so one parameter cannot tell them apart (see {@link DAppConnectorCostModels}).
 * @returns A {@link ProofProvider} whose `proveTx` method delegates to the wallet.
 * @throws InvalidArgumentError raised by `proveTx`, before any proving starts, if
 * `proveTxConfig.timeout` is set (including `0`): the wallet proving API takes no timeout.
 * @throws Ledger8RuntimeMissingError raised by `proveTx` on a ledger 8 request if the v8 runtime cannot be loaded.
 */
export const dappConnectorProofProvider = async <K extends string>(
  api: DAppConnectorProvingAPI,
  zkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry,
  costModels: DAppConnectorCostModels,
): Promise<ProofProvider> => {
  const provingProvider = await dappConnectorProvingProvider(api, zkConfigProvider);
  return createProofProviderFromHandlers({
    v8: async (tx, config) => {
      refuseTimeout(config);
      return proveLedger8Transaction(tx.deserialize({ v8: (await loadLedger8Protocol()).Transaction }), provingProvider);
    },
    v9: (tx, config) => {
      refuseTimeout(config);
      return tx
        .deserialize({ v9: Transaction })
        .prove(provingProvider, costModels.v9 ?? CostModel9.initialCostModel());
    },
    v10: (tx, config) => {
      refuseTimeout(config);
      return tx
        .deserialize({ v10: Transaction10 })
        .prove(provingProvider, costModels.v10 ?? CostModel10.initialCostModel());
    }
  });
};
