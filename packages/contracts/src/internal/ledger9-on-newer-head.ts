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

import {
  type ComposeCallEntry,
  type ComposeCallOptions,
  type LedgerEra,
  loadLedgerEra,
  reexpressOperationsForLedger10
} from '@midnightntwrk/midnight-js-protocol';
import { InvariantViolationError } from '@midnightntwrk/midnight-js-protocol/errors';
import type { ZswapChainState } from '@midnightntwrk/midnight-js-protocol/v9';
import type { ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { ContractState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { Transaction } from '@midnightntwrk/midnight-js-protocol/v10';
import { LedgerTransaction, type MidnightConfig } from '@midnightntwrk/midnight-js-types';
import {
  assertDefined,
  deserializeLedger10Parameters,
  deserializeLedger10ZswapChainState,
  intentTtl
} from '@midnightntwrk/midnight-js-utils';
import { Option } from 'effect';

import type { Ledger9ComposeTarget } from './era';
import { assertCallTxWellFormed, buildCheckedCallOffers } from './utils/ledger10-utils';
import type { EncryptionPublicKeyResolver } from './utils/zswap10-utils';

type Ledger9ContractCall = ContractExecutable.ContractExecutable.ContractCall;

const CALLER = '@midnightntwrk/midnight-js-contracts:createUnprovenCallTx';

/**
 * Where a ledger 9 call composes when the head has moved PAST ledger 9.
 *
 * Narrower than {@link Ledger9ComposeTarget} by one era, and that narrowing is load-bearing: the
 * registry below is re-expressed for ledger 10 unconditionally, so a `'v9'` target here would hand
 * a ledger 10 contract state to the ledger 9 composer. A v9 head composes through the ordinary
 * ledger 9 path instead, which this module is not on.
 */
export interface NewerHeadComposeTarget extends Ledger9ComposeTarget {
  readonly era: Exclude<LedgerEra, 'v8' | 'v9'>;
}

/** What composing a ledger 9 execution onto a newer head needs beyond the execution itself. */
export interface ComposeOntoNewerHeadOptions {
  /** The execution's calls, in trace order: cross-contract callees first, the root call last. */
  readonly calls: readonly Ledger9ContractCall[];
  readonly composeTarget: NewerHeadComposeTarget;
  /** The ledger 9 contract state of any contract in the tree, as the read decoded it. */
  readonly contractStateFor: (address: Ledger9ContractCall['contractAddress']) => ContractState | undefined;
  /** The ledger 9 zswap chain state of any contract in the tree, as the read decoded it. */
  readonly chainStateFor: (address: Ledger9ContractCall['contractAddress']) => ZswapChainState | undefined;
  readonly encryptionPublicKeyResolver: EncryptionPublicKeyResolver;
  readonly config: MidnightConfig;
}

// The operation registry the HEAD's composer reads, re-expressed from the ledger 9 state the call
// executed against. The same move the keep-state pipeline makes for a ledger 8 artifact: the
// registry crosses the fork as plain entry points, the state itself does not.
const headRegistryOf = async (contractState: ContractState): Promise<Uint8Array> => {
  const ledger9 = await loadLedgerEra('v9');
  return reexpressOperationsForLedger10(ledger9.decodeContractState(contractState.serialize()).entryPoints);
};

// `'unpartitioned'`, never `'partitioned'`: a partitioned source hands the executing era's
// `Transcript` objects straight into the head's `ContractCallPrototype`, and a v9-runtime object
// cannot cross into a v10 constructor. The unpartitioned source rebuilds a `QueryContext` from
// `preState` and lets the HEAD partition -- which is also what makes the partition charge against
// the head's `LedgerParameters` rather than the executing era's. compact-js publishes
// `partitionInputs` for exactly this (see its `CallPartitionInputs` remarks).
const transcriptSourceOf = (call: Ledger9ContractCall): ComposeCallEntry['transcript'] => ({
  kind: 'unpartitioned',
  // `partitionInputs.state` is the state the call ran AGAINST, not `public.contractState`, which is
  // the state it left. Encoded here because it is the one member of the set that is a live WASM
  // handle, and plain data is all that may cross an era seam (ADR 0020).
  preState: call.public.partitionInputs.state.encode(),
  publicTranscript: call.public.publicTranscript,
  partitionContext: {
    block: call.public.partitionInputs.block,
    effects: call.public.partitionInputs.effects,
    // The POST-execution commitments the call discovered, not `block.comIndices`, which is a
    // different map one dot away and produces a partition the head will not accept.
    comIndices: call.public.partitionInputs.comIndices
  }
});

/**
 * Builds the UNPROVEN transaction for a ledger 9 call whose head has crossed the 9 → 10 fork.
 *
 * The call executed in the ledger 9 Compact runtime — a compiled contract binds its on-chain
 * runtime at module scope, so a ledger 9 artifact yields ledger 9 objects whatever the head is —
 * and only the composition moves. Everything crossing to the head's composer is plain data.
 *
 * @param options The execution's calls and where they compose.
 * @returns The sealed unproven transaction handle, tagged with the head's era.
 * @throws InvariantViolationError if the head composes without asking for the Zswap offer, which
 * would drop every coin the call moved.
 * @see {@link Ledger9OnANewerHead}
 */
export const composeLedger9CallOntoNewerHead = async (
  options: ComposeOntoNewerHeadOptions
): Promise<LedgerTransaction<'Unproven', 'v10'>> => {
  const { calls, composeTarget, contractStateFor, chainStateFor, encryptionPublicKeyResolver, config } = options;
  const head = await loadLedgerEra(composeTarget.era);

  const entries: ComposeCallEntry[] = await Promise.all(
    calls.map(async (call) => {
      const contractState = contractStateFor(call.contractAddress);
      assertDefined(contractState, `Contract state for '${call.contractAddress}' is undefined`);

      return {
        contractAddress: String(call.contractAddress),
        circuitId: String(call.circuitId),
        contractStateBytes: await headRegistryOf(contractState),
        ledgerParametersBytes: composeTarget.ledgerParametersBytes,
        transcript: transcriptSourceOf(call),
        privateTranscriptOutputs: call.private.privateTranscriptOutputs,
        input: call.private.input,
        output: call.private.output,
        // A callee reuses the randomness binding it to its caller; the root samples fresh, which
        // the head's composer does when this is absent.
        communicationCommitmentRandomness: Option.match(call.communicationCommitment, {
          onSome: (commitment) => commitment.commCommRand,
          onNone: () => undefined
        })
      };
    })
  );

  let offered = false;
  const composeOptions: ComposeCallOptions = {
    calls: entries,
    networkId: config.networkId,
    ttl: intentTtl(config),
    zswapOffer: (partitions) => {
      offered = true;
      const offers = buildCheckedCallOffers(
        calls.map((call, index) => {
          const partitionedTranscript = partitions[index];
          assertDefined(
            partitionedTranscript,
            `The '${composeTarget.era}' ledger composed call ${index} without a transcript partition to ` +
              'route its Zswap offer against.'
          );
          const chainState = chainStateFor(call.contractAddress);
          return {
            contractAddress: call.contractAddress,
            zswapLocalState: call.private.zswapLocalState,
            // Re-read, not re-decoded: every era writes `zswap-ledger-state[v5]`, so the head's
            // runtime reads the ledger 9 reader's own bytes. Only the CONTRACT state has an
            // era-distinct tag and needs rebuilding.
            zswapChainState:
              chainState === undefined
                ? undefined
                : deserializeLedger10ZswapChainState(chainState.serialize(), { caller: CALLER }),
            partitionedTranscript
          };
        }),
        encryptionPublicKeyResolver
      );

      return { guaranteedBytes: offers.guaranteed?.serialize(), fallibleBytes: offers.fallible?.serialize() };
    }
  };

  const composed = head.composeCallTx(composeOptions);
  // A head that never called the factory would drop every coin movement silently.
  if (!offered) {
    throw new InvariantViolationError(
      `The '${composeTarget.era}' ledger composed a ledger 9 call but never asked for its Zswap offer.`
    );
  }

  const handle = LedgerTransaction.fromBytes(composeTarget.era, 'Unproven', composed.txBytes);
  assertCallTxWellFormed(
    handle.deserialize({ v10: Transaction }),
    config.networkId,
    deserializeLedger10Parameters(composeTarget.ledgerParametersBytes, { caller: CALLER })
  );
  return handle;
};
