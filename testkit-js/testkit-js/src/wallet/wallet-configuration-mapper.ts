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

import { type LedgerParameters } from '@midnightntwrk/midnight-js-protocol/v9';
import {
  type DefaultConfiguration,
  DefaultForkSchedule,
  InMemoryTransactionHistoryStorage,
  mergeWalletEntries,
  type ProtocolVersion,
  type ResolvedConfiguration,
  WalletEntrySchema
} from '@midnightntwrk/wallet-sdk';

import { type EnvironmentConfiguration } from '../test-environment';

export interface MapperOptions {
  readonly networkId?: string;
  readonly additionalFeeOverhead?: bigint;
  readonly ledgerParams?: LedgerParameters;
}

export const FORK_SCHEDULE: ProtocolVersion.ForkSchedule = DefaultForkSchedule;

export function mapEnvironmentToConfiguration(
  env: EnvironmentConfiguration
): ResolvedConfiguration<DefaultConfiguration> {
  return {
    forks: FORK_SCHEDULE,
    indexerClientConnection: {
      indexerHttpUrl: env.indexer,
      indexerWsUrl: env.indexerWS
    },
    // One prover per era on a chain that crosses a fork, see ADR 0035.
    ...(env.proofServerByEra === undefined
      ? { provingServerUrl: new URL(env.proofServer) }
      : {
          provers: {
            v9: { kind: 'server' as const, url: new URL(env.proofServerByEra.v9) },
            v10: { kind: 'server' as const, url: new URL(env.proofServerByEra.v10) }
          }
        }),
    networkId: env.walletNetworkId,
    relayURL: new URL(env.nodeWS),
    txHistoryStorage: new InMemoryTransactionHistoryStorage(WalletEntrySchema, mergeWalletEntries),
    costParameters: {
      feeBlocksMargin: 5
    }
  };
}
