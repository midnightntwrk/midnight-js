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

import type { ZswapChainState } from '@midnightntwrk/midnight-js-protocol/v9';
import type {
  ContractAddress,
  ContractState,
  ContractStateProvider
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { PublicDataProvider } from '@midnightntwrk/midnight-js-types';

import { decodeLedger9PublicStates } from '../era';

/**
 * The chain-side state of one cross-contract callee, as of the resolver's block.
 */
export interface ResolvedCalleeState {
  /**
   * The callee's contract state — its ledger data and its `ContractOperation`s.
   */
  readonly contractState: ContractState;
  // The callee's own view of the commitment tree: the root's view collapses other contracts' leaves.
  readonly zswapChainState: ZswapChainState;
}

/**
 * A {@link ContractStateProvider} backed by a {@link PublicDataProvider}, together with the
 * contract states it resolved while a circuit executed.
 */
export interface CalleeStateResolver {
  /**
   * The state provider passed to the circuit runtime to resolve cross-contract call targets.
   */
  readonly stateProvider: ContractStateProvider;
  // Filled as the runtime resolves callees; reused after execution without a second indexer read.
  // Keyed by `string` to stay agnostic of the branded `ContractAddress` types.
  readonly resolvedStates: ReadonlyMap<string, ResolvedCalleeState>;
  // The root state's block, so `parentBlockHash` has one source.
  readonly blockHash: string;
}

// Lazy callee resolution in the single circuit run, all at the root state's block, each with
// `queryZSwapAndContractState` so the read stays atomic (see CrossContractOffers). A `null` read
// resolves to `undefined`, which the runtime reports as an unresolved call.
export const makeCalleeStateResolver = (
  publicDataProvider: PublicDataProvider,
  blockHash: string
): CalleeStateResolver => {
  const resolvedStates = new Map<string, ResolvedCalleeState>();
  const stateProvider: ContractStateProvider = {
    getContractState: async (_blockHash: string, address: ContractAddress): Promise<ContractState | undefined> => {
      const key = String(address);
      const cached = resolvedStates.get(key);
      if (cached !== undefined) {
        return cached.contractState;
      }
      const resolved = await publicDataProvider.queryZSwapAndContractState(address, {
        type: 'blockHash',
        blockHash
      });
      if (resolved === null) {
        return undefined;
      }
      const {
        states: { zswapChainState, contractState }
      } = await decodeLedger9PublicStates(resolved, address, 'makeCalleeStateResolver');
      resolvedStates.set(key, { contractState, zswapChainState });
      return contractState;
    }
  };
  return { stateProvider, resolvedStates, blockHash };
};
