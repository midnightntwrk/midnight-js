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

/**
 * The guaranteed common contract of a circuit execution's result, shared by
 * every era.
 *
 * An era MAY add members to these bases; an era may NOT drop one. That is the
 * whole point of declaring them here: a member added to a base reaches both
 * eras' surfaces at once, so the two cannot drift as members are added.
 *
 * @see ADR-0009 for why these live in this package, and for the rule that
 *      separates a data-shape base from a behaviour-bearing one.
 */

import type { PartitionedTranscript, ShieldedCoinInfo } from '@midnightntwrk/midnight-js-protocol/v9';
import type {
  AlignedValue,
  Op,
  ZswapLocalState
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';

/**
 * The public, non-sensitive half of a circuit execution that every era carries: plain data only,
 * with no era-specific runtime handle (see ADR 0009).
 */
export interface CallResultPublicBase {
  /**
   * The public transcript the execution produced, unpartitioned.
   */
  readonly publicTranscript: Op<AlignedValue>[];
  /**
   * The public transcript partitioned into its guaranteed and fallible halves.
   * The guaranteed half must succeed for the transaction to be valid; the
   * fallible half may fail without invalidating it.
   */
  readonly partitionedTranscript: PartitionedTranscript;
}

/**
 * The ZK-confidential half of ONE contract call, in every era.
 *
 * The same three members describe the whole execution's private half and each
 * individual call in its tree, which is why they are declared once here rather
 * than twice.
 *
 * @remarks **Privacy-sensitive.** Every member is data the zero-knowledge
 * proofs were designed to keep confidential.
 */
export interface ContractCallPrivateBase {
  /**
   * ZK representation of the circuit arguments.
   */
  readonly input: AlignedValue;
  /**
   * ZK representation of the circuit result.
   */
  readonly output: AlignedValue;
  /**
   * ZK representation of the circuit's witness call results.
   */
  readonly privateTranscriptOutputs: AlignedValue[];
}

/**
 * The private, ZK-confidential half of a circuit execution that every era carries, generic over
 * the circuit's return value, the private state, and the era's Zswap local state.
 *
 * `nextZswapLocalState` was shared while ledger 8 and ledger 9 were the only eras -- their runtimes'
 * types are mutually assignable, asserted by `packages/protocol/src/test/v8-executable.test.ts`
 * (see ADR 0009). Ledger 10 broke that: `compact-runtime-v2` no longer records tree positions, so
 * its state has no `currentIndex`. The parameter defaults to the shared ledger 8/9 type, so every
 * existing use is unchanged and only ledger 10 names its own.
 *
 * @remarks **Privacy-sensitive.** Every member carries data the zero-knowledge
 * proofs were designed to keep confidential. Do not log, serialize or transmit
 * a value of a type derived from this one.
 *
 * @typeParam Result - What the circuit itself returned.
 * @typeParam PrivateState - The private state the execution produced.
 * @typeParam ZswapState - The era's Zswap local state; defaults to the ledger 8/9 shape.
 */
export interface CallResultPrivateBase<Result, PrivateState, ZswapState = ZswapLocalState> extends ContractCallPrivateBase {
  /**
   * The JS representation of the value the circuit returned.
   */
  readonly result: Result;
  /**
   * The private state resulting from executing the circuit.
   */
  readonly nextPrivateState: PrivateState;
  /**
   * The Zswap local state resulting from executing the circuit, as the era's own runtime types it.
   */
  readonly nextZswapLocalState: ZswapState;
}

/**
 * What every era carries alongside the transaction it composed.
 *
 * The composed transaction itself is NOT here: each era's own unsubmitted data
 * carries it as `unprovenTx`, an `UnprovenTx` handle of that era, beside the
 * fields only that era has.
 *
 * @remarks **Privacy-sensitive.** `newCoins` is shielded coin material.
 */
export interface UnsubmittedTxDataBase {
  /**
   * New coins created for the caller during the construction of the
   * transaction. Empty when the call minted nothing to the caller's own key.
   */
  readonly newCoins: ShieldedCoinInfo[];
}

/**
 * What a call transaction resolves with when it is submitted WITHOUT waiting
 * for finalization, in every era.
 *
 * There is no finalized record here and there cannot be one — the call has not
 * been recorded yet. The execution data is a different matter: it is complete
 * by the time the transaction is submitted, and unrecoverable afterwards
 * without composing a second transaction, so every era carries it.
 *
 * @typeParam CallTxData - That era's unsubmitted call transaction data.
 */
export interface SubmittedCallTxBase<CallTxData> {
  /**
   * The transaction ID returned from submission.
   */
  readonly txId: string;
  /**
   * The execution data of the call that was submitted.
   *
   * @remarks **Privacy-sensitive.** Carries the call's private half.
   */
  readonly callTxData: CallTxData;
}
