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

import { type Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { ContractAddress, SigningKey,ZswapLocalState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { ZswapLocalState as ZswapLocalState10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import type { Ledger10FinalizedTxData } from '@midnightntwrk/midnight-js-types';
import type {
  Ledger8FinalizedTxData,
  Ledger9FinalizedTxData,
  LedgerTransaction,
  SerializedContractState,
  SubmittedCallTxBase,
  UnsubmittedTxDataBase
} from '@midnightntwrk/midnight-js-types';

import type { Ledger9CallResult, Ledger9CallResultPrivate, Ledger9CallResultPublic } from './call';
import type { Ledger10CallResult, Ledger10CallResultPrivate, Ledger10CallResultPublic } from './call';

/**
 * Data relevant to any unsubmitted transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Every field on this type is private: the `unprovenTx` field carries
 * the unproven transaction that the underlying zero-knowledge proofs were designed to keep
 * confidential, and `newCoins` includes shielded coin material that must not leak. Do not log,
 * serialize or transmit it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9UnsubmittedTxData extends UnsubmittedTxDataBase {
  /**
   * The unproven transaction produced, as a v9 handle. Read it with your own
   * ledger copy: `unprovenTx.deserialize({ v9: Transaction })`.
   */
  readonly unprovenTx: LedgerTransaction<'Unproven', 'v9'>;
}

/**
 * Base type for public data relevant to an unsubmitted deployment transaction.
 */
export interface Ledger9UnsubmittedDeployTxPublicData {
  /**
   * The ledger address of the contract that was deployed.
   */
  readonly contractAddress: ContractAddress;
  /**
   * The initial public state of the contract deployed to the blockchain, as bytes. Decode it with
   * your own runtime: `initialContractState.deserialize({ v9: ContractState })`.
   */
  readonly initialContractState: SerializedContractState<'v9'>;
}

/**
 * Base type for private data relevant to an unsubmitted deployment transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** The `signingKey` field carries the contract's maintenance authority,
 * and `initialPrivateState` carries application-defined private state that the zero-knowledge
 * proofs were designed to keep confidential. Do not log, serialize or transmit it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9UnsubmittedDeployTxPrivateData<C extends Contract.Any> {
  /**
   * The signing key that was added as the deployed contract's maintenance authority.
   */
  readonly signingKey: SigningKey;
  /**
   * The initial private state of the contract deployed to the blockchain. This
   * value is persisted if the transaction succeeds.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
}

/**
 * Base type for data relevant to an unsubmitted deployment transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Transitively contains {@link Ledger9UnsubmittedDeployTxPrivateData}
 * via the `private` field (signing key and initial private state). Read only `public` when logging
 * or sending it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9UnsubmittedDeployTxDataBase<C extends Contract.Any> {
  /**
   * The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v9';
  /**
   * The public data (data that will be revealed upon tx submission) relevant to the deployment transaction.
   */
  readonly public: Ledger9UnsubmittedDeployTxPublicData;
  /**
   * The private data (data that will not be revealed upon tx submission) relevant to the deployment transaction.
   */
  readonly private: Ledger9UnsubmittedDeployTxPrivateData<C>;
}

/**
 * The private data of an unsubmitted deployment transaction: the deploy-specific
 * private data ({@link Ledger9UnsubmittedDeployTxPrivateData}) combined with the
 * unproven transaction data ({@link Ledger9UnsubmittedTxData}) and the Zswap state
 * produced by running the contract constructor.
 */
export interface Ledger9UnsubmittedDeployTxPrivateDataFull<C extends Contract.Any>
  extends Ledger9UnsubmittedDeployTxPrivateData<C>,
    Ledger9UnsubmittedTxData {
  /**
   * The Zswap state produced as a result of running the contract constructor. Useful for when
   * inputs or outputs are created in the contract constructor.
   */
  readonly initialZswapState: ZswapLocalState;
}

/**
 * Data for an unsubmitted deployment transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Extends {@link Ledger9UnsubmittedDeployTxDataBase} and further
 * embeds {@link Ledger9UnsubmittedTxData} (carrying the unproven transaction) plus the contract
 * constructor's `initialZswapState` under the `private` field. Read only `public` when logging or
 * sending it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9UnsubmittedDeployTxData<C extends Contract.Any> extends Ledger9UnsubmittedDeployTxDataBase<C> {
  /**
   * The data of this transaction that is only visible on the user device.
   */
  readonly private: Ledger9UnsubmittedDeployTxPrivateDataFull<C>;
}

