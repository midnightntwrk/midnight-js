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

export {
  Ledger9CallOptions,
  Ledger9CallOptionsBase,
  Ledger9CallOptionsProviderDataDependencies,
  Ledger9CallOptionsWithArguments,
  Ledger9CallOptionsWithPrivateState,
  Ledger9CallOptionsWithProviderDataDependencies,
  Ledger9CallResult,
  Ledger10CallOptions,
  Ledger10CallOptionsBase,
  Ledger10CallOptionsProviderDataDependencies,
  Ledger10CallOptionsWithArguments,
  Ledger10CallOptionsWithPrivateState,
  Ledger10CallOptionsWithProviderDataDependencies,
  Ledger10CallResult
} from './call';
export {
  ContractConstructorOptionsProviderDataDependencies,
  Ledger9ContractConstructorOptions,
  Ledger9ContractConstructorOptionsBase,
  Ledger9ContractConstructorOptionsWithArguments,
  Ledger9ContractConstructorOptionsWithPrivateState,
  Ledger9ContractConstructorOptionsWithProviderDataDependencies,
  Ledger9ContractConstructorResult,
  Ledger10ContractConstructorOptions,
  Ledger10ContractConstructorOptionsBase,
  Ledger10ContractConstructorOptionsWithArguments,
  Ledger10ContractConstructorOptionsWithPrivateState,
  Ledger10ContractConstructorOptionsWithProviderDataDependencies,
  Ledger10ContractConstructorResult} from './call-constructor';
export {
  deployContract,
  Ledger9DeployContractOptionsShared,
  Ledger10DeployContractOptionsShared
} from './deploy-contract';
// Consumer-facing so an aggregator imports the fixed message; the breadcrumb types stay internal.
export { DISPATCH_BREADCRUMB_MESSAGE } from './internal/breadcrumbs';
// Errors that serve both eras: TxFailedError, the fork-window refusals (see ForkCrossedRemediation)
// and the Incomplete*PrivateStateConfig family, kept together (see PrivateStatePairing).
export {
  BlankVerifierKeySlotError,
  ContractNotFoundError,
  type ContractRecoveryError,
  ContractTypeError,
  ContractTypeMismatch,
  EraInvariantViolationError,
  EraMismatchError,
  type EraMismatchOptions,
  type EraMismatchReason,
  ForkCrossedDuringOperationError,
  IncompleteCallTxPrivateStateConfig,
  IncompleteDeployContractPrivateStateConfig,
  IncompleteFindContractPrivateStateConfig,
  IndexerInconsistencyError,
  isContractRecoveryError,
  LedgerParametersUnservedError,
  NetworkVersionReadFailedError,
  NetworkVersionStateMismatchError,
  PrivateStateNotFoundError,
  ProviderFailedError,
  PublicStatesEraMismatchError,
  ScopedTransactionIdentityMismatchError,
  StoredSigningKeyConflictError,
  type SubmitRejectionUndiagnosedCause,
  SubmitRejectionUndiagnosedError,
  type SubmittedContractOperation,
  type SubmittedOperation,
  type SubmittedOperationKind,
  type SubmittedTransaction,
  type TxFailedDetails,
  TxFailedError,
  type TxFailedOperation,
  TxNotWellFormedError,
  VerifierKeyMismatchError,
  ZswapOutputResolutionError} from './errors';
export {
  findDeployedContract,
  Ledger9FindDeployedContractOptionsBase,
  Ledger9FindDeployedContractOptionsExistingPrivateState,
  Ledger9FindDeployedContractOptionsStorePrivateState,
  Ledger10FindDeployedContractOptionsBase,
  Ledger10FindDeployedContractOptionsExistingPrivateState,
  Ledger10FindDeployedContractOptionsStorePrivateState,
  verifierKeysEqual,
  verifyContractState} from './find-deployed-contract';
export {
  ContractStates,
  getPublicStates,
  getStates} from './get-states';
