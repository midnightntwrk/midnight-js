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
import { ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { SucceedEntirely } from '@midnightntwrk/midnight-js-types';
import { assertIsContractAddress, assertNever, assertValidMidnightConfig } from '@midnightntwrk/midnight-js-utils';

import { type Ledger9CallResult } from './call';
import { type ContainerContractProviders, type Ledger9ContractProviders, type Ledger10ContractProviders } from './contract-providers';
import { EraMismatchError, IncompleteCallTxPrivateStateConfig, TxFailedError } from './errors';
import { providersForArtifact } from './internal/artifact-providers';
import { resolveEraRequest } from './internal/era';
import { submitLedger8CallTx, submitLedger8CallTxAsync, toLedger8CallEntryOptions } from './internal/ledger8-entry';
import { joinLedger8Scope, ledger8ScopeOf } from './internal/ledger8-scope';
import { assertCallPrivateStateIdNamed } from './internal/private-state-pairing';
import * as Transaction from './internal/transaction';
import {
  type AnyLedger8CallTxOptions,
  type AnyLedger8FinalizedCallTxData,
  type AnyLedger8SubmittedCallTx,
  type AnyLedger8UnsubmittedCallTxData,
  type Ledger8CallTxOptions,
  type Ledger8CircuitId,
  type Ledger8Contract,
  type Ledger8ContractProviders,
  type Ledger8FinalizedCallTxData,
  type Ledger8SubmittedCallTx,
  type Ledger8UnsubmittedCallTxData
} from './ledger8-contract';
import type { Ledger9SubmitTxProviders, Ledger10SubmitTxProviders } from './submit-tx';
import { submitLedger9PayloadAsync, submitLedger10Payload, submitLedger10PayloadAsync } from './submit-tx';
import { type AnyLedger8TransactionContext, type Ledger8TransactionContext, type Ledger9TransactionContext } from './transaction';
import type {
  Ledger9FinalizedCallTxData,
  Ledger9SubmittedCallTx,
  Ledger10FinalizedCallTxData,
  Ledger10SubmittedCallTx
} from './tx-model';
import {
  createLedger9UnprovenCallTx,
  createLedger10UnprovenCallTx,
  type Ledger9CallTxOptions,
  type Ledger9CallTxOptionsBase,
  type Ledger9CallTxOptionsWithPrivateStateId,
  type Ledger10CallTxOptions} from './unproven-call-tx';

/**
 * The provider set a ledger 9 call accepts.
 *
 * Two variants, because a call does not always need private state. The variant WITHOUT
 * `privateStateProvider` is valid only for options that name no
 * `privateStateId`; naming one without the provider is refused with
 * {@link IncompleteCallTxPrivateStateConfig} after only the ZK config provider has been asked for
 * the artifact's era, and before anything is built.
 *
 * @see {@link OverloadTyping} for why that run-time refusal is what makes the
 * narrowing inside these functions sound.
 */
export type Ledger9SubmitCallTxProviders<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  | Ledger9ContractProviders<C>
  | Ledger9SubmitTxProviders<C, PCK>;

/** The ledger 10 twin of {@link Ledger9SubmitCallTxProviders}. */
export type Ledger10SubmitCallTxProviders<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  | Ledger10ContractProviders<C>
  | Ledger10SubmitTxProviders<C, PCK>;

// A LEDGER 10 artifact, which executes and composes on ledger 10 alike. No scope: the scope
// machinery runs ledger 9 executions (it builds through `createLedger9UnprovenCallTx`), and a v10
// artifact cannot join one -- a v10 container yields v2-runtime objects. A context handed in is
// refused by name rather than ignored, which would submit the call on its own without saying so.
// Batching several ledger 10 calls into one transaction is #1871.
const ledger10CallFlow = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger10SubmitCallTxProviders<C, PCK>,
  options: Ledger10CallTxOptions<C, PCK>,
  transactionContext: Ledger9TransactionContext<C, PCK> | AnyLedger8TransactionContext | undefined
): Promise<Ledger10FinalizedCallTxData<C, PCK>> => {
  if (transactionContext !== undefined) {
    throw new InvalidArgumentError(
      'submitCallTx was given a transaction context for a ledger 10 contract. A scope composes ' +
        'ledger 9 executions, which a ledger 10 artifact is not; call without a scope. Batching ' +
        'ledger 10 calls is tracked as midnightntwrk/midnight-js#1871.'
    );
  }
  assertIsContractAddress(options.contractAddress);
  const declaredCircuitId = ContractExecutable.make(options.compiledContract)
    .getProvableCircuitIds()
    .find((circuitId) => circuitId as unknown as PCK === options.circuitId); // eslint-disable-line no-restricted-syntax
  if (declaredCircuitId === undefined) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }

  const hasPrivateStateProvider = 'privateStateProvider' in providers;
  const hasPrivateStateId = 'privateStateId' in options;
  if (hasPrivateStateId && !hasPrivateStateProvider) {
    throw new IncompleteCallTxPrivateStateConfig();
  }
  if (hasPrivateStateId) {
    assertCallPrivateStateIdNamed(options.privateStateId);
  }

  const unprovenCallTxData = await createLedger10UnprovenCallTx(providers, options);
  const finalizedTxData = await submitLedger10Payload(providers, {
    unprovenTx: unprovenCallTxData.private.unprovenTx,
    circuitId: options.circuitId
  });
  if (finalizedTxData.status !== SucceedEntirely) {
    throw new TxFailedError('call', finalizedTxData, {
      circuitId: options.circuitId,
      privateState: unprovenCallTxData.private.nextPrivateState
    });
  }
  // Stored only after the chain confirms, exactly as the ledger 9 scope does: a private state
  // written for a call that failed would be read back as the contract's by the next call.
  if (hasPrivateStateId && 'privateStateProvider' in providers) {
    await providers.privateStateProvider
      .forContract(options.contractAddress)
      .set(options.privateStateId, unprovenCallTxData.private.nextPrivateState);
  }

  return {
    ...unprovenCallTxData,
    circuitId: options.circuitId,
    public: { ...unprovenCallTxData.public, ...finalizedTxData }
  };
};

