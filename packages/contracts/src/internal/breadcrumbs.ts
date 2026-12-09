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

// Era-dispatch breadcrumbs: structured DEBUG fields, never key material or state (see Breadcrumbs).
// Every head read is breadcrumbed; a new head read adds a `HeadReadingProvenance` member.

import type { LedgerEra } from '@midnightntwrk/midnight-js-protocol';

import type { HeadEraReading } from './era';

// Where a head reading came from, so two readings in the fork window are not read as one.
export type HeadReadingProvenance =
  | 'operation-start'
  // Re-read when a fetched state's envelope is newer than the head.
  | 'disagreement-re-read'
  // Re-read after a submission was rejected: the only reading taken after bytes were on the wire.
  | 'post-rejection-re-read';

/** The head integer was read, and placed on the era timeline. */
export interface HeadResolutionBreadcrumb {
  readonly decision: 'network-version-read';
  /** The era the head integer resolved to. */
  readonly version: LedgerEra;
  // Beside the era, not instead of it: the era collapses node minor versions.
  readonly protocolVersion: number;
  readonly source: 'public-data-provider';
  readonly readingProvenance: HeadReadingProvenance;
}

// Emitted only AFTER the era gate accepted the pairing. No derived route field: it could
// disagree with the `(path, version)` pair (see Breadcrumbs).
export interface PipelineSelectionBreadcrumb {
  readonly decision: 'pipeline-selection';
  readonly version: LedgerEra;
  readonly protocolVersion: number;
  readonly source: 'artifact-runtime-version-declaration';
  readonly readingProvenance: HeadReadingProvenance;
  readonly path: LedgerEra;
  // Absent, not empty, for a deploy: an empty string would read as the zero address.
  readonly contractAddress?: string;
}

// Dating an envelope is not a head reading, so no head integer or provenance.
export interface EncodingBreadcrumb {
  readonly decision: 'encoding';
  /** The era the envelope tag declares. */
  readonly version: LedgerEra;
  readonly source: 'contract-state-version-tag';
}

// A stored entry ledger 8 could not use, so the attach reported no key. `outcome` is a bounded
// literal, never the entry itself (see Breadcrumbs).
export interface Ledger8SigningKeyEntryBreadcrumb {
  readonly decision: 'ledger8-signing-key-entry';
  readonly source: 'private-state-provider';
  readonly outcome:
    | 'other-signature-kind'
    | 'malformed-value'
    // `getSigningKey` rejected. Its message is not carried: it may name store paths.
    | 'unreadable-entry';
  readonly contractAddress: string;
}

export type DispatchBreadcrumb =
  | HeadResolutionBreadcrumb
  | PipelineSelectionBreadcrumb
  | EncodingBreadcrumb
  | Ledger8SigningKeyEntryBreadcrumb;

// Narrower than `Pick<LoggerProvider, 'debug'>` so a test reads the fields without a cast.
export interface BreadcrumbSink {
  readonly debug?: (breadcrumb: DispatchBreadcrumb, message: string) => void;
}

/**
 * The fixed message every era-dispatch breadcrumb is logged under at DEBUG. Nothing is interpolated,
 * so a log aggregator can group the breadcrumbs by their fields.
 */
export const DISPATCH_BREADCRUMB_MESSAGE = 'contract era dispatch decision';

const emit = (sink: BreadcrumbSink | undefined, breadcrumb: DispatchBreadcrumb): void => {
  try {
    // `call`: a pino logger reads `this`.
    sink?.debug?.call(sink, breadcrumb, DISPATCH_BREADCRUMB_MESSAGE);
  } catch {
    // Swallows a fault thrown by the configured logger, and nothing else. DO NOT WIDEN: nothing that
    // computes, reads the network or decides an era may move inside (see Breadcrumbs; breadcrumbs.test.ts).
  }
};

export const emitHeadResolution = (
  sink: BreadcrumbSink | undefined,
  reading: HeadEraReading,
  readingProvenance: HeadReadingProvenance
): void =>
  emit(sink, {
    decision: 'network-version-read',
    version: reading.head,
    protocolVersion: reading.headProtocolVersion,
    source: 'public-data-provider',
    readingProvenance
  });

export const emitPipelineSelection = (
  sink: BreadcrumbSink | undefined,
  reading: HeadEraReading,
  path: LedgerEra,
  contractAddress?: string
): void =>
  emit(sink, {
    decision: 'pipeline-selection',
    version: reading.head,
    protocolVersion: reading.headProtocolVersion,
    source: 'artifact-runtime-version-declaration',
    readingProvenance: 'operation-start',
    path,
    // Spread: no address leaves the field out, not present and undefined.
    ...(contractAddress === undefined ? {} : { contractAddress })
  });

export const emitEncoding = (sink: BreadcrumbSink | undefined, envelopeEra: LedgerEra): void =>
  emit(sink, { decision: 'encoding', version: envelopeEra, source: 'contract-state-version-tag' });

export const emitLedger8SigningKeyEntry = (
  sink: BreadcrumbSink | undefined,
  contractAddress: string,
  outcome: Ledger8SigningKeyEntryBreadcrumb['outcome']
): void =>
  emit(sink, { decision: 'ledger8-signing-key-entry', source: 'private-state-provider', outcome, contractAddress });
