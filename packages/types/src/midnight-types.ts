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

import type {
  ContractAddress,
  IntentHash,
  RawTokenType,
  TransactionHash,
  TransactionId
} from '@midnightntwrk/midnight-js-protocol/v9';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';

import type { LedgerTransaction } from './ledger-transaction';

export type AnyProvableCircuitId = Contract.ProvableCircuitId<Contract.Any>;

export type AnyPrivateState = Contract.PrivateState<Contract.Any>;

/**
 * A type representing a prover key derived from a contract circuit.
 */
export type ProverKey = Uint8Array & {
  /**
   * Unique symbol brand.
   */
  readonly ProverKey: unique symbol;
};
/**

 * Creates a branded prover key representation from a prover key binary.
 *
 * @param uint8Array The prover key binary.
 */
export const createProverKey = (uint8Array: Uint8Array): ProverKey => {
  return uint8Array as ProverKey;
};

/**
 * A type representing a verifier key derived from a contract circuit.
 */
export type VerifierKey = Uint8Array & {
  /**
   * Unique symbol brand.
   */
  readonly VerifierKey: unique symbol;
};

/**
 * Creates a branded verifier key representation from a verifier key binary.
 *
 * @param uint8Array The verifier key binary.
 */
export const createVerifierKey = (uint8Array: Uint8Array): VerifierKey => {
  return uint8Array as VerifierKey;
};

/**
 * A type representing a zero-knowledge circuit intermediate representation derived from a contract circuit.
 */
export type ZKIR = Uint8Array & {
  /**
   * Unique symbol brand.
   */
  readonly ZKIR: unique symbol;
};

/**
 * Creates a branded ZKIR representation from a ZKIR binary.
 *
 * @param uint8Array The ZKIR binary.
 */
export const createZKIR = (uint8Array: Uint8Array): ZKIR => {
  return uint8Array as ZKIR;
};

/**
 * Contains all information required by the {@link ProofProvider}
 * @typeParam K - The type of the circuit ID.
 */
export interface ZKConfig<K extends string> {
  /**
   * A circuit identifier.
   */
  readonly circuitId: K;
  /**
   * The prover key corresponding to {@link ZKConfig.circuitId}.
   */
  readonly proverKey: ProverKey;
  /**
   * The verifier key corresponding to {@link ZKConfig.circuitId}.
   */
  readonly verifierKey: VerifierKey;
  /**
   * The zero-knowledge intermediate representation corresponding to {@link ZKConfig.circuitId}.
   */
  readonly zkir: ZKIR;
}

/**
 * Converts a ZKConfig object to ProvingKeyMaterial format.
 * @param zkConfig
 */
export const zkConfigToProvingKeyMaterial = <K extends string>(zkConfig: ZKConfig<K>) => {
  return {
    proverKey: zkConfig.proverKey,
    verifierKey: zkConfig.verifierKey,
    ir: zkConfig.zkir,
  };
}

/**
 * Indicates that the segment update is invalid.
 */
export const SegmentFail = 'SegmentFail' as const;

/**
 * Indicates that the segment is valid.
 */
export const SegmentSuccess = 'SegmentSuccess' as const;

/**
 * Represents the result of a segment operation, which can either be a successful operation
 * (`SegmentSuccess`) or a failed operation (`SegmentFail`).
 */
export type SegmentStatus = typeof SegmentSuccess | typeof SegmentFail;

/**
 * Indicates that the transaction is invalid.
 */
export const FailEntirely = 'FailEntirely' as const;

/**
 * Indicates that the transaction is valid but the portion of the transcript
 * that is allowed to fail (the portion after a checkpoint) did fail. All effects
 * from the guaranteed part of the transaction are kept but the effects from the
 * fallible part of the transaction are discarded.
 */
export const FailFallible = 'FailFallible' as const;

/**
 * Indicates that the guaranteed and fallible portions of the transaction were
 * successful.
 */
export const SucceedEntirely = 'SucceedEntirely' as const;

/**
 * The status of a transaction.
 */
export type TxStatus = typeof FailEntirely | typeof FailFallible | typeof SucceedEntirely;

/**
 * Represents an unshielded UTXO (Unspent Transaction Output).
 * Unshielded UTXOs are outputs that have not been shielded or encrypted, making them visible on the public ledger.
 */
export type UnshieldedUtxo = {
  /**
   * The unique identifier of the unshielded UTXO.
   */
  readonly owner: ContractAddress;
  /**
   * The identifier of the intent associated with the unshielded UTXO.
   * This is used to track the intent behind the creation or use of the UTXO.
   */
  readonly intentHash: IntentHash;
  /**
   * The type of token associated with the unshielded UTXO.
   * This indicates the kind of asset or currency represented by the UTXO.
   */
  readonly tokenType: RawTokenType;
  /**
   * The value of the unshielded UTXO, represented as a bigint.
   */
  readonly value: bigint;
}

/**
 * Represents a collection of unshielded UTXOs, which are unspent transaction outputs that are not shielded.
 * This type is used to manage and track the state of unshielded UTXOs.
 */
