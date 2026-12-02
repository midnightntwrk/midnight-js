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

// Owns one decision: whether a submit rejection means the network crossed the fork. Compares eras,
// never integers. Does NOT sanitize: `./submit-payload.ts` already did (see ForkCrossedRemediation).

import { LEDGER_ERAS, type LedgerEra } from '@midnightntwrk/midnight-js-protocol';
import { CONTRACTS_ERROR_CODES, hasErrorCode } from '@midnightntwrk/midnight-js-utils';

import { ForkCrossedDuringOperationError, SubmitRejectionUndiagnosedError,type SubmittedOperation } from '../errors';
import { type BreadcrumbSink, emitHeadResolution } from './breadcrumbs';
import { type HeadEraReading, type HeadVersionSource, readHeadEra } from './era';
import { atProviderMethod, type SubmitRunner } from './submit-payload';

// Timeline position from `LEDGER_ERAS` (oldest first; scoped-era.test.ts pins it), never restated.
const eraPosition = (era: LedgerEra): number => LEDGER_ERAS.indexOf(era);

// Always throws. FORWARD-ONLY verdict by timeline position; only a sanitized `ProviderFailedError`
// is diagnosed (see ForkCrossedRemediation "The four outcomes"), and the re-read is breadcrumbed
// (see "The re-read really is a second reading of the network").
export const handleSubmitRejection = async (
  pdp: HeadVersionSource,
  operation: SubmittedOperation,
  rejection: unknown,
  logger?: BreadcrumbSink
): Promise<never> => {
  // Matched POSITIVELY: "anything not ours" would fail open into a false fork claim.
  if (!hasErrorCode(rejection, CONTRACTS_ERROR_CODES.PROVIDER_FAILED)) {
    throw rejection;
  }

  let freshReading: HeadEraReading;
  try {
    // `readHeadEra`: the breadcrumb reports the raw integer (see ForkCrossedRemediation).
    freshReading = await readHeadEra(pdp);
  } catch (networkVersionReadFailure) {
    // Nothing is dropped: reporting only the transport failure hides what happened to the
    // transaction, and reporting only the rejection claims a diagnosis that was never made.
    throw new SubmitRejectionUndiagnosedError(operation, rejection, {
      reason: 'network-version-read-failed',
      networkVersionReadFailure
    });
  }

  // Reported BEFORE the verdict, so the reading is in the log whichever of the
  // three branches below is taken.
  emitHeadResolution(logger, freshReading, 'post-rejection-re-read');

  const freshEra = freshReading.head;
  const movement = eraPosition(freshEra) - eraPosition(operation.networkVersion);
  if (movement === 0) {
    // Not a fork. Re-thrown exactly as the provider-call wrapper built it.
    throw rejection;
  }
  if (movement < 0) {
    // The head went BACKWARDS, which no chain does. Undiagnosable, not a fork claim.
    throw new SubmitRejectionUndiagnosedError(operation, rejection, { reason: 'network-version-went-backwards', freshEra });
  }

  throw new ForkCrossedDuringOperationError(operation, freshEra, rejection);
};

// The one place a rejected submission is diagnosed, whoever submits; sanitizing happens first.
export const diagnosedSubmit =
  (
    pdp: HeadVersionSource,
    operation: SubmittedOperation,
    circuitIds: string | readonly string[] | undefined,
    logger?: BreadcrumbSink
  ): SubmitRunner =>
  async (call) => {
    try {
      return await atProviderMethod('submitTx', circuitIds, call);
    } catch (rejection) {
      return handleSubmitRejection(pdp, operation, rejection, logger);
    }
  };
