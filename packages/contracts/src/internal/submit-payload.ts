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

// The only caller of prove, balance and submit, in the HANDLE's era. Every provider rejection becomes
// `ProviderFailedError` with a sanitized `cause` (see KeepStatePipeline "Passing the transaction").

import type {
  FinalizedTx,
  MidnightConfig,
  MidnightProvider,
  ProofProvider,
  ProviderMethod,
  UnprovenTx,
  WalletProvider
} from '@midnightntwrk/midnight-js-types';
import { hasErrorCode, intentTtl } from '@midnightntwrk/midnight-js-utils';
import { Cause, Runtime } from 'effect';

import { ProviderFailedError } from '../errors';
import { requireProviderResult } from './era';

declare const __DEBUG__: boolean;

/** The circuit, or circuits, a transaction runs, when known. Named in every refusal. */
type CircuitIds = string | readonly string[] | undefined;

/** The providers the three transaction methods are called on. */
export interface PayloadSubmitProviders {
  readonly proofProvider: ProofProvider;
  readonly walletProvider: WalletProvider;
  readonly midnightProvider: MidnightProvider;
  readonly config: MidnightConfig;
}

// Hex, base64 and decimal-byte payload shapes, matched by SHAPE. Every floor is load-bearing: DO NOT
// widen or "simplify" one (see KeepStatePipeline "What the redaction catches"). Best effort only.
const PAYLOAD_SHAPED = new RegExp(
  [
    '[0-9a-fA-F]{24,}',
    '(?=[A-Za-z0-9+/_-]*[a-z])(?=[A-Za-z0-9+/_-]*[A-Z])(?=[A-Za-z0-9+/_-]*[0-9])[A-Za-z0-9+/_-]{40,}={0,2}',
    '(?:\\d{1,3}\\s*,\\s*){12,}\\d{1,3}'
  ].join('|'),
  'g'
);
const REDACTED = '[redacted]';

// Caps the copied message: it reaches `error.stack` and every log sink.
const MAX_PROVIDER_MESSAGE_LENGTH = 2_000;

/** How many links of a `cause` chain are rebuilt before the walk stops. */
const MAX_PROVIDER_CAUSE_DEPTH = 5;

/** How many members of an `AggregateError` are rebuilt. */
const MAX_PROVIDER_AGGREGATE = 5;

// Realm-safe: an `Error` from a worker, `vm` context or WASM module fails `instanceof`.
const isErrorLike = (value: unknown): value is Error =>
  value instanceof Error || Object.prototype.toString.call(value) === '[object Error]';

// Falls back to the constructor name: third-party errors often leave `name` as `'Error'`.
const describeCauseKind = (cause: unknown): string => {
  if (!isErrorLike(cause)) {
    return typeof cause;
  }
  const constructorName = cause.constructor?.name;
  return cause.name !== 'Error' || constructorName === undefined ? cause.name : constructorName;
};

// Cannot throw: `String(value)` throws for null-prototype objects and a throwing `toString` or
// `Symbol.toPrimitive` (RPC bridges, WASM glue); here that would replace the provider's rejection.
const renderProviderCause = (cause: unknown): string => {
  try {
    return isErrorLike(cause) ? cause.message : String(cause);
  } catch {
    return `<unrenderable ${Object.prototype.toString.call(cause)}>`;
  }
};

/** Redacts payload-shaped runs and caps the length of a copied message. */
const redact = (text: string): string => {
  const redacted = text.replace(PAYLOAD_SHAPED, REDACTED);
  return redacted.length <= MAX_PROVIDER_MESSAGE_LENGTH
    ? redacted
    : `${redacted.slice(0, MAX_PROVIDER_MESSAGE_LENGTH)}... [truncated]`;
};

// A `FiberFailure` (wallet-sdk's Promise rejections) keeps its failure as a `Cause` under a symbol,
// not on `cause`; squashing it reaches the node's refusal.
const nextProviderCause = (cause: unknown): unknown => {
  if (Runtime.isFiberFailure(cause)) {
    const fiberCause: unknown = cause[Runtime.FiberFailureCauseId];
    return Cause.isCause(fiberCause) ? Cause.squash(fiberCause) : undefined;
  }
  return isErrorLike(cause) ? cause.cause : undefined;
};