/**
 * The public data of a finalized deployment transaction: the deploy-specific
 * public data ({@link Ledger9UnsubmittedDeployTxPublicData}) combined with the
 * finalized transaction data ({@link Ledger9FinalizedTxData}).
 */
export interface Ledger9FinalizedDeployTxPublicData extends Ledger9UnsubmittedDeployTxPublicData, Ledger9FinalizedTxData {}

/**
 * Data for a finalized deploy transaction submitted in this process.
 *
 * @remarks
 * **Privacy-sensitive type.** Inherits {@link Ledger9UnsubmittedDeployTxDataBase}'s `private`
 * field (signing key, initial private state). Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9FinalizedDeployTxDataBase<C extends Contract.Any> extends Ledger9UnsubmittedDeployTxDataBase<C> {
  /**
   * The data of this transaction that is visible on the blockchain.
   */
  readonly public: Ledger9FinalizedDeployTxPublicData;
}

/**
 * The public data of a deployment found on chain whose deploy transaction was
 * recorded by the ledger-8 runtime, i.e. a contract deployed before the ledger fork.
 *
 * @remarks Unlike the other `Ledger8*` types, it outlives the ledger 8 pipeline:
 * it is part of `Ledger9FoundDeployTxData`.
 *
 * @see ADR 0018 for how the `Ledger8` names are used.
 */
export interface Ledger8FoundDeployTxPublicData extends Ledger8FinalizedTxData {
  /**
   * The ledger address of the contract that was deployed.
   */
  readonly contractAddress: ContractAddress;
  /**
   * The deploy-time state of the contract, as `queryDeployContractState` serves it. Its `era` names
   * the ledger that wrote these bytes, which can differ from the era of the deploy record. Decode it
   * with your own runtime of that era.
   */
  readonly initialContractState: SerializedContractState;
}

/**
 * The public data of a deployment found on chain, discriminated by the ledger
 * era that recorded the deploy transaction. Narrow on `era` before reading
 * `tx`. `contractAddress` and `initialContractState` are present on both
 * variants; the era of `initialContractState` is its own, read it from the state.
 */
/**
 * The public data of a deployment found on chain whose deploy transaction was recorded by the
 * ledger-9 runtime.
 *
 * @remarks Separate from {@link Ledger9FinalizedDeployTxPublicData} for the reason
 * {@link Ledger8FoundDeployTxPublicData} is separate from its own finalized twin: the state is read
 * back from chain rather than built here, so its era follows the HEAD and not the deploy. Once the
 * head crosses the ledger 10 fork the indexer serves this contract's deploy state translated to
 * v10, while the deploy record that found it stays `era: 'v9'`.
 *
 * @see ADR 0018 for how the `Ledger9` names are used.
 */
export interface Ledger9FoundDeployTxPublicData extends Ledger9FinalizedTxData {
  /** The ledger address of the contract that was deployed. */
  readonly contractAddress: ContractAddress;
  /**
   * The initial public state of the contract, as bytes. Narrow on `.era` before decoding it with
   * your own runtime: `initialContractState.deserialize({ v9: ContractState, v10: ContractState10 })`.
   */
  readonly initialContractState: SerializedContractState<'v9' | 'v10'>;
}

export type FoundDeployTxPublicData =
  | Ledger8FoundDeployTxPublicData
  | Ledger9FoundDeployTxPublicData
  | Ledger10FinalizedDeployTxPublicData;

