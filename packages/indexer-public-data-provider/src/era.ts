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

import { UnknownProtocolVersionError } from '@midnightntwrk/midnight-js-protocol/errors';
import {
  type LedgerEra,
  type VersionedRecord,
  versionOfRecord
} from '@midnightntwrk/midnight-js-protocol/version';
import type { ReadMethod } from '@midnightntwrk/midnight-js-types';

import { UnknownRecordEraError } from './errors';

// The era is derived from the record's own `protocolVersion`, never asserted, before any decoder
// runs (see ADR 0006). An unplaceable version becomes UnknownRecordEraError, an IndexerError,
// with the original on `cause` (see ADR 0008).
export const resolveReadEra = (record: VersionedRecord, method: ReadMethod, recordRef?: string): LedgerEra => {
  try {
    return versionOfRecord(record);
  } catch (error) {
    if (error instanceof UnknownProtocolVersionError) {
      throw new UnknownRecordEraError(method, record.protocolVersion, { cause: error }, recordRef);
    }
    throw error;
  }
};
