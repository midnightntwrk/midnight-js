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
import {
  ChargedState,
  communicationCommitmentRandomness,
  ContractCallPrototype,
  ContractDeploy,
  type ContractState as LedgerContractState,
  type EncPublicKey,
  Intent,
  type LedgerParameters,
  LedgerState,
  QueryContext as LedgerQueryContext,
  Transaction,
  type Transcript,
  type UnprovenOffer,
  type UnprovenTransaction,
  UnshieldedOffer,
  type UtxoOutput,
  WellFormedStrictness,
  type ZswapChainState
} from '@midnightntwrk/midnight-js-protocol/v10';
import type { ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v10/compact-js';
import {
  type AlignedValue,
  type ContractAddress,
  type ContractState,
  type QueryContext,
  type ZswapLocalState} from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import {
  encodeContractKeyLocation,
  hashVerifierKey,
  type MidnightConfig
} from '@midnightntwrk/midnight-js-types';
import {
  assertDefined,
  decodeLedger10StateValue,
  deserializeLedger10CompactContractState,
  deserializeLedger10ContractState,
  intentTtl
} from '@midnightntwrk/midnight-js-utils';
import { Option } from 'effect';

import { BlankVerifierKeySlotError, TxNotWellFormedError, ZswapOutputResolutionError } from '../../errors';
import {
  type EncryptionPublicKeyResolver,
  type ZswapCallContribution,
  zswapCallsToSegmentedOffer,
  zswapStateToOffer
} from './zswap10-utils';

const PKG = '@midnightntwrk/midnight-js-contracts';

export const toLedgerContractState = (contractState: ContractState): LedgerContractState =>
  deserializeLedger10ContractState(contractState.serialize(), { caller: `${PKG}:toLedgerContractState` });

export const fromLedgerContractState = (contractState: LedgerContractState): ContractState =>
  deserializeLedger10CompactContractState(contractState.serialize(), { caller: `${PKG}:fromLedgerContractState` });

export const toLedgerQueryContext = (queryContext: QueryContext): LedgerQueryContext => {
  const stateValue = decodeLedger10StateValue(queryContext.state.state.encode(), { caller: `${PKG}:toLedgerQueryContext` });
  const ledgerQueryContext = new LedgerQueryContext(new ChargedState(stateValue), queryContext.address);
  // The above method of converting to ledger query context only retains the state. So, we have to set the settable properties manually
  ledgerQueryContext.block = queryContext.block;
  ledgerQueryContext.effects = queryContext.effects;
  return ledgerQueryContext;
}

export const createUnprovenLedgerDeployTx = (
  contractState: ContractState,
  zswapLocalState: ZswapLocalState,
  encryptionPublicKey: EncPublicKey | EncryptionPublicKeyResolver,
  config: MidnightConfig
): [ContractAddress, ContractState, UnprovenTransaction] => {
  const ttl = intentTtl(config);
  const { networkId } = config;
  const contractDeploy = new ContractDeploy(toLedgerContractState(contractState));
  return [
    contractDeploy.address,
    fromLedgerContractState(contractDeploy.initialState),
    Transaction.fromParts(
      networkId,
      zswapStateToOffer(zswapLocalState, encryptionPublicKey),
      undefined,
      Intent.new(ttl).addDeploy(contractDeploy)
    )
  ];
}

export const extractUserAddressedOutputs = (
  transcript: Transcript<AlignedValue> | undefined
): UtxoOutput[] => {
  if (!transcript) return [];

  const outputs: UtxoOutput[] = [];
  for (const [[tokenType, publicAddress], value] of transcript.effects.claimedUnshieldedSpends) {
    if (publicAddress.tag === 'user' && tokenType.tag !== 'dust') {
      outputs.push({
        value,
        owner: publicAddress.address,
        type: tokenType.raw
      });
    }
  }
  return outputs;
};

// Offer count must equal claim count per contract-addressed coin. The chain checks it only after
// proving, naming neither side (verify.rs:1499-1560), so it is checked here first (see CrossContractOffers).
const assertReceivesMatchClaims = (
  calls: readonly ZswapCallContribution[],
  segmentedOffers: { guaranteed: UnprovenOffer | undefined; fallible: UnprovenOffer | undefined }
): void => {
  const tally = (entries: readonly string[]): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const entry of entries) counts.set(entry, (counts.get(entry) ?? 0) + 1);
    return counts;
  };
  const key = (segment: number, commitment: string, address: string): string =>
    `segment ${segment} / ${commitment} / ${address}`;

  const offered: string[] = [];
  for (const [segment, offer] of [
    [0, segmentedOffers.guaranteed],
    [1, segmentedOffers.fallible]
  ] as const) {
    if (offer === undefined) continue;
    for (const item of [...offer.outputs, ...offer.transients]) {
      if (item.contractAddress === undefined) continue;
      offered.push(key(segment, String(item.commitment), String(item.contractAddress)));
    }
  }

  const claimed: string[] = [];
  for (const call of calls) {
    call.partitionedTranscript.forEach((half, segment) => {
      if (half === undefined) return;
      for (const commitment of half.effects.claimedShieldedReceives) {
        claimed.push(key(segment, String(commitment), String(call.contractAddress)));
      }
    });
  }

  const offeredCounts = tally(offered);
  const claimedCounts = tally(claimed);
  const differences = Array.from(new Set([...offeredCounts.keys(), ...claimedCounts.keys()]))
    .map((entry) => ({ entry, offered: offeredCounts.get(entry) ?? 0, claimed: claimedCounts.get(entry) ?? 0 }))
    .filter(({ offered: o, claimed: c }) => o !== c);
  if (differences.length === 0) return;

  throw new ZswapOutputResolutionError(
    `A shielded coin addressed to a contract must be claimed as received by that contract as many ` +
      `times as the offers carry it, and these do not match. A transaction like this is rejected ` +
      `after proving. Offer count vs claim count:\n` +
      differences
        .map(({ entry, offered: o, claimed: c }) => `  ${entry}: offered ${o}, claimed ${c}`)
        .join('\n')
  );
};