/**
 * What a contract maintenance update -- a verifier key inserted or removed, or the maintenance
 * authority replaced -- resolves with once the chain has recorded it.
 *
 * Nested like every other `contracts` result, so `era` names the pipeline and `public` carries the
 * record. The ledger 8 counterpart is `Ledger8FinalizedMaintenanceTxData`; the two together
 * are `FinalizedMaintenanceTxData`.
 */
export interface Ledger9FinalizedMaintenanceTxData {
  /** The pipeline that produced this result: always ledger 9 here. */
  readonly era: 'v9';
  /** The finalized record of the maintenance transaction. */
  readonly public: Ledger9FinalizedTxData;
}

/**
 * Data for a deployment found on chain by `findDeployedContract`.
 *
 * @remarks
 * **Privacy-sensitive type.** The `private` field carries the signing key and the initial private
 * state. Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9FoundDeployTxData<C extends Contract.Any> {
  /**
   * The pipeline this handle runs on: always ledger 9 here. The era that
   * recorded the deploy transaction is `public.era`.
   */
  readonly era: 'v9';
  /**
   * The data of the deploy transaction that is visible on the blockchain.
   */
  readonly public: FoundDeployTxPublicData;
  /**
   * The private data stored for this contract on this device.
   */
  readonly private: Ledger9UnsubmittedDeployTxPrivateData<C>;
}

/**
 * Data for a finalized deploy transaction submitted in this process.
 *
 * @remarks
 * **Privacy-sensitive type.** Inherits {@link Ledger9UnsubmittedDeployTxData}'s `private` field,
 * which transitively carries the unproven transaction, `newCoins`, signing key, initial private
 * state, and `initialZswapState`. Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9FinalizedDeployTxData<C extends Contract.Any> extends Ledger9UnsubmittedDeployTxData<C> {
  /**
   * The data of this transaction that is visible on the blockchain.
   */
  readonly public: Ledger9FinalizedDeployTxPublicData;
}

/**
 * The private data of an unsubmitted call transaction: the circuit execution's
 * private result ({@link Ledger9CallResultPrivate}) combined with the unproven
 * transaction data ({@link Ledger9UnsubmittedTxData}).
 */
export interface Ledger9UnsubmittedCallTxPrivateData<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>
  extends Ledger9CallResultPrivate<C, PCK>,
    Omit<Ledger9UnsubmittedTxData, 'unprovenTx'> {
  /**
   * The unproven transaction produced, as a handle of the era the NETWORK HEAD is on: v9 before the
   * ledger 10 fork and v10 after it.
   *
   * A ledger 9 contract keeps being CALLABLE across that fork (#1872), and the transaction then has
   * to be one the new head can read — so a call's handle follows the head where a
   * {@link Ledger9UnsubmittedDeployTxData}'s stays v9, a ledger 9 DEPLOY being refused outright on a
   * ledger 10 head. The artifact's own era is still `era: 'v9'` on the result around this (ADR 0011);
   * only the transaction moves.
   *
   * Narrow on `unprovenTx.era` before decoding it with your own ledger copy:
   * `unprovenTx.deserialize({ v9: Transaction, v10: Transaction10 })`.
   */
  readonly unprovenTx: LedgerTransaction<'Unproven', 'v9' | 'v10'>;
}

/**
 * Data for an unsubmitted call transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Intersects {@link Ledger9CallResult} (whose `private` field exposes
 * ZK inputs/outputs, the private transcript outputs, and the next private state) with an
 * additional {@link Ledger9UnsubmittedTxData} under `private` (carrying the unproven transaction
 * and new shielded coins). Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9UnsubmittedCallTxData<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>
  extends Ledger9CallResult<C, PCK> {
  /**
   * Private data relevant to this call transaction.
   */
  readonly private: Ledger9UnsubmittedCallTxPrivateData<C, PCK>;
}

/**
 * The public data of a finalized call transaction: the circuit execution's
 * public result ({@link Ledger9CallResultPublic}) combined with the finalized
 * transaction data ({@link Ledger9FinalizedTxData}).
 */