// Drops enumerable properties; keeps class name, message, stack and chain REDACTED, and our own
// `code` as is (see KeepStatePipeline "Sanitizing a provider's own failure").
const sanitizeProviderCause = (cause: unknown, depth = 0): Error => {
  const nested = nextProviderCause(cause);
  // eslint-disable-next-line no-restricted-syntax -- a redacted copy carried as a cause, never thrown
  const rebuilt = new Error(
    `${describeCauseKind(cause)}: ${redact(renderProviderCause(cause))}`,
    depth < MAX_PROVIDER_CAUSE_DEPTH && nested !== undefined
      ? { cause: sanitizeProviderCause(nested, depth + 1) }
      : undefined
  );
  if (isErrorLike(cause) && typeof cause.stack === 'string') {
    rebuilt.stack = redact(cause.stack);
  }
  if (hasErrorCode(cause)) {
    Object.defineProperty(rebuilt, 'code', { value: cause.code, enumerable: true });
  }
  // `AggregateError.errors` is where `fetch` reports the per-address failures
  // behind a connection error, and it is an own property, so it does not travel
  // with the message or the cause chain.
  if (cause instanceof AggregateError && depth < MAX_PROVIDER_CAUSE_DEPTH) {
    Object.defineProperty(rebuilt, 'errors', {
      value: cause.errors
        .slice(0, MAX_PROVIDER_AGGREGATE)
        .map((member: unknown) => sanitizeProviderCause(member, depth + 1)),
      enumerable: true
    });
  }
  return rebuilt;
};

// Our own coded errors without a `cause` pass through unchanged; anything else is sanitized into
// `ProviderFailedError` (see KeepStatePipeline "Sanitizing a provider's own failure").
export const atProviderMethod = async <T>(
  method: ProviderMethod,
  circuitId: CircuitIds,
  call: () => Promise<T>
): Promise<T> => {
  try {
    return await call();
  } catch (cause) {
    if (hasErrorCode(cause) && cause.cause === undefined) {
      throw cause;
    }
    throw new ProviderFailedError(method, circuitId, sanitizeProviderCause(cause));
  }
};

// Injected, so one wrapper serves every caller: two copies of the submit step drift apart.
export type SubmitRunner = (call: () => Promise<string>) => Promise<string>;

const sanitizedSubmit =
  (circuitId: CircuitIds): SubmitRunner =>
  (call) =>
    atProviderMethod('submitTx', circuitId, call);

const logTransaction = (circuitId: CircuitIds, tx: FinalizedTx): void => {
  if (process.env.MN_DEBUG?.toLowerCase() !== 'true') {
    return;
  }
  const circuitIds = Array.isArray(circuitId) ? circuitId.join('-') : circuitId ?? 'unknown-circuit';
  try {
    console.log(`Submit tx: ${circuitIds} : ${tx.era} ${tx.stage}`);
    console.log(`Serialized tx has length ${tx.serialize().length}`);
  } catch (error) {
    console.error('Failed to write debug transaction logs:', error instanceof Error ? error.message : String(error));
  }
};

// Each provider answer is checked: a handle of this package, at the next stage, in the era sent.
export const proveBalanceSubmit = async (
  providers: PayloadSubmitProviders,
  unprovenTx: UnprovenTx,
  circuitId: CircuitIds,
  submit: SubmitRunner = sanitizedSubmit(circuitId)
): Promise<string> => {
  const { era } = unprovenTx;
  const proven = requireProviderResult(
    await atProviderMethod('proveTx', circuitId, () => providers.proofProvider.proveTx(unprovenTx)),
    era,
    'Unbound',
    'proveTx',
    circuitId
  );
  const balanceTtl = intentTtl(providers.config);
  const balanced = requireProviderResult(
    await atProviderMethod('balanceTx', circuitId, () => providers.walletProvider.balanceTx(proven, balanceTtl)),
    era,
    'Finalized',
    'balanceTx',
    circuitId
  );
  if (__DEBUG__) {
    logTransaction(circuitId, balanced);
  }
  return submit(() => providers.midnightProvider.submitTx(balanced));
};
