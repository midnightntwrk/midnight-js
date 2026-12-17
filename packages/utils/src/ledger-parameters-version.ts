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

// The `./version` leaf, not the package root, so no ledger is loaded (see ModuleGraphAndLazyLoading
// in packages/protocol/docs/module-graph-and-lazy-loading.md).
import { LEDGER_ERAS, LEDGER_STATE_TAGS, type LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';

import { assertDefined } from './assertion-utils';
import { parseSerializedTag, TagParseError } from './serialized-tag';

// Never echo the observed tag: it is network-supplied and validated only against a character set, so
// embedding it verbatim puts arbitrary text into the message.
const notLedgerParameters = (): TagParseError =>
  new TagParseError(
    'The serialized value does not start with a ledger-parameters version tag from a supported ledger runtime. ' +
      'Verify the payload came from the `ledgerParameters` field of a block and not from another serialized type.'
  );

/**
 * Reads every ledger era that could have written a serialized set of ledger parameters, from the
 * version tag in front of the body — without deserializing the body.
 *
 * More than one era can share a tag: ledger 10 reuses ledger 9's `ledger-parameters[v8]`
 * ([#1865](https://github.com/midnightntwrk/midnight-js/issues/1865)). For a payload tagged that
 * way the tag BOUNDS the era and cannot decide it; the era of the block that served the parameters
 * decides, and a caller holding a `protocolVersion` should use this to check that block era is
 * admissible rather than to derive an era of its own.
 *
 * @param raw The serialized ledger parameters, as the network returned it.
 * @returns Every ledger era whose runtime writes the tag `raw` carries, oldest first. Never empty.
 * @throws TagParseError when there is no well-formed `namespace:version:` tag prefix in the first
 * 64 bytes, or when the tag is not one of the supported ledger-parameters version tags.
 */
export const ledgerErasOfLedgerParameters = (raw: Uint8Array): readonly LedgerEra[] => {
  const { tag } = parseSerializedTag(raw);
  // Searched by era, never indexed by the network-supplied tag, so a tag cannot resolve through
  // `Object.prototype`.
  const eras = LEDGER_ERAS.filter((era) => LEDGER_STATE_TAGS.LedgerParameters[era] === tag);
  if (eras.length === 0) {
    throw notLedgerParameters();
  }
  return eras;
};

/**
 * Reads which ledger runtime wrote a serialized set of ledger parameters, from the version tag in
 * front of the body — without deserializing the body.
 *
 * @remarks
 * The tag does not always decide: ledger 9 and ledger 10 both write `ledger-parameters[v8]`, and
 * for those bytes this answers `'v9'`, the oldest era that writes the tag. A caller that has the
 * serving block's `protocolVersion` must NOT use this to date the parameters — it would read every
 * ledger 10 block's parameters as ledger 9's. Use {@link ledgerErasOfLedgerParameters} and take the
 * era from the block. This function remains exact for telling ledger 8's parameters from the rest,
 * and for refusing a payload that is not a parameter set at all.
 *
 * @param raw The serialized ledger parameters, as the network returned it.
 * @returns The oldest ledger era whose runtime writes the tag `raw` carries.
 * @throws TagParseError when there is no well-formed `namespace:version:` tag prefix in the first
 * 64 bytes, or when the tag is not one of the supported ledger-parameters version tags.
 */
export const ledgerVersionOfLedgerParameters = (raw: Uint8Array): LedgerEra => {
  const [oldest] = ledgerErasOfLedgerParameters(raw);
  // Unreachable: the call above throws rather than answering an empty list. Stated for the type
  // system, which cannot see that.
  assertDefined(oldest, 'A ledger-parameters tag matched no era after the tag read admitted it.');
  return oldest;
};