/**
 * The public half of a finalized ledger 9 call.
 *
 * @remarks A UNION, one member per era the record can be in, so `era` and `tx` stay correlated:
 * narrowing on `era` gives the matching handle, where a widened `tx` field would let a `'v9'`
 * record carry a v10 transaction. It is a union at all because a ledger 9 contract stays callable
 * across the ledger 10 fork (#1872) and the transaction carrying its call is then a v10 one. The
 * result around this still reports `era: 'v9'` for the PIPELINE (ADR 0011).
 */
export type Ledger9FinalizedCallTxPublicData =
  | (Ledger9CallResultPublic & Ledger9FinalizedTxData)
  | (Ledger9CallResultPublic & Ledger10FinalizedTxData);

/**
 * Data for a submitted, finalized call transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Inherits {@link Ledger9UnsubmittedCallTxData}'s `private` field,
 * which transitively carries the unproven transaction, new shielded coins, ZK inputs/outputs, the
 * private transcript outputs, and the next private state. Read only `public` when logging or
 * sending it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9FinalizedCallTxData<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>
  extends Ledger9UnsubmittedCallTxData<C, PCK> {
  /**
   * The circuit whose call this result describes.
   *
   * In a scope that made several calls this names the LAST one; `TxFailedError.circuitId` lists
   * all of them. Both eras carry it. Typed as the whole circuit-id union, not `PCK`: see
   * {@link OverloadTyping}.
   */
  readonly circuitId: Contract.ProvableCircuitId<C>;
  /**
   * Public data relevant to this call transaction.
   */
  readonly public: Ledger9FinalizedCallTxPublicData;
}

/**
 * Data returned from an asynchronous call transaction submission.
 * Contains the transaction ID and call transaction data without waiting for finalization.
 *
 * @remarks
 * **Privacy-sensitive type.** The `callTxData` field carries {@link Ledger9UnsubmittedCallTxData}
 * and transitively the unproven transaction and the call's private state. Read only `txId` when
 * logging or sending it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9SubmittedCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>
  extends SubmittedCallTxBase<Ledger9UnsubmittedCallTxData<C, PCK>> {
  /** See {@link Ledger9FinalizedCallTxData.circuitId}. */
  readonly circuitId: PCK;
  /**
   * The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v9';
}

/**
 * Data relevant to any unsubmitted transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Every field on this type is private: the `unprovenTx` field carries
 * the unproven transaction that the underlying zero-knowledge proofs were designed to keep
 * confidential, and `newCoins` includes shielded coin material that must not leak. Do not log,
 * serialize or transmit it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10UnsubmittedTxData extends UnsubmittedTxDataBase {
  /**
   * The unproven transaction produced, as a v9 handle. Read it with your own
   * ledger copy: `unprovenTx.deserialize({ v10: Transaction })`.
   */
  readonly unprovenTx: LedgerTransaction<'Unproven', 'v10'>;
}

/**
 * Base type for public data relevant to an unsubmitted deployment transaction.
 */
export interface Ledger10UnsubmittedDeployTxPublicData {
  /**
   * The ledger address of the contract that was deployed.
   */
  readonly contractAddress: ContractAddress;
  /**
   * The initial public state of the contract deployed to the blockchain, as bytes. Decode it with
   * your own runtime: `initialContractState.deserialize({ v10: ContractState })`.
   */
  readonly initialContractState: SerializedContractState<'v10'>;
}