const ledger8CallFlow = <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitCallTxProviders<C, PCK>,
  options: AnyLedger8CallTxOptions,
  transactionContext: Ledger9TransactionContext<C, PCK> | AnyLedger8TransactionContext | undefined
): Promise<AnyLedger8FinalizedCallTxData | AnyLedger8UnsubmittedCallTxData> => {
  const scope = ledger8ScopeOf(options.circuitId, transactionContext, 'submitCallTx');
  return scope === undefined
    ? submitLedger8CallTx(providers, toLedger8CallEntryOptions(options))
    : joinLedger8Scope(providers, toLedger8CallEntryOptions(options), scope);
};

const ledger9CallFlow = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitCallTxProviders<C, PCK>,
  options: Ledger9CallTxOptions<C, PCK>,
  transactionContext: Ledger9TransactionContext<C, PCK> | AnyLedger8TransactionContext | undefined
): Promise<Ledger9FinalizedCallTxData<C, PCK> | Ledger9CallResult<C, PCK>> => {
  const ledger9Context = Transaction.ledger9ScopeOf<C, PCK>(transactionContext, options.circuitId, 'submitCallTx');
  assertIsContractAddress(options.contractAddress);
  const declaredCircuitId = ContractExecutable.make(options.compiledContract)
    .getProvableCircuitIds()
    .find((circuitId) => circuitId as unknown as PCK === options.circuitId); // eslint-disable-line no-restricted-syntax
  if (declaredCircuitId === undefined) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }

  const hasPrivateStateProvider = 'privateStateProvider' in providers;
  const hasPrivateStateId = 'privateStateId' in options;

  if (hasPrivateStateId && !hasPrivateStateProvider) {
    throw new IncompleteCallTxPrivateStateConfig();
  }
  if (hasPrivateStateId) {
    assertCallPrivateStateIdNamed(options.privateStateId);
  }

  const callTxFn = async (txCtx: Ledger9TransactionContext<C, PCK>) => {
    Transaction.mergeUnsubmittedCallTxData(
      txCtx,
      options.circuitId,
      await createLedger9UnprovenCallTx(providers, options, txCtx),
      hasPrivateStateId ? { contractAddress: options.contractAddress, privateStateId: options.privateStateId } : undefined
    );
  };

  // Narrowed, not widened: the `privateStateId`-without-provider pairing was
  // already refused above, and `MidnightProviders` is invariant in `PCK`, so
  // the declared `Ledger9ContractProviders<C>` -- whose `PCK` defaults to the whole
  // circuit-id union -- is not assignable to the one-circuit instantiation
  // this scope needs. The value is the same object either way.
  return ledger9Context
    ? Transaction.scoped(providers as Ledger9ContractProviders<C, PCK>, callTxFn, ledger9Context)
    : Transaction.scoped(providers as Ledger9ContractProviders<C, PCK>, callTxFn)
};