export type UnshieldedUtxos = {
  /**
   * Represents the unshielded UTXOs that have been created but not yet spent.
   */
  readonly created: readonly UnshieldedUtxo[];
  /**
   * Represents the unshielded UTXOs that have been spent.
   */
  readonly spent: readonly UnshieldedUtxo[];
};

/**
 * Represents the fees associated with a particular entity or operation.
 *
 * This type includes both the paid fees and the estimated fees. The paid fees represent
 * the amount that has already been settled, while the estimated fees provide a calculation
 * or projection of expected fees.
 */
export type Fees = {
  /**
   * The fees that have already been paid.
   */
  readonly paidFees: string;
  /**
   * The estimated fees that are expected to be incurred.
   */
  readonly estimatedFees: string;
};

/**
 * Block identifier
 */
export type BlockHash = string;

/**
 * The era-independent metadata every finalized-transaction record carries,
 * whichever ledger runtime produced it.
 *
 * Both variants of {@link FinalizedTxRead} extend this, so the two
 * variants differ only in their era, carried by `era` and by the era of the
 * `tx` handle, and cannot drift apart as fields are added here.
 */
export interface FinalizedTxRecord {
  /**
   * The status of a submitted transaction.
   */
  readonly status: TxStatus;
  /**
   * One of the transaction ID of the submitted transaction.
   */
  readonly txId: TransactionId;
  /**
   * All transaction IDs of the submitted transaction.
   */
  readonly identifiers: readonly TransactionId[];
  /**
   * The transaction hash of the transaction in which the original transaction was included.
   */
  readonly txHash: TransactionHash;
  /**
   * The block hash of the block in which the transaction was included.
   */
  readonly blockHash: BlockHash;
  /**
   * The block height of the block in which the transaction was included.
   */
  readonly blockHeight: number;
  /**
   * The timestamp of the block in which the transaction was included.
   */
  readonly blockTimestamp: number;
  /**
   * The author of the block in which the transaction was included.
   */
  readonly blockAuthor: string | null;
  /**
   * The indexer internal db ID.
   */
  readonly indexerId: number;
  /**
   * The protocol version of the transaction.
   */
  readonly protocolVersion: number;
  /**
   * The fees associated with the transaction, including both paid and estimated fees.
   */
  readonly fees: Fees;
  /**
   * The map that associates segment identifiers (numbers) with their corresponding status {@link SegmentStatus}.
   * The segment identifier is represented as a number (key in the map), and the status indicates the success or failure of the transaction update.
   */
  readonly segmentStatusMap: Map<number, SegmentStatus> | undefined;
  /**
   * Represents the unshielded outputs, typically used for transactions or operations
   * involving data or values that are not encrypted or concealed.
   */
  readonly unshielded: UnshieldedUtxos;
}

/**
 * Data for any finalized transaction produced by the v9 ledger runtime.
 *
 * This is the v9 variant of {@link FinalizedTxRead} — see
 * {@link Ledger8FinalizedTxData} for the v8 variant.
 *
 * NARROWING IS REQUIRED. A provider that decodes per era returns the v8 variant as
 * an ordinary value for any record whose `protocolVersion` places it in that
 * era.
 *
 * @see {@link VersionTaggedPayloads} for what the tag promises from this
 * framework's providers, and what it does not promise from a third party's.
 */
export interface Ledger9FinalizedTxData extends FinalizedTxRecord {
  /**
   * Discriminant identifying this as a v9 ledger record.
   */
  readonly era: 'v9';
  /**
   * The transaction that was finalized, as a v9 handle.
   */
  readonly tx: LedgerTransaction<'Finalized', 'v9'>;
}

/**
 * Data for any finalized transaction produced by the v10 ledger runtime.
 *
 * This is the v10 variant of {@link FinalizedTxRead} — see
 * {@link Ledger8FinalizedTxData} and {@link Ledger9FinalizedTxData} for the
 * older eras' variants.
 *
 * NARROWING IS REQUIRED. A provider that decodes per era returns an older era's
 * variant as an ordinary value for any record whose `protocolVersion` places it
 * in that era.
 *
 * @see {@link VersionTaggedPayloads} for what the tag promises from this
 * framework's providers, and what it does not promise from a third party's.
 */
export interface Ledger10FinalizedTxData extends FinalizedTxRecord {
  /**
   * Discriminant identifying this as a v10 ledger record.
   */
  readonly era: 'v10';
  /**
   * The transaction that was finalized, as a v10 handle.
   */
  readonly tx: LedgerTransaction<'Finalized', 'v10'>;
}

/**
 * Represents an unshielded balance, which is a balance that is not shielded or encrypted.
 * This type is used to track the available funds in an account that are visible on the public ledger.
 */
export type UnshieldedBalance = {
  /**
   * Represents the current number of funds available or held in an account.
   */
  readonly balance: bigint;
  /**
   * Represents the type of token in the system.
   */
  readonly tokenType: RawTokenType;
}

/**
 * Represents a collection of unshielded balances, which are balances that are not shielded or encrypted.
 */
export type UnshieldedBalances = UnshieldedBalance[];