export const buildCheckedCallOffers = (
  contributions: readonly ZswapCallContribution[],
  encryptionPublicKey: EncPublicKey | EncryptionPublicKeyResolver
): ReturnType<typeof zswapCallsToSegmentedOffer> => {
  const offers = zswapCallsToSegmentedOffer(contributions, encryptionPublicKey);
  assertReceivesMatchClaims(contributions, offers);
  return offers;
};

// One unproven call transaction from every call in the tree (see CrossContractOffers). Precondition:
// each invoked operation carries its deployed verifier key, whose hash the key location embeds.
export const createUnprovenLedgerCallTx = (
  calls: readonly ContractExecutable.ContractExecutable.ContractCall[],
  contractStateFor: (address: ContractExecutable.ContractExecutable.ContractCall['contractAddress']) => ContractState | undefined,
  chainStateFor: (
    address: ContractExecutable.ContractExecutable.ContractCall['contractAddress']
  ) => ZswapChainState | undefined,
  encryptionPublicKey: EncPublicKey | EncryptionPublicKeyResolver,
  config: MidnightConfig
): UnprovenTransaction => {
  const ttl = intentTtl(config);
  const { networkId } = config;
  // Calls are in execution-trace order: cross-contract callees first, the root call last.
  const rootCall = calls[calls.length - 1];
  assertDefined(rootCall, 'Expected at least one contract call');

  // Sub-calls reuse the commitment randomness binding them to their caller; the root samples fresh.
  // Key locations are contract-qualified (see CrossContractOffers "Building each call").
  let intent = Intent.new(ttl);
  for (const call of calls) {
    const callContractState = contractStateFor(call.contractAddress);
    assertDefined(callContractState, `Contract state for '${call.contractAddress}' is undefined`);
    const op = toLedgerContractState(callContractState).operation(call.circuitId);
    if (op === undefined || op === null) {
      throw new InvalidArgumentError(`Operation '${call.circuitId}' is undefined for contract '${call.contractAddress}'`);
    }
    // The key location hashes the operation's deployed verifier key, so a blank slot is refused here
    // rather than as an opaque "expected Uint8Array" throw from the hasher.
    if (op.verifierKey === undefined || op.verifierKey === null) {
      throw new BlankVerifierKeySlotError(call.circuitId);
    }
    intent = intent.addCall(
      new ContractCallPrototype(
        call.contractAddress,
        call.circuitId,
        op,
        call.public.partitionedTranscript[0],
        call.public.partitionedTranscript[1],
        call.private.privateTranscriptOutputs,
        call.private.input,
        call.private.output,
        Option.match(call.communicationCommitment, {
          onSome: (commitment) => commitment.commCommRand,
          onNone: () => communicationCommitmentRandomness()
        }),
        encodeContractKeyLocation({
          contractAddress: String(call.contractAddress),
          circuitId: String(call.circuitId),
          verifierKeyHash: hashVerifierKey(op.verifierKey)
        }),
        // One entry per `inner_proof` instruction, empty ones included: the ledger matches by position.
        [...call.private.innerProofs]
      )
    );
  }

  // Aggregated across EVERY call, per segment: the root alone would drop a callee's payout.
  const guaranteedOutputs = calls.flatMap((call) => extractUserAddressedOutputs(call.public.partitionedTranscript[0]));
  if (guaranteedOutputs.length > 0) {
    intent.guaranteedUnshieldedOffer = UnshieldedOffer.new([], guaranteedOutputs, []);
  }

  const fallibleOutputs = calls.flatMap((call) => extractUserAddressedOutputs(call.public.partitionedTranscript[1]));
  if (fallibleOutputs.length > 0) {
    intent.fallibleUnshieldedOffer = UnshieldedOffer.new([], fallibleOutputs, []);
  }

  // Shielded coins also come from every call, each input bound to its spender (see CrossContractOffers).
  const segmentedOffers = buildCheckedCallOffers(
    calls.map((call) => ({
      contractAddress: call.contractAddress,
      zswapLocalState: call.private.zswapLocalState,
      zswapChainState: chainStateFor(call.contractAddress),
      partitionedTranscript: call.public.partitionedTranscript
    })),
    encryptionPublicKey
  );

  return Transaction.fromPartsRandomized(
    networkId,
    segmentedOffers.guaranteed,
    segmentedOffers.fallible,
    intent
  );
};

export const assertCallTxWellFormed = (
  tx: UnprovenTransaction,
  networkId: string,
  ledgerParameters: LedgerParameters
): void => {
  // Not yet proven, signed or balanced, so the ledger checks the rest: structure, claims, call order.
  const strictness = new WellFormedStrictness();
  strictness.enforceBalancing = false;
  strictness.verifyNativeProofs = false;
  strictness.verifyContractProofs = false;
  strictness.verifySignatures = false;
  strictness.enforceLimits = false;
  const referenceState = LedgerState.blank(networkId);
  referenceState.parameters = ledgerParameters;
  try {
    tx.wellFormed(referenceState, strictness, new Date());
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new TxNotWellFormedError(`The ledger refuses this call's transaction, so it is not proven: ${reason}`, {
      cause: error
    });
  }
};