// Overload order is load-bearing, and every overload keeps its own TSDoc: see OverloadTyping.
/**
 * The ledger 8 overload. Accepts a contract produced by the PREVIOUS Compact toolchain, passed as
 * the raw contract instance rather than inside a `CompiledContract` container.
 *
 * Which pipeline runs is decided by the NETWORK'S LEDGER VERSION, not by this overload: before the fork the
 * ledger 8 pipeline runs, after it the keep-state one.
 *
 * @see {@link KeepStatePipeline}
 * @see {@link OverloadTyping}
 */
export async function submitCallTx<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  providers: Ledger8ContractProviders<C, PCK>,
  options: Ledger8CallTxOptions<C, PCK>
): Promise<Ledger8FinalizedCallTxData<C, PCK>>;

/**
 * Calls a circuit of a contract produced by the ledger 8 (pre-fork) Compact toolchain inside a scope
 * made by `withLedger8ContractScopedTransaction` or `withContractScopedTransaction` before the hard
 * fork. The call is added to the scope rather than submitted on its own.
 */
export async function submitCallTx<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  providers: Ledger8ContractProviders<C, PCK>,
  options: Ledger8CallTxOptions<C, PCK>,
  transactionContext: Ledger8TransactionContext<C, PCK>
): Promise<Ledger8UnsubmittedCallTxData<C, PCK>>;

/**
 * Calls a circuit on a contract that declares no private state.
 *
 * @throws {EraMismatchError} with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export async function submitCallTx<C extends Contract<undefined>, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitTxProviders<C, PCK> | Ledger10SubmitTxProviders<C, PCK>,
  options: Ledger9CallTxOptionsBase<C, PCK>
): Promise<Ledger9FinalizedCallTxData<C, PCK> | Ledger10FinalizedCallTxData<C, PCK>>;

/**
 * Calls a circuit on a contract that declares private state, naming where that state is stored.
 *
 * @throws {EraMismatchError} with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export async function submitCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: ContainerContractProviders<C>,
  options: Ledger9CallTxOptionsWithPrivateStateId<C, PCK>
): Promise<Ledger9FinalizedCallTxData<C, PCK> | Ledger10FinalizedCallTxData<C, PCK>>;

/**
 * Calls a circuit inside a scoped transaction, on a contract that declares private state. The
 * call is added to the scope rather than submitted on its own.
 */
export async function submitCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: ContainerContractProviders<C>,
  options: Ledger9CallTxOptionsWithPrivateStateId<C, PCK>,
  transactionContext: Ledger9TransactionContext<C, PCK>
): Promise<Ledger9CallResult<C, PCK>>;

/**
 * Calls a circuit inside a scoped transaction, on a contract that declares no private state.
 */
export async function submitCallTx<C extends Contract<undefined>, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitTxProviders<C, PCK> | Ledger10SubmitTxProviders<C, PCK>,
  options: Ledger9CallTxOptionsBase<C, PCK>,
  transactionContext: Ledger9TransactionContext<C, PCK>
): Promise<Ledger9CallResult<C, PCK>>;

 /**
 * Creates and submits a transaction for the invocation of a circuit on a given contract. On any
 * status but `SucceedEntirely` no private state is stored, and the computed one is on the error as
 * `privateState`; see `docs/guides/submitting-transactions-and-handling-failure.md`.
 *
 * @param providers The providers used to manage the invocation lifecycle.
 * @param options Configuration.
 * @param transactionContext Optional scoped transaction context to participate in an
 *        existing transaction scope.
 *
 * @returns A `Promise` that resolves with the finalized transaction data for the invocation of
 *         `circuitId` on `compiledContract` with the given `args`; or rejects with an error if the invocation fails.
 *
 * @throws {TxFailedError} When the chain records the call with a non-success status. It carries the
 *         record, the circuit id and the computed private state on `privateState`; nothing is stored.
 * @throws {TxNotWellFormedError} If the ledger refuses the call's transaction; nothing is proven.
 * @throws {EraMismatchError} With the reasons of the artifact era read (`'unwrapped-ledger9-contract'`,
 *         `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`). Raised before
 *         anything is built or submitted; only the ZK config provider is asked, and any other
 *         failure of it propagates unchanged.
 * @throws {EraMismatchError} with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 *
 * @remarks
 * The returned call data is privacy-sensitive. Narrow on `era` to identify the execution runtime.
 */
