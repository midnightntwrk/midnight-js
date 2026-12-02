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

// One 32-byte Schnorr key in two wrappers: adding or stripping `{ tag: 'schnorr' }` is the whole era
// crossing. Measured, not taken from the runtime's typings (see KeepStatePipeline "The maintenance
// authority"; ledger8-signing-key.test.ts and governance.v8era.it.test.ts assert it).

import type { Ledger8SigningKey } from '@midnightntwrk/midnight-js-protocol';
import type { SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { isValidSigningKey } from '@midnightntwrk/midnight-js-utils';

import { Ledger8SigningKeyError } from '../errors';
import { type BreadcrumbSink, emitLedger8SigningKeyEntry } from './breadcrumbs';

const LEDGER8_SIGNING_KEY_TAG: SigningKey['tag'] = 'schnorr';

// Ledger 8's own length rule, apart from the shared import rule; measured by
// ledger8-signing-key.test.ts (see KeepStatePipeline "One key shape on the public surface").
export const LEDGER8_SIGNING_KEY_HEX_LENGTH = 64;

// The slot is SHARED with the current era and this wrapper cannot separate them; the hazard is
// reachable and documented, not fixed here (see KeepStatePipeline "The maintenance authority").
export const toStoredLedger8SigningKey = (signingKey: Ledger8SigningKey): SigningKey => ({
  tag: LEDGER8_SIGNING_KEY_TAG,
  value: signingKey
});

// The ONE rule both directions apply: stored entries (absent) and caller keys (refused).
const unusableLedger8SigningKey = (key: SigningKey): 'other-signature-kind' | 'malformed-value' | undefined => {
  if (key.tag !== LEDGER8_SIGNING_KEY_TAG) {
    return 'other-signature-kind';
  }
  // The whole entry through the import rule, so a restore admits it too; the length separately.
  if (!isValidSigningKey(key) || key.value.length !== LEDGER8_SIGNING_KEY_HEX_LENGTH) {
    return 'malformed-value';
  }
  return undefined;
};

// An unusable entry (other kind, or not a ledger 8 value) reads as ABSENT, never a throw, so an
// attach is not failed over a key no circuit call reads; maintenance refuses instead. Each case is
// breadcrumbed without the value (see KeepStatePipeline "The signing key on the attach path").
export const fromStoredLedger8SigningKey = (
  stored: SigningKey,
  contractAddress: string,
  sink: BreadcrumbSink | undefined
): Ledger8SigningKey | undefined => {
  const unusable = unusableLedger8SigningKey(stored);
  if (unusable !== undefined) {
    emitLedger8SigningKeyEntry(sink, contractAddress, unusable);
    return undefined;
  }
  return stored.value;
};

// The only place a caller's `{ tag, value }` key crosses into ledger 8. Throws
// Ledger8SigningKeyError `'unusable'` without rendering the key.
export const requireLedger8SigningKey = (
  signingKey: SigningKey,
  contractAddress: string | undefined
): Ledger8SigningKey => {
  if (unusableLedger8SigningKey(signingKey) !== undefined) {
    throw new Ledger8SigningKeyError('unusable', contractAddress);
  }
  return signingKey.value;
};