/**
 * Base type for private data relevant to an unsubmitted deployment transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** The `signingKey` field carries the contract's maintenance authority,
 * and `initialPrivateState` carries application-defined private state that the zero-knowledge
 * proofs were designed to keep confidential. Do not log, serialize or transmit it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10UnsubmittedDeployTxPrivateData<C extends Contract.Any> {
  /**
   * The signing key that was added as the deployed contract's maintenance authority.
   */
  readonly signingKey: SigningKey;
  /**
   * The initial private state of the contract deployed to the blockchain. This
   * value is persisted if the transaction succeeds.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
}

/**
 * Base type for data relevant to an unsubmitted deployment transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Transitively contains {@link Ledger10UnsubmittedDeployTxPrivateData}
 * via the `private` field (signing key and initial private state). Read only `public` when logging
 * or sending it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10UnsubmittedDeployTxDataBase<C extends Contract.Any> {
  /**
   * The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v10';
  /**
   * The public data (data that will be revealed upon tx submission) relevant to the deployment transaction.
   */
  readonly public: Ledger10UnsubmittedDeployTxPublicData;
  /**
   * The private data (data that will not be revealed upon tx submission) relevant to the deployment transaction.
   */
  readonly private: Ledger10UnsubmittedDeployTxPrivateData<C>;
}

/**
 * The private data of an unsubmitted deployment transaction: the deploy-specific
 * private data ({@link Ledger10UnsubmittedDeployTxPrivateData}) combined with the
 * unproven transaction data ({@link Ledger10UnsubmittedTxData}) and the Zswap state
 * produced by running the contract constructor.
 */
export interface Ledger10UnsubmittedDeployTxPrivateDataFull<C extends Contract.Any>
  extends Ledger10UnsubmittedDeployTxPrivateData<C>,
    Ledger10UnsubmittedTxData {
  /**
   * The Zswap state produced as a result of running the contract constructor. Useful for when
   * inputs or outputs are created in the contract constructor.
   */
  readonly initialZswapState: ZswapLocalState10;
}

/**
 * Data for an unsubmitted deployment transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Extends {@link Ledger10UnsubmittedDeployTxDataBase} and further
 * embeds {@link Ledger10UnsubmittedTxData} (carrying the unproven transaction) plus the contract
 * constructor's `initialZswapState` under the `private` field. Read only `public` when logging or
 * sending it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10UnsubmittedDeployTxData<C extends Contract.Any> extends Ledger10UnsubmittedDeployTxDataBase<C> {
  /**
   * The data of this transaction that is only visible on the user device.
   */
  readonly private: Ledger10UnsubmittedDeployTxPrivateDataFull<C>;
}

/**
 * The public data of a finalized deployment transaction: the deploy-specific
 * public data ({@link Ledger10UnsubmittedDeployTxPublicData}) combined with the
 * finalized transaction data ({@link Ledger10FinalizedTxData}).
 */
export interface Ledger10FinalizedDeployTxPublicData extends Ledger10UnsubmittedDeployTxPublicData, Ledger10FinalizedTxData {}

/**
 * Data for a finalized deploy transaction submitted in this process.
 *
 * @remarks
 * **Privacy-sensitive type.** Inherits {@link Ledger10UnsubmittedDeployTxDataBase}'s `private`
 * field (signing key, initial private state). Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10FinalizedDeployTxDataBase<C extends Contract.Any> extends Ledger10UnsubmittedDeployTxDataBase<C> {
  /**
   * The data of this transaction that is visible on the blockchain.
   */
  readonly public: Ledger10FinalizedDeployTxPublicData;
}

/**
 * What a contract maintenance update -- a verifier key inserted or removed, or the maintenance
 * authority replaced -- resolves with once the chain has recorded it.
 *
 * Nested like every other `contracts` result, so `era` names the pipeline and `public` carries the
 * record. The ledger 8 counterpart is `Ledger8FinalizedMaintenanceTxData`; the two together
 * are `FinalizedMaintenanceTxData`.
 */
export interface Ledger10FinalizedMaintenanceTxData {
  /** The pipeline that produced this result: always ledger 10 here. */
  readonly era: 'v10';
  /** The finalized record of the maintenance transaction. */
  readonly public: Ledger10FinalizedTxData;
}