export async function submitCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitCallTxProviders<C, PCK> | Ledger10SubmitCallTxProviders<C, PCK>,
  options: Ledger9CallTxOptions<C, PCK> | AnyLedger8CallTxOptions,
  transactionContext?: Ledger9TransactionContext<C, PCK> | AnyLedger8TransactionContext
): Promise<
  | Ledger9FinalizedCallTxData<C, PCK>
  | Ledger9CallResult<C, PCK>
  | Ledger10FinalizedCallTxData<C, PCK>
  | AnyLedger8FinalizedCallTxData
  | AnyLedger8UnsubmittedCallTxData
> {
  assertValidMidnightConfig(providers.config);
  const request = await resolveEraRequest<AnyLedger8CallTxOptions, Ledger9CallTxOptions<C, PCK>>(
    options,
    providers.zkConfigProvider
  );
  switch (request.era) {
    case 'v8':
      return ledger8CallFlow(providersForArtifact(request.era, providers), request.options, transactionContext);
    case 'v9':
      return ledger9CallFlow(providersForArtifact(request.era, providers), request.options, transactionContext);
    case 'v10':
      return ledger10CallFlow(providersForArtifact(request.era, providers), request.options, transactionContext);
    default:
      return assertNever(request, 'submitCallTx');
  }
}

const ledger8CallAsyncFlow = <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitCallTxProviders<C, PCK>,
  options: AnyLedger8CallTxOptions
): Promise<AnyLedger8SubmittedCallTx> => submitLedger8CallTxAsync(providers, toLedger8CallEntryOptions(options));

const ledger9CallAsyncFlow = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitCallTxProviders<C, PCK>,
  options: Ledger9CallTxOptions<C, PCK>
): Promise<Ledger9SubmittedCallTx<C, PCK>> => {
  assertIsContractAddress(options.contractAddress);
  const declaredCircuitId = ContractExecutable.make(options.compiledContract)
    .getProvableCircuitIds()
    .find((circuitId) => circuitId as unknown as PCK === options.circuitId); // eslint-disable-line no-restricted-syntax
  if (declaredCircuitId === undefined) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }

  const hasPrivateStateProvider = 'privateStateProvider' in providers;
  const hasPrivateStateId = 'privateStateId' in options;

  if (hasPrivateStateId && !hasPrivateStateProvider) {
    throw new IncompleteCallTxPrivateStateConfig();
  }
  if (hasPrivateStateId) {
    assertCallPrivateStateIdNamed(options.privateStateId);
  }

  const unprovenCallTxData = await createLedger9UnprovenCallTx(providers, options);
  const { unprovenTx } = unprovenCallTxData.private;

  // Routed by the HANDLE's era, not by the artifact's. A ledger 9 contract keeps working after the
  // ledger 10 fork (#1872) and its call is then composed BY ledger 10, so the submitter has to be
  // ledger 10's -- the ledger 9 one refuses a v10 handle, by design, before anything is proved.
  const submitPayload = (): Promise<string> => {
    const payload = { unprovenTx, circuitId: options.circuitId };
    switch (unprovenTx.era) {
      case 'v9':
        return submitLedger9PayloadAsync(providers, payload);
      case 'v10':
        return submitLedger10PayloadAsync(providers, payload);
      default:
        return assertNever(unprovenTx.era, 'submitCallTxAsync');
    }
  };
  const txId = await submitPayload();

  return {
    era: 'v9',
    circuitId: options.circuitId,
    txId,
    callTxData: unprovenCallTxData
  };
};

