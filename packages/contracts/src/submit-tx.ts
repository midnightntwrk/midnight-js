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

import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { type LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import {
  type AnyProvableCircuitId,
  assertProvidersSupportEra,
  type FinalizedTxRead,
  type Ledger9FinalizedTxData,
  type Ledger10FinalizedTxData,
  LedgerTransaction,
  type MidnightProviders,
  TransactionEraMismatchError,
  type UnprovenTx} from '@midnightntwrk/midnight-js-types';
import { assertValidMidnightConfig } from '@midnightntwrk/midnight-js-utils';

import { type ContainerContractProviders, type Ledger9ContractProviders, type Ledger10ContractProviders } from './contract-providers';
import { EraInvariantViolationError,EraMismatchError, type EraMismatchReason, type SubmittedTransaction } from './errors';
import { readHeadEra, requireLedger9Record, requireLedger10Record, requireTaggedRecord } from './internal/era';
import { diagnosedSubmit } from './internal/stale-head';
import { proveBalanceSubmit, type SubmitRunner } from './internal/submit-payload';

/**
 * Configuration for {@link submitTx}.
 */
export interface SubmitTxOptions<PCK extends AnyProvableCircuitId> {
  /**
   * The transaction to prove, balance, and submit. The handle carries the ledger era that wrote
   * it; make one with `LedgerTransaction.seal`.
   */
  readonly unprovenTx: UnprovenTx;
  /**
   * A circuit identifier to use to fetch the ZK artifacts needed to prove the
   * transaction. Only defined if a call transaction is being submitted.
   *
   * @remarks
   * Where a transaction involves multiple circuits (e.g., when circuit calls are scoped to a transaction
   * context), this may be an array of circuit IDs.
   */
  readonly circuitId?: PCK | PCK[];
}

/**
 * Providers required to submit a ledger 9 transaction. Submission doesn't manipulate private state,
 * so the private state provider can be omitted.
 */
export type Ledger9SubmitTxProviders<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> = Omit<
  Ledger9ContractProviders<C, PCK>,
  'privateStateProvider'
>;

/** @internal Configuration for {@link submitLedger9PayloadAsync}. */
export interface Ledger9PayloadSubmitOptions<PCK extends AnyProvableCircuitId> {
  readonly unprovenTx: UnprovenTx;
  readonly circuitId?: PCK | PCK[];
}

/**
 * @internal Proves, balances and submits a v9 transaction handle, for the pipelines that built a
 * v9 transaction. Reads no head.
 *
 * @throws InvalidTransactionHandleError if `unprovenTx` is not an unproven handle of this package.
 * @throws TransactionEraMismatchError if the handle is not a v9 one.
 */
export const submitLedger9PayloadAsync = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitTxProviders<C, PCK>,
  options: Ledger9PayloadSubmitOptions<PCK>,
  submit?: SubmitRunner
): Promise<string> => {
  const unprovenTx = LedgerTransaction.require(options.unprovenTx, 'Unproven', 'submitTx');
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 9 path refuses every other era
  if (unprovenTx.era !== 'v9') {
    throw new TransactionEraMismatchError('v9', unprovenTx.era);
  }
  // Before the first provider call: a provider set that cannot carry a v9 transaction has to be
  // refused before a proof is paid for, not at `balanceTx`.
  assertProvidersSupportEra('v9', providers);
  assertValidMidnightConfig(providers.config);
  return proveBalanceSubmit(providers, unprovenTx, options.circuitId, submit);
};

/** @internal Waits for the v9 record of a transaction {@link submitLedger9PayloadAsync} submitted. */
export const watchLedger9Payload = async <PCK extends AnyProvableCircuitId>(
  providers: Pick<MidnightProviders, 'publicDataProvider'>,
  txId: string,
  circuitId?: PCK | PCK[]
): Promise<Ledger9FinalizedTxData> =>
  requireLedger9Record(await providers.publicDataProvider.watchForTxData(txId), 'watchForTxData', circuitId);

/** @internal {@link submitLedger9PayloadAsync}, then {@link watchLedger9Payload}. */
export const submitLedger9Payload = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitTxProviders<C, PCK>,
  options: Ledger9PayloadSubmitOptions<PCK>
): Promise<Ledger9FinalizedTxData> =>
  watchLedger9Payload(providers, await submitLedger9PayloadAsync(providers, options), options.circuitId);

