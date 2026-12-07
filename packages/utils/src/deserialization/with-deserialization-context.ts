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

import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';

import { classify } from './classify';
import { type DeserializationCallSite, DeserializationError } from './deserialization-error';

/**
 * Wraps a synchronous deserialization call: whatever `fn()` throws, including a non-`Error` value,
 * is classified and re-thrown as a `DeserializationError` with structured context and the original
 * on `cause`. Prefer the typed wrappers in `./typed-wrappers.ts`; use this only where none fits.
 *
 * @throws {DeserializationError} When `fn()` throws anything at all.
 * @throws {InvalidArgumentError} When `fn()` returns a thenable: it is synchronous only.
 * @see {@link ErrorVocabulary}
 */
export const withDeserializationContext = <T>(
  callSite: DeserializationCallSite,
  fn: () => T
): T => {
  let result: T;
  try {
    result = fn();
  } catch (cause) {
    const classifiable = cause instanceof Error ? cause : new Error(String(cause));
    throw new DeserializationError(classify(callSite, classifiable), cause);
  }
  if (
    result !== null &&
    typeof result === 'object' &&
    typeof (result as { then?: unknown }).then === 'function'
  ) {
    throw new InvalidArgumentError(
      `withDeserializationContext is sync-only; received a thenable from ${callSite.caller}.`
    );
  }
  return result;
};
