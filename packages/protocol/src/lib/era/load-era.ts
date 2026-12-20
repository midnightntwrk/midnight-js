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

import * as ledgerV10 from '@midnightntwrk/ledger-v10';

import { UnknownLedgerEraError } from '../../errors';
import { decodeContractStateWith, extractStateWith } from '../shared/contract-state';
import type { LedgerEra } from '../shared/ledger-version';
import { composeEraLedger8CallTx, composeEraLedger8DeployTx } from '../v8/adapt';
import { loadLedger8Protocol } from '../v8/load';
import { composeLedger9CallTx, composeLedger9DeployTx } from '../v9/compose';
import { loadLedger9Protocol } from '../v9/load';
import { composeLedger10CallTx, composeLedger10DeployTx } from '../v10/compose';
import { extractLedger8EncodedStateValue, extractLedger9EncodedStateValue,extractLedger10EncodedStateValue } from './envelope';
import type { LedgerEraFacade } from './era';

// The compose vocabulary travels with the facade; adds no eager graph (see ModuleGraphAndLazyLoading).
export type {
  CallTranscriptSource,
  ComposeCallEntry,
  ComposeCallOptions,
  ComposeCallResultPojo,
  ComposeDeployOptions,
  DeployResultPojo,
  LedgerParametersOption,
  PartitionContext,
  PartitionedCallTranscript,
  ZswapOfferFactory
} from '../shared/compose-types';
export { INITIAL_LEDGER_PARAMETERS } from '../shared/compose-types';
export type { ContractBalance, ContractEntryPointPojo, ContractStatePojo } from '../shared/contract-state';
export type { LedgerEraFacade } from './era';

// One memo slot per era, never one shared slot, and both era objects are frozen --
// see SharedTableDiscipline and EraBoundary.
let ledger8EraPromise: Promise<LedgerEraFacade> | undefined;
let ledger9EraPromise: Promise<LedgerEraFacade> | undefined;
let ledger10EraPromise: Promise<LedgerEraFacade> | undefined;

/** The v10 era. Wholly synchronous -- see the EraBoundary document. */
const createLedger10Era = (): LedgerEraFacade => {
  const era: LedgerEraFacade = {
    version: 'v10',
    extractState: (raw) => extractStateWith(raw, 'v10', extractLedger10EncodedStateValue),
    decodeContractState: (raw) => decodeContractStateWith(raw, 'v10', ledgerV10),
    composeCallTx: composeLedger10CallTx,
    composeDeployTx: composeLedger10DeployTx
  };

  return Object.freeze(era);
};

// Acquires ledger 9 up front so the era's methods stay synchronous; see EraBoundary. Ledger 9 is a
// RETAINED era since v10 was bound, so it loads on first use exactly as ledger 8 does.
const createLedger9Era = async (): Promise<LedgerEraFacade> => {
  const v9 = await loadLedger9Protocol();

  const era: LedgerEraFacade = {
    version: 'v9',
    extractState: (raw) => extractStateWith(raw, 'v9', (bytes) => extractLedger9EncodedStateValue(bytes, v9.ContractState)),
    decodeContractState: (raw) => decodeContractStateWith(raw, 'v9', v9),
    composeCallTx: (options) => composeLedger9CallTx(options, v9),
    composeDeployTx: (options) => composeLedger9DeployTx(options, v9)
  };

  return Object.freeze(era);
};

// Acquires ledger 8 up front so the era's methods stay synchronous; see EraBoundary.
const createLedger8Era = async (): Promise<LedgerEraFacade> => {
  const v8 = await loadLedger8Protocol();

  const era: LedgerEraFacade = {
    version: 'v8',
    extractState: (raw) => extractStateWith(raw, 'v8', (bytes) => extractLedger8EncodedStateValue(bytes, v8.ContractState)),
    decodeContractState: (raw) => decodeContractStateWith(raw, 'v8', v8),
    composeCallTx: (options) => composeEraLedger8CallTx(options, v8),
    composeDeployTx: (options) => composeEraLedger8DeployTx(options, v8)
  };

  return Object.freeze(era);
};

/**
 * Resolves one ledger era to a {@link LedgerEraFacade} bound to it. Pass the
 * era resolved from a record (`versionOfRecord`) or the network head
 * (`latestNetworkLedgerVersion`).
 * Memoised per era; a failed acquisition of a RETAINED era (v8, v9) is not memoised.
 *
 * @param version The era to resolve.
 * @returns The frozen facade, the same object on every call for that era.
 * @throws UnknownLedgerEraError (as a rejection) if `version` is not in `LEDGER_ERAS`.
 * @throws Ledger8RuntimeMissingError (as a rejection) if ledger 8 cannot be acquired.
 * @throws Ledger9RuntimeMissingError (as a rejection) if ledger 9 cannot be acquired.
 * @see {@link EraBoundary}
 * @see {@link SharedTableDiscipline}
 */
export const loadLedgerEra = (version: LedgerEra): Promise<LedgerEraFacade> => {
  switch (version) {
    case 'v10':
      return (ledger10EraPromise ??= Promise.resolve(createLedger10Era()));
    case 'v9':
      return (ledger9EraPromise ??= createLedger9Era().catch((error: unknown) => {
        ledger9EraPromise = undefined;
        throw error;
      }));
    case 'v8':
      return (ledger8EraPromise ??= createLedger8Era().catch((error: unknown) => {
        ledger8EraPromise = undefined;
        throw error;
      }));
    default: {
      // `const unhandled: never` is a compile-time exhaustiveness gate, and the
      // runtime rejection is not redundant with it -- see SharedTableDiscipline.
      const unhandled: never = version;
      return Promise.reject(new UnknownLedgerEraError(unhandled));
    }
  }
};