/**
 * Data for a deployment found on chain by `findDeployedContract`.
 *
 * @remarks
 * **Privacy-sensitive type.** The `private` field carries the signing key and the initial private
 * state. Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10FoundDeployTxData<C extends Contract.Any> {
  /**
   * The pipeline this handle runs on: always ledger 10 here. The era that
   * recorded the deploy transaction is `public.era`.
   */
  readonly era: 'v10';
  /**
   * The data of the deploy transaction that is visible on the blockchain.
   */
  readonly public: FoundDeployTxPublicData;
  /**
   * The private data stored for this contract on this device.
   */
  readonly private: Ledger10UnsubmittedDeployTxPrivateData<C>;
}

/**
 * Data for a finalized deploy transaction submitted in this process.
 *
 * @remarks
 * **Privacy-sensitive type.** Inherits {@link Ledger10UnsubmittedDeployTxData}'s `private` field,
 * which transitively carries the unproven transaction, `newCoins`, signing key, initial private
 * state, and `initialZswapState`. Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10FinalizedDeployTxData<C extends Contract.Any> extends Ledger10UnsubmittedDeployTxData<C> {
  /**
   * The data of this transaction that is visible on the blockchain.
   */
  readonly public: Ledger10FinalizedDeployTxPublicData;
}

/**
 * The private data of an unsubmitted call transaction: the circuit execution's
 * private result ({@link Ledger10CallResultPrivate}) combined with the unproven
 * transaction data ({@link Ledger10UnsubmittedTxData}).
 */
export interface Ledger10UnsubmittedCallTxPrivateData<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>
  extends Ledger10CallResultPrivate<C, PCK>,
    Ledger10UnsubmittedTxData {}

/**
 * Data for an unsubmitted call transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Intersects {@link Ledger10CallResult} (whose `private` field exposes
 * ZK inputs/outputs, the private transcript outputs, and the next private state) with an
 * additional {@link Ledger10UnsubmittedTxData} under `private` (carrying the unproven transaction
 * and new shielded coins). Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10UnsubmittedCallTxData<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>
  extends Ledger10CallResult<C, PCK> {
  /**
   * Private data relevant to this call transaction.
   */
  readonly private: Ledger10UnsubmittedCallTxPrivateData<C, PCK>;
}

/**
 * The public data of a finalized call transaction: the circuit execution's
 * public result ({@link Ledger10CallResultPublic}) combined with the finalized
 * transaction data ({@link Ledger10FinalizedTxData}).
 */
export interface Ledger10FinalizedCallTxPublicData extends Ledger10CallResultPublic, Ledger10FinalizedTxData {}

/**
 * Data for a submitted, finalized call transaction.
 *
 * @remarks
 * **Privacy-sensitive type.** Inherits {@link Ledger10UnsubmittedCallTxData}'s `private` field,
 * which transitively carries the unproven transaction, new shielded coins, ZK inputs/outputs, the
 * private transcript outputs, and the next private state. Read only `public` when logging or
 * sending it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10FinalizedCallTxData<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>
  extends Ledger10UnsubmittedCallTxData<C, PCK> {
  /**
   * The circuit whose call this result describes.
   *
   * In a scope that made several calls this names the LAST one; `TxFailedError.circuitId` lists
   * all of them. Both eras carry it. Typed as the whole circuit-id union, not `PCK`: see
   * {@link OverloadTyping}.
   */
  readonly circuitId: Contract.ProvableCircuitId<C>;
  /**
   * Public data relevant to this call transaction.
   */
  readonly public: Ledger10FinalizedCallTxPublicData;
}

/**
 * Data returned from an asynchronous call transaction submission.
 * Contains the transaction ID and call transaction data without waiting for finalization.
 *
 * @remarks
 * **Privacy-sensitive type.** The `callTxData` field carries {@link Ledger10UnsubmittedCallTxData}
 * and transitively the unproven transaction and the call's private state. Read only `txId` when
 * logging or sending it; see `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10SubmittedCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>
  extends SubmittedCallTxBase<Ledger10UnsubmittedCallTxData<C, PCK>> {
  /** See {@link Ledger10FinalizedCallTxData.circuitId}. */
  readonly circuitId: PCK;
  /**
   * The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v10';
}