export { getUnshieldedBalances } from './get-unshielded-balances';
export {
  createCircuitMaintenanceTxInterface,
  createCircuitMaintenanceTxInterfaces,
  createContractMaintenanceTxInterface,
  submitInsertVerifierKeyTx,
  submitRemoveVerifierKeyTx,
  submitReplaceAuthorityTx
} from './governance';
// The receiving half of the era surface: a caller who RECEIVES a result of either era declares
// it with a flat name and narrows it with this guard.
export { isLedger8Result } from './era-results';
// Era-specific errors and the types on their public fields.
export {
  Ledger8AmbiguousEntryPointError,
  Ledger8CallUnsupportedError,
  type Ledger8CallUnsupportedReason,
  type Ledger8KeyedOperation,
  Ledger8NotStoredError,
  type Ledger8NotStoredStage,
  Ledger8SigningKeyError,
  type Ledger8SigningKeyReason,
  Ledger8UnconfirmedError,
  Ledger9NotStoredError,
  Ledger9UnconfirmedError,
  Ledger10NotStoredError,
  Ledger10UnconfirmedError
} from './errors';
// The ledger 8 types, flat: a dApp's declaration emit can name only flat exports (TS4023; ADR 0018).
export type {
  Ledger8CallOptionsWithInitialStates,
  Ledger8CallResultPrivate,
  Ledger8CallResultPublic,
  Ledger8CallTxOptions,
  Ledger8CallTxOptionsBase,
  Ledger8CallTxOptionsWithPrivateStateId,
  Ledger8CallTxTarget,
  Ledger8Circuit,
  Ledger8CircuitCallTxInterface,
  Ledger8CircuitContext,
  Ledger8CircuitId,
  Ledger8CircuitMaintenanceTxInterface,
  Ledger8CircuitMaintenanceTxInterfaces,
  Ledger8CircuitParameters,
  Ledger8CircuitResult,
  Ledger8CircuitReturnType,
  Ledger8ConstructorParameters,
  Ledger8Contract,
  Ledger8ContractCall,
  Ledger8ContractCallPublic,
  Ledger8ContractMaintenanceTxInterface,
  Ledger8ContractProviders,
  Ledger8DeployContractOptions,
  Ledger8DeployContractOptionsBase,
  Ledger8DeployContractOptionsWithPrivateState,
  Ledger8DeployedContract,
  Ledger8FinalizedCallTxData,
  Ledger8FinalizedCallTxPublicData,
  Ledger8FinalizedDeployTxData,
  Ledger8FinalizedMaintenanceTxData,
  Ledger8FindDeployedContractOptions,
  Ledger8FoundContract,
  Ledger8FoundDeployTxData,
  Ledger8InitialStateResult,
  Ledger8PrivateState,
  Ledger8SubmittedCallTx,
  Ledger8UnprovenDeployTxOptions,
  Ledger8UnprovenDeployTxOptionsBase,
  Ledger8UnsubmittedCallTxData,
  Ledger8UnsubmittedDeployTxData,
  Ledger8Witness
} from './ledger8-contract';
// The flat names pick between the eras by contract type. The ledger 9 variants are flat `Ledger9*`
// names, like the ledger 8 ones above.
export type {
  Ledger9CallResultPrivate,
  Ledger9CallResultPublic,
  Ledger10CallResultPrivate,
  Ledger10CallResultPublic
} from './call';
export type { Ledger9ContractProviders, Ledger10ContractProviders } from './contract-providers';
export type {
  Ledger9DeployContractOptions,
  Ledger9DeployContractOptionsBase,
  Ledger9DeployContractOptionsWithPrivateState,
  Ledger9DeployedContract,
  Ledger10DeployContractOptions,
  Ledger10DeployContractOptionsBase,
  Ledger10DeployContractOptionsWithPrivateState,
  Ledger10DeployedContract
} from './deploy-contract';
export type {
  AnyContract,
  AnyFinalizedCallTxData,
  AnySubmittedCallTx,
  CallResultPrivate,
  CallTxOptions,
  CallTxOptionsBase,
  CallTxOptionsWithPrivateStateId,
  CircuitCallTxInterface,
  CircuitIdOf,
  CircuitMaintenanceTxInterfaces,
  ContractProviders,
  DeployContractOptions,
  DeployContractOptionsBase,
  DeployContractOptionsWithPrivateState,
  DeployedContract,
  FinalizedCallTxData,
  FinalizedDeployTxData,
  FinalizedMaintenanceTxData,
  FindDeployedContractOptions,
  FoundContract,
  FoundDeployTxData,
  Ledger9CircuitId,
  Ledger9Contract,
  SubmittedCallTx,
  SubmitTxProviders,
  UnsubmittedCallTxData
} from './era-aliases';
export type {
  Ledger9FindDeployedContractOptions,
  Ledger9FoundContract,
  Ledger10FindDeployedContractOptions,
  Ledger10FoundContract
} from './find-deployed-contract';
export type {
  Ledger9CircuitMaintenanceTxInterface,
  Ledger9CircuitMaintenanceTxInterfaces,
  Ledger9ContractMaintenanceTxInterface,
  Ledger10CircuitMaintenanceTxInterface,
  Ledger10CircuitMaintenanceTxInterfaces,
  Ledger10ContractMaintenanceTxInterface
} from './governance';
export {
  type Ledger9SubmitCallTxProviders,
  type Ledger10SubmitCallTxProviders,
  submitCallTx,
  submitCallTxAsync
} from './submit-call-tx';
export {
  Ledger9DeployTxOptions,
  Ledger10DeployTxOptions,
  submitDeployTx,
  submitLedger8DeployTx,
  submitLedger9DeployTx,
  submitLedger10DeployTx
} from './submit-deploy-tx';
export { Ledger9SubmitTxProviders, Ledger10SubmitTxProviders, submitTx, submitTxAsync, SubmitTxOptions } from './submit-tx';
export {
  type AnyLedger8TransactionContext,
  isLedger8TransactionContext,
  isLedger9TransactionContext,
  type Ledger8TransactionContext,
  Ledger9TransactionContext,
  Ledger10TransactionContext,
  ScopedTransactionOptions,
  withContractScopedTransaction,
  withLedger8ContractScopedTransaction,
  withLedger9ContractScopedTransaction
} from './transaction';
export type { Ledger9CircuitCallTxInterface, Ledger10CircuitCallTxInterface } from './tx-interfaces';
export { createCallTxOptions, createCircuitCallTxInterface } from './tx-interfaces';
export type {
  Ledger9FinalizedCallTxData,
  Ledger9FinalizedCallTxPublicData,
  Ledger9FinalizedDeployTxData,
  Ledger9FinalizedDeployTxPublicData,
  Ledger9FinalizedMaintenanceTxData,
  Ledger9FoundDeployTxData,
  Ledger9SubmittedCallTx,
  Ledger9UnsubmittedCallTxData,
  Ledger10FinalizedCallTxData,
  Ledger10FinalizedCallTxPublicData,
  Ledger10FinalizedDeployTxData,
  Ledger10FinalizedDeployTxPublicData,
  Ledger10FinalizedMaintenanceTxData,
  Ledger10FoundDeployTxData,
  Ledger10SubmittedCallTx,
  Ledger10UnsubmittedCallTxData
} from './tx-model';
export {
  FoundDeployTxPublicData,
  type Ledger8FoundDeployTxPublicData,
  Ledger9FinalizedDeployTxDataBase,
  Ledger9FoundDeployTxPublicData,
  Ledger9UnsubmittedCallTxPrivateData,
  Ledger9UnsubmittedDeployTxData,
  Ledger9UnsubmittedDeployTxDataBase,
  Ledger9UnsubmittedDeployTxPrivateData,
  Ledger9UnsubmittedDeployTxPrivateDataFull,
  Ledger9UnsubmittedDeployTxPublicData,
  Ledger9UnsubmittedTxData,
  Ledger10FinalizedDeployTxDataBase,
  Ledger10UnsubmittedCallTxPrivateData,
  Ledger10UnsubmittedDeployTxData,
  Ledger10UnsubmittedDeployTxDataBase,
  Ledger10UnsubmittedDeployTxPrivateData,
  Ledger10UnsubmittedDeployTxPrivateDataFull,
  Ledger10UnsubmittedDeployTxPublicData,
  Ledger10UnsubmittedTxData
} from './tx-model';
export type {
  Ledger9CallTxOptions,
  Ledger9CallTxOptionsBase,
  Ledger9CallTxOptionsWithPrivateStateId,
  Ledger10CallTxOptions,
  Ledger10CallTxOptionsBase,
  Ledger10CallTxOptionsWithPrivateStateId
} from './unproven-call-tx';
export {
  createLedger8UnprovenCallTx,
  createLedger8UnprovenCallTxFromInitialStates,
  createLedger9UnprovenCallTx,
  createLedger9UnprovenCallTxFromInitialStates,
  createLedger10UnprovenCallTx,
  createLedger10UnprovenCallTxFromInitialStates,
  createUnprovenCallTx,
  createUnprovenCallTxFromInitialStates,
  type Ledger9CrossContractConfig,
  Ledger9UnprovenCallTxProvidersWithPrivateState,
  type Ledger10CrossContractConfig,
  Ledger10UnprovenCallTxProvidersBase,
  Ledger10UnprovenCallTxProvidersWithPrivateState,
  UnprovenCallTxProvidersBase} from './unproven-call-tx';
