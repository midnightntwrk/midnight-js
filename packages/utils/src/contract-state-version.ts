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

import { parseSerializedTag, TagParseError } from './serialized-tag';

// Searched by era, never indexed by the network-supplied tag, so a tag cannot resolve through
// `Object.prototype`.

/**
 * Reads which ledger runtime wrote a serialized contract state, from the version tag in front of
 * the state body — without deserializing the body.
 *
 * The tag only routes: it picks which runtime's decoder gets the bytes, and that decoder still
 * validates the body. Anything that is not a contract state from a supported runtime is refused
 * cheaply here, before it reaches a decoder.
 *
 * @param raw The serialized contract state, as the network returned it.
 * @returns The ledger era whose runtime wrote `raw`.
 * @throws TagParseError when there is no well-formed `namespace:version:` tag prefix in the first
 * 64 bytes, or when the tag is not one of the supported contract-state version tags.
 */
export const ledgerVersionOfContractState = (raw: Uint8Array): LedgerEra => {
  const { tag } = parseSerializedTag(raw);
  const ledgerVersion = LEDGER_ERAS.find((era) => LEDGER_STATE_TAGS.ContractState[era] === tag);
  if (ledgerVersion === undefined) {
    // Never echo the observed tag: it is attacker-controlled and validated only against a
    // character set, so embedding it verbatim puts arbitrary text into this message.
    throw new TagParseError(
      'The serialized state does not start with a contract-state version tag from a supported ledger runtime. ' +
        'Verify the payload came from a contract-state query and not from another serialized type.'
    );
  }
  return ledgerVersion;
};