const transactionEra = (unprovenTx: UnprovenTx): LedgerEra =>
  LedgerTransaction.require(unprovenTx, 'Unproven', 'submitTx').era;

// Keyed by the PAIR, not by the transaction's era alone: with a third era, knowing the transaction
// is v8 no longer says which head refused it. The two reasons below predate ledger 10 and are kept
// for exactly the pairs they name, so a consumer matching on them keeps working; any other
// mismatched pair reports the generic reason, which carries both eras in `detail`.
const ERA_MISMATCH_REASON: Readonly<Partial<Record<`${LedgerEra}-on-${LedgerEra}`, EraMismatchReason>>> = {
  'v8-on-v9': 'ledger8-transaction-on-ledger9-network',
  'v9-on-v8': 'ledger9-transaction-on-ledger8-network'
};

type SubmissionProviders<PCK extends AnyProvableCircuitId = AnyProvableCircuitId> = Omit<
  ContainerContractProviders<Contract.Any, PCK>,
  'privateStateProvider'
>;

const submitOnHead = async (
  providers: SubmissionProviders,
  options: SubmitTxOptions<AnyProvableCircuitId>
): Promise<{ readonly txId: string; readonly head: LedgerEra }> => {
  const { unprovenTx, circuitId } = options;
  const era = transactionEra(unprovenTx);
  assertValidMidnightConfig(providers.config);
  assertProvidersSupportEra(era, providers);
  const { head } = await readHeadEra(providers.publicDataProvider);
  if (era !== head) {
    throw new EraMismatchError(ERA_MISMATCH_REASON[`${era}-on-${head}`] ?? 'transaction-era-mismatch', {
      detail: `Transaction era: '${era}'. Network head era: '${head}'.`
    });
  }
  const namedCircuits = circuitId === undefined ? [] : [circuitId].flat();
  const operation: SubmittedTransaction = {
    networkVersion: head,
    kind: 'transaction',
    circuitId: namedCircuits.length === 0 ? undefined : namedCircuits.join(', ')
  };
  const txId = await proveBalanceSubmit(
    providers,
    unprovenTx,
    circuitId,
    diagnosedSubmit(providers.publicDataProvider, operation, circuitId, providers.loggerProvider)
  );
  return { txId, head };
};

/**
 * Proves, balances, and submits an unproven deployment or call transaction using
 * the given providers, according to the given options.
 *
 * It reads the network's ledger version once, and the handle's `era` must match it; otherwise it
 * refuses with `EraMismatchError` before proving. If the node rejects the submission, the head is
 * read once more (see {@link ForkCrossedRemediation}).
 *
 * It **waits indefinitely** for the record via `publicDataProvider.watchForTxData(txId)`. If the
 * caller abandons it, the transaction may still finalize and nothing local is updated. To bound
 * the wait, use {@link submitTxAsync} and then `publicDataProvider.watchForTxData(txId, { maxWaitMs })`. See `docs/guides/submitting-transactions-and-handling-failure.md`.
 *
 * @param providers The providers used to manage the transaction lifecycle.
 * @param options Configuration.
 *
 * @returns A promise that resolves with the finalized transaction data, tagged with the era of
 *          the head it ran on, or rejects if an error occurs along the way.
 * @throws InvalidTransactionHandleError if `unprovenTx` is not an unproven handle of this package,
 *         before the head is read.
 * @throws EraMismatchError for a transaction whose era is not the head's.
 * @throws ProviderFailedError if a provider rejects, with its failure sanitized onto `cause`. A
 *         rejected submission arrives as this error only when the head has not moved.
 * @throws ForkCrossedDuringOperationError if the node rejects the submission and the head now
 *         reports a later era.
 * @throws SubmitRejectionUndiagnosedError if the node rejects the submission and the head cannot be
 *         read again, or reports an earlier era.
 * @throws EraInvariantViolationError if a provider answers in the other era, or the record's era
 *         differs from the head's. In the record's case the
 *         transaction is already on chain; its id is on `txId`.
 */
export async function submitTx<PCK extends AnyProvableCircuitId>(
  providers: SubmissionProviders<PCK>,
  options: SubmitTxOptions<PCK>
): Promise<FinalizedTxRead> {
  const { txId, head } = await submitOnHead(providers, options);
  const record = requireTaggedRecord(
    await providers.publicDataProvider.watchForTxData(txId),
    'watchForTxData',
    options.circuitId
  );
  if (record.era !== head) {
    throw new EraInvariantViolationError('watchForTxData', options.circuitId, head, record.era, undefined, txId);
  }
  return record;
}

