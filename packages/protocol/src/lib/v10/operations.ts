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

import { ComposeOptionError } from '../../errors';
import type { ContractEntryPointPojo } from '../shared/contract-state';

/**
 * Re-expresses entry points as a ledger 10 contract state, so a keep-state call has an operation
 * registry the ledger 10 composer can read.
 *
 * Named by the era it WRITES. The entry points are era-neutral `ContractEntryPointPojo`s, so any
 * older artifact's registry can cross onto a ledger 10 head through this — ledger 8's and ledger
 * 9's alike.
 *
 * @param entryPoints The entry points the contract declares, as the serving era's facade decoded them.
 * @returns The serialized ledger 10 contract state carrying the registry, and nothing else.
 * @throws ComposeOptionError Naming `'contractStateBytes'` when no entry point carries a key.
 * @see {@link CrossEraOperationRegistry}
 */
// The operation registry crosses the fork, not the state; see CrossEraOperationRegistry.
export const reexpressOperationsForLedger10 = (entryPoints: readonly ContractEntryPointPojo[]): Uint8Array => {
  const state = new ledgerV10.ContractState();
  let registered = 0;

  for (const entryPoint of entryPoints) {
    // A blank slot is skipped, not refused; see CrossEraOperationRegistry.
    if (entryPoint.verifierKey === undefined) {
      continue;
    }
    const operation = new ledgerV10.ContractOperation();
    operation.verifierKey = entryPoint.verifierKey;
    state.setOperation(entryPoint.circuitId, operation);
    registered += 1;
  }

  if (registered === 0) {
    throw new ComposeOptionError('v10', 'contractStateBytes');
  }

  return state.serialize();
};
