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

/**
 * @module index
 */

export * as ledger9Protocol from './protocol/v9';
export * as ledger10Protocol from './protocol/v10';
export * as contracts from '@midnightntwrk/midnight-js-contracts';
export * as types from '@midnightntwrk/midnight-js-types';
export * as utils from '@midnightntwrk/midnight-js-utils';

// The era vocabulary, from leaf subpaths (see BarrelPublishedSurface).
export {
  CURRENT_LEDGER_ERA,
  type CurrentLedgerEra,
  latestNetworkLedgerVersion,
  LEDGER_ERAS,
  type LedgerEra,
  type ProtocolVersionSource,
  type VersionedRecord,
  versionOfRecord
} from '@midnightntwrk/midnight-js-protocol/version';

// The protocol errors that reach a consumer through `contracts`, each with its code and payload
// types, plus the error base and general errors (see BarrelPublishedSurface).
export {
  COMMON_ERROR_CODES,
  ComposeFailedError,
  type ComposeOption,
  ComposeOptionError,
  type ComposeStage,
  ConfigurationError,
  ContractExecutionError,
  EnvironmentUnsupportedError,
  InvalidArgumentError,
  InvariantViolationError,
  Ledger8RuntimeMissingError,
  type Ledger8Subpath,
  Ledger9RuntimeMissingError,
  MIDNIGHT_JS_ERROR_CATEGORIES,
  MidnightJsError,
  type MidnightJsErrorCategory,
  NO_CIRCUIT,
  PayloadNotATransactionError,
  PROTOCOL_ERROR_CODES,
  type ProtocolVersionUnknownReason,
  StateDecodeFailedError,
  StateInconsistentError,
  UnknownLedgerEraError,
  UnknownProtocolVersionError,
  type VersionResolutionPath
} from '@midnightntwrk/midnight-js-protocol/errors';

// No `protocol/v8` re-export in any form, in either block above: the ledger 8
// runtime is reachable only through the loaders that dynamically
// import it -- see docs/adr/0004-lazy-v8-era-access-via-protocol-subpath.md.
// `src/test/dist-laziness.test.ts` is what holds that in place.