export {
  createLedger8UnprovenDeployTx,
  createLedger8UnprovenDeployTxFromVerifierKeys,
  createLedger9UnprovenDeployTx,
  createLedger9UnprovenDeployTxFromVerifierKeys,
  createLedger10UnprovenDeployTx,
  createLedger10UnprovenDeployTxFromVerifierKeys,
  createUnprovenDeployTx,
  createUnprovenDeployTxFromVerifierKeys,
  Ledger9DeployTxOptionsBase,
  Ledger9DeployTxOptionsWithPrivateState,
  Ledger9DeployTxOptionsWithPrivateStateId,
  Ledger9UnprovenDeployTxOptions,
  Ledger9UnprovenDeployTxProviders,
  Ledger10DeployTxOptionsBase,
  Ledger10DeployTxOptionsWithPrivateState,
  Ledger10DeployTxOptionsWithPrivateStateId,
  Ledger10UnprovenDeployTxOptions,
  Ledger10UnprovenDeployTxProviders} from './unproven-deploy-tx';
// Use the decoder for the artifact that emitted the events (MIP-0002).
export { ContractLog as Ledger9ContractLog } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
export type { LogEvent as Ledger9LogEvent } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
export { ContractLog as Ledger10ContractLog } from '@midnightntwrk/midnight-js-protocol/v10/compact-js';
export type { LogEvent as Ledger10LogEvent } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
