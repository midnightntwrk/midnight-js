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

import { MidnightJsError } from '@midnightntwrk/midnight-js-protocol/errors';
import { ContractState, type SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { FailFallible, SerializedContractState } from '@midnightntwrk/midnight-js-types';
import {
  CONTRACTS_ERROR_CATEGORIES,
  CONTRACTS_ERROR_CODES,
  type ContractsErrorCode,
  type MidnightJsErrorCategory
} from '@midnightntwrk/midnight-js-utils';
import { describe, expect, it } from 'vitest';

import * as errors from '../errors';
import { createMockFinalizedTxData } from './test-mocks';

const exported: unknown[] = Object.values(errors);
const errorClasses = exported.filter(
  (value): value is abstract new (...args: never[]) => Error =>
    typeof value === 'function' && value.prototype instanceof Error
);

const ADDRESS = '0200'.repeat(8);
const SIGNING_KEY: SigningKey = { tag: 'schnorr', value: 'a1'.repeat(32) };
const CAUSE = new Error('root cause');
const finalizedTxData = createMockFinalizedTxData(FailFallible);
const noMismatch = { missing: [], keyless: [], mismatched: [] };

type Case = readonly [string, Error, ContractsErrorCode, MidnightJsErrorCategory];

const cases: readonly Case[] = [
  ['EraInvariantViolationError', new errors.EraInvariantViolationError('submitTx'), CONTRACTS_ERROR_CODES.ERA_INVARIANT_VIOLATION, 'INTERNAL'],
  ['EraMismatchError', new errors.EraMismatchError('unrecognised-contract-shape'), CONTRACTS_ERROR_CODES.ERA_MISMATCH, 'USAGE'],
  ['NetworkVersionStateMismatchError', new errors.NetworkVersionStateMismatchError('v9', 'v8'), CONTRACTS_ERROR_CODES.NETWORK_VERSION_STATE_MISMATCH, 'TRANSIENT'],
  ['IndexerInconsistencyError', new errors.IndexerInconsistencyError('v9', 'v8'), CONTRACTS_ERROR_CODES.INDEXER_INCONSISTENCY, 'INTEGRITY'],
  [
    'PublicStatesEraMismatchError',
    new errors.PublicStatesEraMismatchError('0'.repeat(64), 'ledgerParameters', 'v9', 'v8'),
    CONTRACTS_ERROR_CODES.PUBLIC_STATES_ERA_MISMATCH,
    'INTEGRITY'
  ],
  ['LedgerParametersUnservedError', new errors.LedgerParametersUnservedError(ADDRESS), CONTRACTS_ERROR_CODES.LEDGER_PARAMETERS_UNSERVED, 'ENVIRONMENT'],
  ['ProviderFailedError', new errors.ProviderFailedError('submitTx', 'increment', CAUSE), CONTRACTS_ERROR_CODES.PROVIDER_FAILED, 'ENVIRONMENT'],
  ['ForkCrossedDuringOperationError', new errors.ForkCrossedDuringOperationError({ networkVersion: 'v8', kind: 'call', circuitId: 'increment', contractAddress: ADDRESS }, 'v9', CAUSE), CONTRACTS_ERROR_CODES.FORK_CROSSED_DURING_OPERATION, 'UNCERTAIN'],
  ['SubmitRejectionUndiagnosedError', new errors.SubmitRejectionUndiagnosedError({ networkVersion: 'v8', kind: 'call', circuitId: 'increment', contractAddress: ADDRESS }, CAUSE, { reason: 'network-version-read-failed', networkVersionReadFailure: CAUSE }), CONTRACTS_ERROR_CODES.SUBMIT_REJECTION_UNDIAGNOSED, 'UNCERTAIN'],
  ['TxFailedError', new errors.TxFailedError('call', finalizedTxData, { circuitId: 'increment' }), CONTRACTS_ERROR_CODES.TX_FAILED, 'REJECTED'],
  ['TxNotWellFormedError', new errors.TxNotWellFormedError('not well formed', { cause: CAUSE }), CONTRACTS_ERROR_CODES.TX_NOT_WELL_FORMED, 'REJECTED'],
  ['ContractTypeError', new errors.ContractTypeError(SerializedContractState.fromBytes('v9', new ContractState().serialize()), noMismatch, ADDRESS), CONTRACTS_ERROR_CODES.CONTRACT_TYPE_MISMATCH, 'USAGE'],
  ['IncompleteCallTxPrivateStateConfig', new errors.IncompleteCallTxPrivateStateConfig(), CONTRACTS_ERROR_CODES.INCOMPLETE_CALL_TX_PRIVATE_STATE_CONFIG, 'USAGE'],
  ['IncompleteDeployContractPrivateStateConfig', new errors.IncompleteDeployContractPrivateStateConfig(), CONTRACTS_ERROR_CODES.INCOMPLETE_DEPLOY_PRIVATE_STATE_CONFIG, 'USAGE'],
  ['IncompleteFindContractPrivateStateConfig', new errors.IncompleteFindContractPrivateStateConfig(), CONTRACTS_ERROR_CODES.INCOMPLETE_FIND_PRIVATE_STATE_CONFIG, 'USAGE'],
  ['ScopedTransactionIdentityMismatchError', new errors.ScopedTransactionIdentityMismatchError({ contractAddress: ADDRESS }, { contractAddress: ADDRESS }), CONTRACTS_ERROR_CODES.SCOPED_TRANSACTION_IDENTITY_MISMATCH, 'USAGE'],
  ['BlankVerifierKeySlotError', new errors.BlankVerifierKeySlotError('increment'), CONTRACTS_ERROR_CODES.BLANK_VERIFIER_KEY_SLOT, 'INTEGRITY'],
  ['VerifierKeyMismatchError', new errors.VerifierKeyMismatchError('increment'), CONTRACTS_ERROR_CODES.VERIFIER_KEY_MISMATCH, 'INTEGRITY'],
  ['Ledger8AmbiguousEntryPointError', new errors.Ledger8AmbiguousEntryPointError('0200'.repeat(8), 'increment', 2), CONTRACTS_ERROR_CODES.LEDGER8_AMBIGUOUS_ENTRY_POINT, 'INTEGRITY'],
  ['Ledger8SigningKeyError', new errors.Ledger8SigningKeyError('unusable', ADDRESS), CONTRACTS_ERROR_CODES.LEDGER8_SIGNING_KEY, 'USAGE'],
  ['Ledger8UnconfirmedError', new errors.Ledger8UnconfirmedError('deploy', ADDRESS, SIGNING_KEY, CAUSE), CONTRACTS_ERROR_CODES.LEDGER8_UNCONFIRMED, 'UNCERTAIN'],
  ['Ledger8NotStoredError', new errors.Ledger8NotStoredError('deploy', ADDRESS, SIGNING_KEY, 'signing-key', CAUSE), CONTRACTS_ERROR_CODES.LEDGER8_NOT_STORED, 'ENVIRONMENT'],
  ['Ledger9UnconfirmedError', new errors.Ledger9UnconfirmedError('deploy', ADDRESS, SIGNING_KEY, CAUSE), CONTRACTS_ERROR_CODES.LEDGER9_UNCONFIRMED, 'UNCERTAIN'],
  ['Ledger9NotStoredError', new errors.Ledger9NotStoredError('deploy', ADDRESS, SIGNING_KEY, 'signing-key', CAUSE), CONTRACTS_ERROR_CODES.LEDGER9_NOT_STORED, 'ENVIRONMENT'],
  ['Ledger10UnconfirmedError', new errors.Ledger10UnconfirmedError('deploy', ADDRESS, SIGNING_KEY, CAUSE), CONTRACTS_ERROR_CODES.LEDGER10_UNCONFIRMED, 'UNCERTAIN'],
  ['Ledger10NotStoredError', new errors.Ledger10NotStoredError('deploy', ADDRESS, SIGNING_KEY, 'signing-key', CAUSE), CONTRACTS_ERROR_CODES.LEDGER10_NOT_STORED, 'ENVIRONMENT'],
  ['Ledger8CallUnsupportedError', new errors.Ledger8CallUnsupportedError('shielded-spend', 'spend'), CONTRACTS_ERROR_CODES.LEDGER8_CALL_UNSUPPORTED, 'USAGE'],
  ['NetworkVersionReadFailedError', new errors.NetworkVersionReadFailedError('network version read failed', { cause: CAUSE }), CONTRACTS_ERROR_CODES.NETWORK_VERSION_READ_FAILED, 'TRANSIENT'],
  ['ZswapOutputResolutionError', new errors.ZswapOutputResolutionError('unresolved', { cause: CAUSE }), CONTRACTS_ERROR_CODES.ZSWAP_OUTPUT_UNRESOLVED, 'USAGE'],
  ['ContractNotFoundError', new errors.ContractNotFoundError('no contract'), CONTRACTS_ERROR_CODES.CONTRACT_NOT_FOUND, 'USAGE'],
  ['PrivateStateNotFoundError', new errors.PrivateStateNotFoundError('no private state'), CONTRACTS_ERROR_CODES.PRIVATE_STATE_NOT_FOUND, 'USAGE'],
  ['StoredSigningKeyConflictError', new errors.StoredSigningKeyConflictError(ADDRESS), CONTRACTS_ERROR_CODES.STORED_SIGNING_KEY_CONFLICT, 'USAGE']
];

describe('isContractRecoveryError', () => {
  it.each([
    ['v8', errors.Ledger8UnconfirmedError, errors.Ledger8NotStoredError],
    ['v9', errors.Ledger9UnconfirmedError, errors.Ledger9NotStoredError],
    ['v10', errors.Ledger10UnconfirmedError, errors.Ledger10NotStoredError]
  ] as const)('recognises both recovery paths on %s', (_era, Unconfirmed, NotStored) => {
    const failures: unknown[] = [
      new Unconfirmed('replace-authority', ADDRESS, SIGNING_KEY, CAUSE),
      new NotStored('replace-authority', ADDRESS, SIGNING_KEY, 'signing-key', CAUSE),
      new NotStored('deploy', ADDRESS, SIGNING_KEY, 'private-state', CAUSE, { count: 1 })
    ];

    const recovered = failures.filter(errors.isContractRecoveryError);
    expect(recovered.map((error) => error.signingKey)).toEqual([SIGNING_KEY, SIGNING_KEY, SIGNING_KEY]);
    expect(recovered.map((error) => 'stage' in error ? error.stage : undefined)).toEqual([undefined, 'signing-key', 'private-state']);
    expect(recovered[2]?.privateState).toEqual({ count: 1 });
  });

  it('recognises a recovery error without relying on the local error class', () => {
    const failure = Object.assign(new Error('unconfirmed'), {
      code: CONTRACTS_ERROR_CODES.LEDGER10_UNCONFIRMED,
      operation: 'deploy',
      contractAddress: ADDRESS,
      signingKey: SIGNING_KEY
    });

    expect(errors.isContractRecoveryError(failure)).toBe(true);
  });

  it('rejects a failed transaction even when it carries a key', () => {
    const failure = new errors.TxFailedError('deploy', finalizedTxData, {
      contractAddress: ADDRESS,
      signingKey: SIGNING_KEY
    });

    expect(errors.isContractRecoveryError(failure)).toBe(false);
  });

  it('rejects incomplete recovery data', () => {
    const details = { operation: 'deploy', contractAddress: ADDRESS };
    const missingKey = Object.assign(new Error(), details, { code: CONTRACTS_ERROR_CODES.LEDGER9_UNCONFIRMED });
    const missingStage = Object.assign(new Error(), details, {
      code: CONTRACTS_ERROR_CODES.LEDGER10_NOT_STORED,
      signingKey: SIGNING_KEY
    });

    expect(errors.isContractRecoveryError(missingKey)).toBe(false);
    expect(errors.isContractRecoveryError(missingStage)).toBe(false);
    expect(errors.isContractRecoveryError(null)).toBe(false);
  });
});

describe('contracts error classes', () => {
  it('every error class in errors.ts extends MidnightJsError', () => {
    expect(errorClasses.length).toBe(32);
    expect(errorClasses.filter((c) => !(c.prototype instanceof MidnightJsError)).map((c) => c.name)).toEqual([]);
  });

  it('category table covers every contracts code exactly', () => {
    expect(Object.keys(CONTRACTS_ERROR_CATEGORIES).sort()).toEqual(Object.values(CONTRACTS_ERROR_CODES).sort());
  });

  it('the table below covers every concrete error class', () => {
    const covered = new Set(cases.map(([name]) => name));
    const concrete = errorClasses.map((c) => c.name);

    expect(concrete.filter((name) => !covered.has(name))).toEqual([]);
  });

  it.each(cases)('%s is a MidnightJsError with its name, code and category', (name, error, code, category) => {
    expect(error).toBeInstanceOf(MidnightJsError);
    expect(error).toMatchObject({ name, code, category });
    expect(CONTRACTS_ERROR_CATEGORIES[code]).toBe(category);
  });

  it.each(cases)('%s message speaks of provider methods, never of seams', (_name, error) => {
    expect(error.message).not.toMatch(/seam/i);
  });

  it.each([
    ['EraInvariantViolationError', new errors.EraInvariantViolationError('watchForTxData'), 'watchForTxData'],
    ['ProviderFailedError', new errors.ProviderFailedError('balanceTx', 'increment', CAUSE), 'balanceTx']
  ] as const)('%s reports the provider method it was raised for as `method`', (_name, error, method) => {
    expect([error.method, 'seam' in error]).toEqual([method, false]);
  });

  it('ProviderFailedError carries the provider-failed code', () => {
    const error = new errors.ProviderFailedError('proveTx', 'increment', CAUSE);

    expect([error.name, error.code]).toEqual(['ProviderFailedError', 'MIDNIGHT_JS_C_PROVIDER_FAILED']);
  });

  it('the ledger 8 deploy refusal carries the era-mismatch name, reason and code', () => {
    const error = new errors.EraMismatchError('ledger8-deploy-on-ledger9-network');

    expect([error.name, error.reason, error.code]).toEqual([
      'EraMismatchError',
      'ledger8-deploy-on-ledger9-network',
      'MIDNIGHT_JS_C_ERA_MISMATCH'
    ]);
  });

  it.each([
    [
      'ScopedTransactionIdentityMismatchError',
      new errors.ScopedTransactionIdentityMismatchError({ contractAddress: ADDRESS }, { contractAddress: ADDRESS }),
      'MIDNIGHT_JS_C_SCOPED_TRANSACTION_IDENTITY_MISMATCH'
    ]
  ] as const)('%s carries its name and code', (name, error, code) => {
    expect([error.name, error.code]).toEqual([name, code]);
  });

  it('ForkCrossedDuringOperationError says the network crossed the fork while the operation ran', () => {
    const error = new errors.ForkCrossedDuringOperationError(
      { networkVersion: 'v8', kind: 'call', circuitId: 'increment', contractAddress: ADDRESS },
      'v9',
      CAUSE
    );

    expect(error.message).toContain("built while the network was on ledger 'v8'");
    expect(error.message).toContain("the network now reports ledger 'v9'");
  });

  it('ContractTypeError is no longer a TypeError (accepted break)', () => {
    expect(errors.ContractTypeError.prototype instanceof TypeError).toBe(false);
  });

  it('IncompleteCallTxPrivateStateConfig keeps a name of its own', () => {
    expect(new errors.IncompleteCallTxPrivateStateConfig().name).toBe('IncompleteCallTxPrivateStateConfig');
  });

  it.each([
    ['ContractNotFoundError', new errors.ContractNotFoundError('no contract')],
    ['PrivateStateNotFoundError', new errors.PrivateStateNotFoundError('no private state')]
  ])('%s keeps a name of its own', (name, error) => {
    expect(error.name).toBe(name);
  });

  it('ContractTypeError keeps a name of its own', () => {
    expect(new errors.ContractTypeError(SerializedContractState.fromBytes('v9', new ContractState().serialize()), noMismatch, ADDRESS).name).toBe('ContractTypeError');
  });
});
