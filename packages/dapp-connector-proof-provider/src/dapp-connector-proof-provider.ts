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
import { type CostModel, Transaction as Transaction10 } from '@midnightntwrk/midnight-js-protocol/v10';
import {
  createProofProviderFromHandlers,
  type ProofProvider,
  type ProveTxConfig,
  type ZKConfigProvider,
  type ZKConfigRegistry
} from '@midnightntwrk/midnight-js-types';

import { type DAppConnectorProvingAPI, dappConnectorProvingProvider } from './dapp-connector-proving-provider';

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
 * Combines a wallet-backed {@link dappConnectorProvingProvider} with the given `costModel`
 * to produce a transaction-level proof provider. The wallet's proving provider is obtained
 * once during initialization and reused for all subsequent `proveTx` calls.
 *
 * @typeParam K - Union of circuit identifier strings defined by the contract.
 * @param api - DApp Connector wallet API exposing `getProvingProvider`.
 * @param zkConfigProvider - A single {@link ZKConfigProvider} or a multi-source
 * {@link ZKConfigRegistry} that supplies ZK configuration artifacts and key material. A registry is
 * required to prove transactions that make cross-contract calls, which carry one proof per contract
 * in the call tree.
 * @param costModel - Cost model for proving a v10 transaction. Not used for v8 or v9, each of which
 * proves with its own era's initial cost model (see ADR 0014).
 * @returns A {@link ProofProvider} whose `proveTx` method delegates to the wallet.
 * @throws InvalidArgumentError raised by `proveTx`, before any proving starts, if
 * `proveTxConfig.timeout` is set (including `0`): the wallet proving API takes no timeout.
 * @throws Ledger8RuntimeMissingError raised by `proveTx` on a ledger 8 request if the v8 runtime cannot be loaded.
 */
export const dappConnectorProofProvider = async <K extends string>(
  api: DAppConnectorProvingAPI,
  zkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry,
  costModel: CostModel,
): Promise<ProofProvider> => {
  const provingProvider = await dappConnectorProvingProvider(api, zkConfigProvider);
  return createProofProviderFromHandlers({
    v8: async (tx, config) => {
      refuseTimeout(config);
      return proveLedger8Transaction(tx.deserialize({ v8: (await loadLedger8Protocol()).Transaction }), provingProvider);
    },
    v9: (tx, config) => {
      refuseTimeout(config);
      // An older era proves with its own initial cost model: `costModel` is the current era's, and
      // the two ledgers' cost models are unrelated types.
      return tx.deserialize({ v9: Transaction }).prove(provingProvider, CostModel9.initialCostModel());
    },
    v10: (tx, config) => {
      refuseTimeout(config);
      return tx.deserialize({ v10: Transaction10 }).prove(provingProvider, costModel);
    }
  });
};
