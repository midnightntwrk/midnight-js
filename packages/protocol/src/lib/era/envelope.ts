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

import type * as OnchainRuntimeV3 from '@midnight-ntwrk/onchain-runtime-v3';
import type * as LedgerV9 from '@midnightntwrk/ledger-v9';
import { ContractState as Ledger10ContractState, type EncodedStateValue } from '@midnightntwrk/ledger-v10';

import { Ledger8RuntimeInvalidError, StateConversionFailedError, UnknownLedgerEraError } from '../../errors';
import type { LedgerEra } from '../../version';

export type { EncodedStateValue };

// The pre-fork `ContractState` statics, injected rather than imported; see InjectedVendorSlices.
export type Ledger8ContractState = Pick<typeof OnchainRuntimeV3.ContractState, 'deserialize'>;

// Ledger 9's, injected for the same reason the pre-fork one is: ledger 9 is a RETAINED era since
// v10 was bound, and a static import here would put its WASM in the eagerly-loaded bundle.
export type Ledger9ContractState = Pick<typeof LedgerV9.ContractState, 'deserialize'>;

/** The retained eras' `ContractState` statics, which this module never imports for itself. */
export interface RetainedContractStates {
  readonly v8: Ledger8ContractState;
  readonly v9: Ledger9ContractState;
}

type EnvelopeDecoder = (raw: Uint8Array, retained: RetainedContractStates) => EncodedStateValue;

// The guard travels WITH the decoder, so an absent or stubbed injection is refused before any
// decode rather than producing one that looks like it worked. See FailClosedDecoding.
export const extractLedger8EncodedStateValue = (
  raw: Uint8Array,
  ledger8ContractState: Ledger8ContractState
): EncodedStateValue => {
  if (typeof ledger8ContractState?.deserialize !== 'function') {
    throw new Ledger8RuntimeInvalidError('ContractState.deserialize');
  }
  try {
    return ledger8ContractState.deserialize(raw).data.state.encode();
  } catch (cause) {
    throw new StateConversionFailedError('v8 state read', cause);
  }
};

// Takes ledger 9's `ContractState` for the same reason the v8 reader takes the pre-fork one.
export const extractLedger9EncodedStateValue = (
  raw: Uint8Array,
  ledger9ContractState: Ledger9ContractState
): EncodedStateValue => {
  try {
    return ledger9ContractState.deserialize(raw).data.state.encode();
  } catch (cause) {
    throw new StateConversionFailedError('v9 state read', cause);
  }
};

// Needs no pre-fork runtime, unlike extractEncodedStateValue.
export const extractLedger10EncodedStateValue = (raw: Uint8Array): EncodedStateValue => {
  try {
    return Ledger10ContractState.deserialize(raw).data.state.encode();
  } catch (cause) {
    throw new StateConversionFailedError('v10 state read', cause);
  }
};

// v8 reads `contract-state[v6]` with onchain-runtime-v3, v9 reads `contract-state[v8]` with
// ledger-v9, v10 reads `contract-state[v9]` with ledger-v10. Null prototype and frozen; see
// SharedTableDiscipline.
const ENVELOPE_DECODERS: Readonly<Record<LedgerEra, EnvelopeDecoder>> = Object.freeze(
  Object.assign(Object.create(null) as Record<LedgerEra, EnvelopeDecoder>, {
    // References to the standalone decoders, not second copies of the same
    // reads -- see FailClosedDecoding.
    v8: (raw: Uint8Array, retained: RetainedContractStates): EncodedStateValue =>
      extractLedger8EncodedStateValue(raw, retained.v8),
    v9: (raw: Uint8Array, retained: RetainedContractStates): EncodedStateValue =>
      extractLedger9EncodedStateValue(raw, retained.v9),
    v10: (raw: Uint8Array): EncodedStateValue => extractLedger10EncodedStateValue(raw)
  } satisfies Record<LedgerEra, EnvelopeDecoder>)
);

// Dispatches by era; the INJECTION guard belongs to each era's own decoder, so a decode never
// depends on another era's runtime being usable. A stubbed or absent injection is still refused
// before any decode — see `extractLedger8EncodedStateValue` and FailClosedDecoding.
export const extractEncodedStateValue = (
  raw: Uint8Array,
  version: LedgerEra,
  retained: RetainedContractStates
): EncodedStateValue => {
  const decoder = ENVELOPE_DECODERS[version];
  if (typeof decoder !== 'function') {
    throw new UnknownLedgerEraError(version);
  }

  // No wrapping layer here, deliberately. Every row of `ENVELOPE_DECODERS` is one of the three
  // standalone readers above, each of which already raises `StateConversionFailedError` at its OWN
  // stage, or refuses its injection before decoding anything. The table is module-private, frozen
  // and null-prototyped, so there is no third-party decoder whose staging could be wrong -- a
  // re-wrap here could only ever double-wrap an error that was already correct.
  // See FailClosedDecoding.
  return decoder(raw, retained);
};
