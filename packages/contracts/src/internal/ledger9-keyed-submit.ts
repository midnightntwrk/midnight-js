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

import { type Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { type Ledger9FinalizedTxData, type Ledger10FinalizedTxData } from '@midnightntwrk/midnight-js-types';

import { type Ledger9UnconfirmedError, type Ledger10UnconfirmedError } from '../errors';
import {
  type Ledger9PayloadSubmitOptions,
  type Ledger9SubmitTxProviders,
  type Ledger10PayloadSubmitOptions,
  type Ledger10SubmitTxProviders,
  submitLedger9PayloadAsync,
  submitLedger10PayloadAsync,
  watchLedger9Payload,
  watchLedger10Payload
} from '../submit-tx';
import { atProviderMethod } from './submit-payload';

/**
 * @internal Submits a v9 transaction that carries a signing key and waits for its record. Any failure
 * of the `submitTx` call itself, or of the wait, is raised as the {@link Ledger9UnconfirmedError}
 * `unconfirmed` builds, because the node may have the transaction; earlier failures propagate unchanged.
 */
export const submitLedger9KeyedPayload = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitTxProviders<C, PCK>,
  options: Ledger9PayloadSubmitOptions<PCK>,
  unconfirmed: (cause: unknown) => Ledger9UnconfirmedError
): Promise<Ledger9FinalizedTxData> => {
  const txId = await submitLedger9PayloadAsync(providers, options, async (call) => {
    try {
      return await atProviderMethod('submitTx', options.circuitId, call);
    } catch (error) {
      throw unconfirmed(error);
    }
  });
  try {
    return await watchLedger9Payload(providers, txId, options.circuitId);
  } catch (error) {
    throw unconfirmed(error);
  }
};

/**
 * @internal Submits a v10 transaction that carries a signing key and waits for its record. Any failure
 * of the `submitTx` call itself, or of the wait, is raised as the {@link Ledger10UnconfirmedError}
 * `unconfirmed` builds, because the node may have the transaction; earlier failures propagate unchanged.
 */
export const submitLedger10KeyedPayload = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger10SubmitTxProviders<C, PCK>,
  options: Ledger10PayloadSubmitOptions<PCK>,
  unconfirmed: (cause: unknown) => Ledger10UnconfirmedError
): Promise<Ledger10FinalizedTxData> => {
  const txId = await submitLedger10PayloadAsync(providers, options, async (call) => {
    try {
      return await atProviderMethod('submitTx', options.circuitId, call);
    } catch (error) {
      throw unconfirmed(error);
    }
  });
  try {
    return await watchLedger10Payload(providers, txId, options.circuitId);
  } catch (error) {
    throw unconfirmed(error);
  }
};
