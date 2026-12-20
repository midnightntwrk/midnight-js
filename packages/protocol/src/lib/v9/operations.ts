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

import type * as LedgerV9 from '@midnightntwrk/ledger-v9';

import { ComposeOptionError, StateConversionFailedError } from '../../errors';
import {
  type ContractEntryPointPojo,
  type ContractStatePojo,
  describeValue,
  isContractBalance
} from '../shared/contract-state';
import { type Ledger9Protocol, loadLedger9Protocol } from './load';

const LEDGER10_KEY_TAG = new TextEncoder().encode('midnight:verifier-key[v8]:');

// Shared by the two builders below so a registry is registered one way only. Answers how many slots
// carried a key; a BLANK slot is skipped rather than refused (see CrossEraOperationRegistry).
const registerOperations = (
  state: LedgerV9.ContractState,
  entryPoints: readonly ContractEntryPointPojo[],
  v9: Ledger9Protocol
): number => {
  let registered = 0;
  for (const entryPoint of entryPoints) {
    if (entryPoint.verifierKey === undefined) {
      continue;
    }
    const operation = new v9.ContractOperation();
    operation.verifierKey = entryPoint.verifierKey;
    state.setOperation(entryPoint.circuitId, operation);
    registered += 1;
  }
  return registered;
};

/**
 * Rebuilds the contract state a ledger 9 circuit executes against, from state a LATER ledger wrote.
 *
 * Carries the data, the balances and the operation registry, but NOT the maintenance authority, and
 * is asynchronous because ledger 9's WASM loads on first use — see
 * {@link CrossEraOperationRegistry}.
 *
 * @param contractState The state as the serving era's facade decoded it.
 * @returns The serialized ledger 9 contract state, for the caller to decode with its own runtime
 * (ADR 0020).
 * @throws StateConversionFailedError at stage `'state conversion'` if the state carries no usable
 * balance, or if the ledger 9 runtime refuses the decoded state value or a verifier key blob.
 * @throws Ledger9RuntimeMissingError If the `./v9` chunk cannot be imported.
 */
export const rebuildLedger9ExecutableState = async (contractState: ContractStatePojo): Promise<Uint8Array> => {
  // Read once and guarded, never defaulted: an empty map would read as a contract holding nothing.
  const { balance } = contractState;
  if (!isContractBalance(balance)) {
    throw new StateConversionFailedError(
      'state conversion',
      new Error(
        `a contract state carries no usable balance (received ${describeValue(balance)}), so it cannot be ` +
          'executed against. Read it from a contract-state snapshot rather than assembling one; a contract ' +
          'that holds nothing declares an empty Map.'
      )
    );
  }

  // Loaded AFTER the balance guard above, so a call that is about to be refused never pays to
  // instantiate ledger 9's WASM.
  const v9 = await loadLedger9Protocol();
  try {
    const state = new v9.ContractState();
    state.data = new v9.ChargedState(v9.StateValue.decode(contractState.state));
    // Copied rather than shared, so an entry the caller adds or removes afterwards cannot reach a
    // running circuit.
    state.balance = new Map(balance);
    // No refusal on an empty registry, unlike `reexpressOperationsForLedger9`: a state whose slots
    // are all blank is a real state to execute against, and refusing one belongs to composition.
    // An upgraded circuit cannot execute on ledger 9. Keep the other keys and reject malformed ones.
    const compatible = contractState.entryPoints.filter(
      ({ verifierKey }) => !LEDGER10_KEY_TAG.every((byte, index) => verifierKey?.[index] === byte)
    );
    registerOperations(state, compatible, v9);
    return state.serialize();
  } catch (cause) {
    // Every throw inside the block above comes from WASM — the state-value decoder, the two setters
    // and the verifier-key setter all raise bare errors with no `code` — so there is nothing coded
    // to pass through unwrapped, unlike the ledger 8 twin in `../v8/executable.ts`.
    throw new StateConversionFailedError('state conversion', cause);
  }
};

/**
 * The ledger 9 twin of `reexpressOperationsForLedger10`: re-expresses entry points as a ledger 9
 * contract state, so a keep-state call has an operation registry the ledger 9 composer can read.
 *
 * Named by the era it WRITES; the entry points it takes are era-neutral.
 *
 * Asynchronous because ledger 9 is a RETAINED era and its WASM loads on first use.
 *
 * @param entryPoints The entry points the contract declares, as the serving era's facade decoded them.
 * @returns The serialized ledger 9 contract state carrying the registry, and nothing else.
 * @throws ComposeOptionError Naming `'contractStateBytes'` when no entry point carries a key.
 * @throws Ledger9RuntimeMissingError If the `./v9` chunk cannot be imported.
 * @see {@link CrossEraOperationRegistry}
 */
// The operation registry crosses the fork, not the state; see CrossEraOperationRegistry.
export const reexpressOperationsForLedger9 = async (
  entryPoints: readonly ContractEntryPointPojo[]
): Promise<Uint8Array> => {
  const v9 = await loadLedger9Protocol();
  const state = new v9.ContractState();

  if (registerOperations(state, entryPoints, v9) === 0) {
    throw new ComposeOptionError('v9', 'contractStateBytes');
  }

  return state.serialize();
};
