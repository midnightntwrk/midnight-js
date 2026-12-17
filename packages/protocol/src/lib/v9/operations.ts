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

import * as ledgerV9 from '@midnightntwrk/ledger-v9';

import { ComposeOptionError, StateConversionFailedError } from '../../errors';
import {
  type ContractEntryPointPojo,
  type ContractStatePojo,
  describeValue,
  isContractBalance
} from '../shared/contract-state';

// Shared by the two builders below so a registry is registered one way only. Answers how many slots
// carried a key; a BLANK slot is skipped rather than refused (see CrossEraOperationRegistry).
const registerOperations = (state: ledgerV9.ContractState, entryPoints: readonly ContractEntryPointPojo[]): number => {
  let registered = 0;
  for (const entryPoint of entryPoints) {
    if (entryPoint.verifierKey === undefined) {
      continue;
    }
    const operation = new ledgerV9.ContractOperation();
    operation.verifierKey = entryPoint.verifierKey;
    state.setOperation(entryPoint.circuitId, operation);
    registered += 1;
  }
  return registered;
};

/**
 * Rebuilds the contract state a ledger 9 circuit executes against, from state a LATER ledger wrote.
 *
 * Needed because the contract-state tag is distinct per era — ledger 9 writes
 * `contract-state[v8]` and ledger 10 writes `contract-state[v9]`, asserted distinct at compile time
 * in `../shared/state-tags.ts` — so a ledger 9 runtime cannot read a ledger 10 state's bytes
 * directly. Its ledger parameters and zswap chain state need no such rebuild: those two tags ARE
 * shared across the eras.
 *
 * Returns bytes rather than a handle, so the caller decodes with its own runtime (ADR 0020) — in
 * practice `compact-runtime-v1`, which reads this ledger's contract-state serialization.
 *
 * The rebuilt state carries the data, the balances and the operation registry. It does NOT carry
 * the maintenance authority, which `ContractStatePojo` does not record: this state is for EXECUTING
 * a circuit, never for signing a maintenance update.
 *
 * @param contractState The state as the serving era's facade decoded it.
 * @returns The serialized ledger 9 contract state.
 * @throws StateConversionFailedError at stage `'state conversion'` if the state carries no usable
 * balance, or if the ledger 9 runtime refuses the decoded state value or a verifier key blob.
 */
export const rebuildLedger9ExecutableState = (contractState: ContractStatePojo): Uint8Array => {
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

  try {
    const state = new ledgerV9.ContractState();
    state.data = new ledgerV9.ChargedState(ledgerV9.StateValue.decode(contractState.state));
    // Copied rather than shared, so an entry the caller adds or removes afterwards cannot reach a
    // running circuit.
    state.balance = new Map(balance);
    // No refusal on an empty registry, unlike `reexpressOperationsForLedger9`: a state whose slots
    // are all blank is a real state to execute against, and refusing one belongs to composition.
    registerOperations(state, contractState.entryPoints);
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
 * @param entryPoints The entry points the contract declares, as the serving era's facade decoded them.
 * @returns The serialized ledger 9 contract state carrying the registry, and nothing else.
 * @throws ComposeOptionError Naming `'contractStateBytes'` when no entry point carries a key.
 * @see {@link CrossEraOperationRegistry}
 */
// The operation registry crosses the fork, not the state; see CrossEraOperationRegistry.
export const reexpressOperationsForLedger9 = (entryPoints: readonly ContractEntryPointPojo[]): Uint8Array => {
  const state = new ledgerV9.ContractState();

  if (registerOperations(state, entryPoints) === 0) {
    throw new ComposeOptionError('v9', 'contractStateBytes');
  }

  return state.serialize();
};
