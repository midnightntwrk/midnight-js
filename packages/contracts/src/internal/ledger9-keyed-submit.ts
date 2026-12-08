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
import { type Ledger9FinalizedTxData } from '@midnightntwrk/midnight-js-types';

import { type Ledger9UnconfirmedError, ProviderFailedError } from '../errors';
import {
  type Ledger9PayloadSubmitOptions,
  type Ledger9SubmitTxProviders,
  submitLedger9PayloadAsync,
  watchLedger9Payload
} from '../submit-tx';

const reachedTheNode = (error: unknown): boolean => error instanceof ProviderFailedError && error.method === 'submitTx';

/**
 * @internal Submits a v9 transaction that carries a signing key and waits for its record. A rejected
 * submission or a failed wait is raised as the {@link Ledger9UnconfirmedError} `unconfirmed` builds,
 * so the key is never lost with it; failures before the node got the transaction propagate unchanged.
 */
export const submitLedger9KeyedPayload = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitTxProviders<C, PCK>,
  options: Ledger9PayloadSubmitOptions<PCK>,
  unconfirmed: (cause: unknown) => Ledger9UnconfirmedError
): Promise<Ledger9FinalizedTxData> => {
  let txId: string;
  try {
    txId = await submitLedger9PayloadAsync(providers, options);
  } catch (error) {
    throw reachedTheNode(error) ? unconfirmed(error) : error;
  }
  try {
    return await watchLedger9Payload(providers, txId, options.circuitId);
  } catch (error) {
    throw unconfirmed(error);
  }
};