const ledger10CallAsyncFlow = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger10SubmitCallTxProviders<C, PCK>,
  options: Ledger10CallTxOptions<C, PCK>
): Promise<Ledger10SubmittedCallTx<C, PCK>> => {
  assertIsContractAddress(options.contractAddress);
  const declaredCircuitId = ContractExecutable.make(options.compiledContract)
    .getProvableCircuitIds()
    .find((circuitId) => circuitId as unknown as PCK === options.circuitId); // eslint-disable-line no-restricted-syntax
  if (declaredCircuitId === undefined) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }

  const hasPrivateStateProvider = 'privateStateProvider' in providers;
  const hasPrivateStateId = 'privateStateId' in options;

  if (hasPrivateStateId && !hasPrivateStateProvider) {
    throw new IncompleteCallTxPrivateStateConfig();
  }
  if (hasPrivateStateId) {
    assertCallPrivateStateIdNamed(options.privateStateId);
  }

  const unprovenCallTxData = await createLedger10UnprovenCallTx(providers, options);

  const txId = await submitLedger10PayloadAsync(providers, {
    unprovenTx: unprovenCallTxData.private.unprovenTx,
    circuitId: options.circuitId
  });

  return {
    era: 'v10',
    circuitId: options.circuitId,
    txId,
    callTxData: unprovenCallTxData
  };
};

// Overload order is load-bearing, and every overload keeps its own TSDoc: see OverloadTyping.
/**
 * The ledger 8 overload. Accepts a contract produced by the PREVIOUS Compact toolchain, passed as
 * the raw contract instance rather than inside a `CompiledContract` container.
 *
 * Which pipeline runs is decided by the NETWORK'S LEDGER VERSION, not by this overload: before the fork the
 * ledger 8 pipeline runs, after it the keep-state one.
 *
 * @see {@link KeepStatePipeline}
 * @see {@link OverloadTyping}
 */
export async function submitCallTxAsync<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  providers: Ledger8ContractProviders<C, PCK>,
  options: Ledger8CallTxOptions<C, PCK>
): Promise<Ledger8SubmittedCallTx<C, PCK>>;

/**
 * Creates and submits a transaction for the invocation of a circuit on a given contract,
 * returning immediately after submission without waiting for finalization.
 *
 * Unlike {@link submitCallTx}, it does not wait for finalization, check the status or store the
 * private state: the caller watches with `publicDataProvider.watchForTxData(txId)`, checks for
 * `SucceedEntirely`, and only then stores `callTxData.private.nextPrivateState`. The steps and a
 * full example are in `docs/guides/submitting-transactions-and-handling-failure.md`.
 *
 * @param providers The providers used to manage the invocation lifecycle.
 * @param options Configuration.
 *
 * @returns A `Promise` that resolves with the transaction ID and call transaction data immediately after submission;
 *         or rejects with an error if the submission fails.
 *
 * @throws {EraMismatchError} With the reasons of the artifact era read (`'unwrapped-ledger9-contract'`,
 *         `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`). Raised before
 *         anything is built or submitted; only the ZK config provider is asked, and any other
 *         failure of it propagates unchanged.
 * @throws {EraMismatchError} with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 *
 * @remarks
 * The returned call data is privacy-sensitive. Narrow on `era` to identify the execution runtime.
 */
export async function submitCallTxAsync<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitCallTxProviders<C, PCK> | Ledger10SubmitCallTxProviders<C, PCK>,
  options: Ledger9CallTxOptions<C, PCK>
): Promise<Ledger9SubmittedCallTx<C, PCK> | Ledger10SubmittedCallTx<C, PCK>>;

// The summary sits on the implementation signature: see OverloadTyping.
/**
 * Creates and submits a transaction for the invocation of a circuit on a given contract,
 * returning immediately after submission without waiting for finalization.
 */
export async function submitCallTxAsync<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9SubmitCallTxProviders<C, PCK> | Ledger10SubmitCallTxProviders<C, PCK>,
  options: Ledger9CallTxOptions<C, PCK> | AnyLedger8CallTxOptions
): Promise<Ledger9SubmittedCallTx<C, PCK> | Ledger10SubmittedCallTx<C, PCK> | AnyLedger8SubmittedCallTx> {
  assertValidMidnightConfig(providers.config);
  const request = await resolveEraRequest<AnyLedger8CallTxOptions, Ledger9CallTxOptions<C, PCK>>(
    options,
    providers.zkConfigProvider
  );
  switch (request.era) {
    case 'v8':
      return ledger8CallAsyncFlow(providersForArtifact(request.era, providers), request.options);
    case 'v9':
      return ledger9CallAsyncFlow(providersForArtifact(request.era, providers), request.options);
    case 'v10':
      return ledger10CallAsyncFlow(providersForArtifact(request.era, providers), request.options);
    default:
      return assertNever(request, 'submitCallTxAsync');
  }
}