/**
 * Proves, balances, and submits an unproven deployment or call transaction using
 * the given providers, according to the given options. Unlike {@link submitTx},
 * this function returns immediately after submission without waiting for finalization.
 * It reads the head and routes on it exactly as {@link submitTx} does.
 *
 * @param providers The providers used to manage the transaction lifecycle.
 * @param options Configuration.
 *
 * @returns A promise that resolves with the transaction ID immediately after submission,
 *          or rejects if an error occurs during preparation or submission.
 *          To watch for finalization, use providers.publicDataProvider.watchForTxData(txId).
 * @throws InvalidTransactionHandleError if `unprovenTx` is not an unproven handle of this package,
 *         before the head is read.
 * @throws EraMismatchError for a transaction whose era is not the head's.
 * @throws ProviderFailedError if a provider rejects, with its failure sanitized onto `cause`. A
 *         rejected submission arrives as this error only when the head has not moved.
 * @throws ForkCrossedDuringOperationError if the node rejects the submission and the head now
 *         reports a later era.
 * @throws SubmitRejectionUndiagnosedError if the node rejects the submission and the head cannot be
 *         read again, or reports an earlier era.
 */
export async function submitTxAsync<PCK extends AnyProvableCircuitId>(
  providers: SubmissionProviders<PCK>,
  options: SubmitTxOptions<PCK>
): Promise<string> {
  const { txId } = await submitOnHead(providers, options);
  return txId;
}

/**
 * Providers required to submit a ledger 10 transaction. Submission doesn't manipulate private state,
 * so the private state provider can be omitted.
 */
export type Ledger10SubmitTxProviders<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> = Omit<
  Ledger10ContractProviders<C, PCK>,
  'privateStateProvider'
>;
/** @internal Configuration for {@link submitLedger10PayloadAsync}. */
export interface Ledger10PayloadSubmitOptions<PCK extends AnyProvableCircuitId> {
  readonly unprovenTx: UnprovenTx;
  readonly circuitId?: PCK | PCK[];
}
/**
 * @internal Proves, balances and submits a v10 transaction handle, for the pipelines that built a
 * v10 transaction. Reads no head.
 *
 * @throws InvalidTransactionHandleError if `unprovenTx` is not an unproven handle of this package.
 * @throws TransactionEraMismatchError if the handle is not a v10 one.
 */
export const submitLedger10PayloadAsync = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Omit<Ledger10SubmitTxProviders<C, PCK>, 'contractModuleProvider'>,
  options: Ledger10PayloadSubmitOptions<PCK>,
  submit?: SubmitRunner
): Promise<string> => {
  const unprovenTx = LedgerTransaction.require(options.unprovenTx, 'Unproven', 'submitTx');
  // eslint-disable-next-line no-restricted-syntax -- fail-closed guard: a ledger 10 path refuses every other era
  if (unprovenTx.era !== 'v10') {
    throw new TransactionEraMismatchError('v10', unprovenTx.era);
  }
  // Before the first provider call: a provider set that cannot carry a v10 transaction has to be
  // refused before a proof is paid for, not at `balanceTx`.
  assertProvidersSupportEra('v10', providers);
  assertValidMidnightConfig(providers.config);
  return proveBalanceSubmit(providers, unprovenTx, options.circuitId, submit);
};
/** @internal Waits for the v10 record of a transaction {@link submitLedger10PayloadAsync} submitted. */
export const watchLedger10Payload = async <PCK extends AnyProvableCircuitId>(
  providers: Pick<MidnightProviders, 'publicDataProvider'>,
  txId: string,
  circuitId?: PCK | PCK[]
): Promise<Ledger10FinalizedTxData> =>
  requireLedger10Record(await providers.publicDataProvider.watchForTxData(txId), 'watchForTxData', circuitId);

/** @internal {@link submitLedger10PayloadAsync}, then {@link watchLedger10Payload}. */
export const submitLedger10Payload = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Omit<Ledger10SubmitTxProviders<C, PCK>, 'contractModuleProvider'>,
  options: Ledger10PayloadSubmitOptions<PCK>
): Promise<Ledger10FinalizedTxData> =>
  watchLedger10Payload(providers, await submitLedger10PayloadAsync(providers, options), options.circuitId);
