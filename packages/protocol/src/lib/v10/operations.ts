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
