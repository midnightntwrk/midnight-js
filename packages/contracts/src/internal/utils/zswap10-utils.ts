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

import { InvariantViolationError } from '@midnightntwrk/midnight-js-protocol/errors';
import {
  type AlignedValue,
  type CoinCommitment,
  coinCommitment,
  type CoinPublicKey,
  type ContractAddress,
  type EncPublicKey,
  type Nullifier,
  type PartitionedTranscript,
  type QualifiedShieldedCoinInfo,
  type ShieldedCoinInfo,
  type Transcript,
  type UnprovenInput,
  type UnprovenOffer,
  type UnprovenOutput,
  type UnprovenTransient,
  type ZswapChainState,
  ZswapInput,
  ZswapOffer,
  ZswapOutput,
  ZswapTransient} from '@midnightntwrk/midnight-js-protocol/v10';
import { type Recipient, type ZswapLocalState } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import type { NetworkId } from '@midnightntwrk/midnight-js-types';
import {
  assertDefined,
  assertIsContractAddress,
  parseCoinPublicKeyToHex,
  parseEncPublicKeyToHex
} from '@midnightntwrk/midnight-js-utils';

import { ZswapOutputResolutionError } from '../../errors';

/**
 * Resolves a CoinPublicKey to the corresponding EncPublicKey for output encryption.
 * Returns undefined if the key cannot be resolved.
 */
export type EncryptionPublicKeyResolver = (coinPublicKey: CoinPublicKey) => EncPublicKey | undefined;

/** Zero-initialized CoinPublicKey — the well-known shielded burn address from Compact's `shieldedBurnAddress()`. */
export const SHIELDED_BURN_COIN_PUBLIC_KEY: CoinPublicKey = '0'.repeat(64);

/**
 * Encryption key for burn outputs. Coins sent here are unspendable (null coin secret key),
 * so the specific key doesn't matter — but it must be a valid Jubjub curve point.
 * Derived via SHA-256("midnight:burn-encryption-key:{i}") with i=9 (first valid point).
 */
export const BURN_ENCRYPTION_PUBLIC_KEY: EncPublicKey = 'f5b9fa49d3c4f06582dab6ba45c85f6b1927873105b4c8cf363b9b57ca910f65';

/**
 * Creates a resolver that maps CoinPublicKey to EncPublicKey for output encryption.
 * Handles the wallet's own key, the well-known burn address, and optional additional mappings.
 */
export const createEncryptionPublicKeyResolver = (
  networkId: NetworkId,
  walletCoinPublicKey: CoinPublicKey,
  walletEncryptionPublicKey: EncPublicKey,
  additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>
): EncryptionPublicKeyResolver => {
  const normalizedWalletCpk = parseCoinPublicKeyToHex(walletCoinPublicKey, networkId);
  const normalizedWalletEpk = parseEncPublicKeyToHex(walletEncryptionPublicKey, networkId);

  // Ensure additional mappings are normalized to hex as well, for consistent lookup.
  const normalizedAdditionalMappings = additionalCoinEncPublicKeyMappings
    ? new Map(
        Array.from(additionalCoinEncPublicKeyMappings, ([k, v]) => [
          parseCoinPublicKeyToHex(k, networkId),
          parseEncPublicKeyToHex(v, networkId)
        ])
      )
    : undefined;

  return (coinPublicKey: CoinPublicKey): EncPublicKey | undefined => {
    const normalizedCpk = parseCoinPublicKeyToHex(coinPublicKey, networkId);

    if (normalizedCpk === normalizedWalletCpk) {
      return normalizedWalletEpk;
    }

    if (normalizedCpk === SHIELDED_BURN_COIN_PUBLIC_KEY) {
      return BURN_ENCRYPTION_PUBLIC_KEY;
    }

    return normalizedAdditionalMappings?.get(normalizedCpk);
  };
};

export const checkKeys = (coinInfo: ShieldedCoinInfo): void =>
  Object.keys(coinInfo).forEach((key) => {
    if (key !== 'value' && key !== 'type' && key !== 'nonce') {
      throw new InvariantViolationError(`Key '${key}' should not be present in output data ${coinInfo}`);
    }
  });

export const serializeCoinInfo = (coinInfo: ShieldedCoinInfo): string => {
  checkKeys(coinInfo);
  return JSON.stringify({
    ...coinInfo,
    value: { __big_int_val__: coinInfo.value.toString() }
  });
};

export const serializeQualifiedShieldedCoinInfo = (coinInfo: QualifiedShieldedCoinInfo): string => {
  const { mt_index: _, ...rest } = coinInfo;
  return serializeCoinInfo(rest);
};

export const deserializeCoinInfo = (coinInfo: string): ShieldedCoinInfo => {
  const res = JSON.parse(coinInfo, (key: string, value: unknown) => {
    if (
      key === 'value' &&
      value != null &&
      typeof value === 'object' &&
      '__big_int_val__' in value &&
      typeof value.__big_int_val__ === 'string'
    ) {
      return BigInt(value.__big_int_val__);
    }
    return value;
  });
  checkKeys(res);
  return res;
};

export const createZswapOutput = (
  {
    coinInfo,
    recipient
  }: {
    coinInfo: ShieldedCoinInfo;
    recipient: Recipient;
  },
  encryptionPublicKeyResolver: EncryptionPublicKeyResolver,
  segmentNumber = 0
): UnprovenOutput => {
  if (!recipient.is_left) {
    return ZswapOutput.newContractOwned(coinInfo, segmentNumber, recipient.right);
  }
  const encryptionPublicKey = encryptionPublicKeyResolver(recipient.left);
  if (!encryptionPublicKey) {
    throw new ZswapOutputResolutionError(
      `Unable to resolve encryption public key for recipient ${recipient.left}. ` +
      `Provide a mapping via the encryptionPublicKeyResolver.`
    );
  }
  return ZswapOutput.new(coinInfo, segmentNumber, recipient.left, encryptionPublicKey);
};

export const zswapStateToNewCoins = (receiverCoinPublicKey: CoinPublicKey, zswapState: ZswapLocalState): ShieldedCoinInfo[] =>
  zswapState.outputs
    // `is_left` FIRST: `decodeRecipient` fills both `left` and `right` whatever the tag says, so `left`
    // alone misreads a contract-owned output. Same order as `createZswapOutput`.
    .filter((output) => output.recipient.is_left && output.recipient.left === receiverCoinPublicKey)
    .map(({ coinInfo }) => coinInfo);

// From every call, not the root alone. De-duplicated by contents: a contract called twice reports
// the same output twice, and the recipient is fixed here.
export const zswapCallsToNewCoins = (
  receiverCoinPublicKey: CoinPublicKey,
  zswapStates: readonly ZswapLocalState[]
): ShieldedCoinInfo[] =>
  Array.from(
    new Map(
      zswapStates
        .flatMap((zswapState) => zswapStateToNewCoins(receiverCoinPublicKey, zswapState))
        .map((coinInfo) => [serializeCoinInfo(coinInfo), coinInfo])
    ).values()
  );

/**
 * Creates an EncryptionPublicKeyResolver for a ZswapLocalState, validating that the
 * state's coin public key matches the wallet's. Handles the burn address and optional
 * additional recipient mappings.
 */
export const encryptionPublicKeyResolverForZswapState = (
  networkId: NetworkId,
  zswapState: ZswapLocalState,
  walletCoinPublicKey: CoinPublicKey,
  walletEncryptionPublicKey: EncPublicKey,
  additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>
): EncryptionPublicKeyResolver => {
  const walletCpkHex = parseCoinPublicKeyToHex(walletCoinPublicKey, networkId);
  const localCpkHex = parseCoinPublicKeyToHex(zswapState.coinPublicKey, networkId);

  if (localCpkHex !== walletCpkHex) {
    throw new ZswapOutputResolutionError('Unable to lookup encryption public key (Unsupported coin)');
  }

  return createEncryptionPublicKeyResolver(
    networkId,
    walletCoinPublicKey,
    walletEncryptionPublicKey,
    additionalCoinEncPublicKeyMappings
  );
};

export const GUARANTEED_SEGMENT_NUMBER = 0;
export const FALLIBLE_SEGMENT_NUMBER = 1;

// Seconds of past roots `postBlockUpdate` retains. Historical roots only, not the current root used
// here, and unrelated to the transaction TTL.
export const ZSWAP_MERKLE_ROOT_RETENTION_SECONDS = 3600n;

// Type and value travel with the item: a commitment or nullifier key cannot be decoded back.
type BucketEntry<U> = {
  readonly unproven: U;
  readonly type: string;
  readonly value: bigint;
};

// Keyed by commitment (outputs, transients) and nullifier (inputs), which include the owner, so one
// set of buckets is correct across the call tree (see CrossContractOffers "One set of buckets").
type SegmentBucket = {
  outputs: Map<string, BucketEntry<UnprovenOutput>>;
  inputs: Map<string, BucketEntry<UnprovenInput>>;
  transients: Map<string, BucketEntry<UnprovenTransient>>;
};

const emptyBucket = (): SegmentBucket => ({
  outputs: new Map(),
  inputs: new Map(),
  transients: new Map()
});

type SegmentMatchPredicate = (transcript: Transcript<AlignedValue>) => boolean;

const segmentForMatch = (
  matches: SegmentMatchPredicate,
  partitionedTranscripts: readonly PartitionedTranscript[],
  errorContext: string
): 0 | 1 => {
  // Every transcript of the owner: a coin carried into a later call was claimed in an earlier one.
  if (partitionedTranscripts.some(([guaranteed]) => guaranteed !== undefined && matches(guaranteed))) {
    return GUARANTEED_SEGMENT_NUMBER;
  }
  if (partitionedTranscripts.some(([, fallible]) => fallible !== undefined && matches(fallible))) {
    return FALLIBLE_SEGMENT_NUMBER;
  }
  // Both halves given and neither matches: throw, never fall through to segment 0.
  if (partitionedTranscripts.some(([guaranteed, fallible]) => guaranteed !== undefined && fallible !== undefined)) {
    throw new InvariantViolationError(
      `${errorContext} not present in either segment of the partitioned transcript. ` +
        `Local zswap state does not match the contract's declared effects.`
    );
  }
  // No segment information available (no-transcript callers) — place in guaranteed.
  return GUARANTEED_SEGMENT_NUMBER;
};

// Ledger routes outputs by union of receives ∪ spends — user-bound outputs appear
// in `claimedShieldedSpends`, contract-owned in `claimedShieldedReceives`.
const segmentForCommitment = (
  commitment: CoinCommitment,
  partitionedTranscripts: readonly PartitionedTranscript[]
): 0 | 1 =>
  segmentForMatch(
    (t) =>
      t.effects.claimedShieldedReceives.includes(commitment) ||
      t.effects.claimedShieldedSpends.includes(commitment),
    partitionedTranscripts,
    `Shielded commitment ${commitment}`
  );

const segmentForNullifier = (
  nullifier: Nullifier,
  partitionedTranscripts: readonly PartitionedTranscript[]
): 0 | 1 =>
  segmentForMatch(
    (t) => t.effects.claimedNullifiers.includes(nullifier),
    partitionedTranscripts,
    `Shielded nullifier ${nullifier}`
  );

const mergeOffers = (...offers: (UnprovenOffer | undefined)[]): UnprovenOffer | undefined => {
  const defined = offers.filter((o): o is UnprovenOffer => o != null);
  if (defined.length === 0) return undefined;
  return defined.reduce((acc, curr) => acc.merge(curr));
};

const entriesToOffer = <U extends UnprovenInput | UnprovenOutput | UnprovenTransient>(
  entries: Map<string, BucketEntry<U>>,
  f: (u: U, type: string, value: bigint) => UnprovenOffer
): UnprovenOffer | undefined => {
  if (entries.size === 0) {
    return undefined;
  }
  return Array.from(entries.values(), ({ unproven, type, value }) => f(unproven, type, value)).reduce((acc, curr) =>
    acc.merge(curr)
  );
};

const bucketToOffer = (bucket: SegmentBucket): UnprovenOffer | undefined =>
  mergeOffers(
    entriesToOffer(bucket.inputs, ZswapOffer.fromInput),
    entriesToOffer(bucket.outputs, ZswapOffer.fromOutput),
    entriesToOffer(bucket.transients, ZswapOffer.fromTransient)
  );

export type ZswapCallContribution = {
  // Owns every input: a contract-owned nullifier is `H(coin ‖ sender)`.
  readonly contractAddress: ContractAddress | undefined;
  // One accumulator per contract, not per call.
  readonly zswapLocalState: ZswapLocalState;
  // Needed only to spend a coin already settled on chain.
  readonly zswapChainState: ZswapChainState | undefined;
  // Routing looks across every transcript the owner produced, not only this one.
  readonly partitionedTranscript: PartitionedTranscript;
};

type ShieldedOutput = ZswapLocalState['outputs'][number];
type ShieldedInput = ZswapLocalState['inputs'][number];

// The commitment is derived once here; bucketing, de-duplication and pairing all key on it.
type ResolvedOutput = {
  readonly commitment: CoinCommitment;
  readonly coinInfo: ShieldedCoinInfo;
  readonly build: (segment: 0 | 1) => UnprovenOutput;
};

const resolveOutput = (output: ShieldedOutput, resolver: EncryptionPublicKeyResolver): ResolvedOutput => {
  if (output.recipient.is_left) {
    // coinCommitment avoids invoking the encryption-key resolver twice.
    return {
      commitment: coinCommitment(output.coinInfo, output.recipient.left),
      coinInfo: output.coinInfo,
      build: (segment) => createZswapOutput(output, resolver, segment)
    };
  }
  // No public commitment helper for contract-owned outputs: probe with segment 0 (the commitment is
  // segment-independent, pinned by invariant tests) and reuse the probe for guaranteed.
  const address = output.recipient.right;
  const probe = ZswapOutput.newContractOwned(output.coinInfo, GUARANTEED_SEGMENT_NUMBER, address);
  return {
    commitment: probe.commitment,
    coinInfo: output.coinInfo,
    build: (segment) =>
      segment === GUARANTEED_SEGMENT_NUMBER ? probe : ZswapOutput.newContractOwned(output.coinInfo, segment, address)
  };
};

// A call knows its contract; the single-state entry points do not, and pair by coin info only.
type ShieldedOwner =
  | { readonly kind: 'contract'; readonly address: ContractAddress; readonly chainState: ZswapChainState | undefined }
  | { readonly kind: 'unattributed' };

// One owner's activity across the tree: routing works per owner (see CrossContractOffers "Folding per owner first").
type OwnerActivity = {
  readonly owner: ShieldedOwner;
  readonly outputs: readonly ResolvedOutput[];
  readonly inputs: readonly ShieldedInput[];
  readonly transcripts: readonly PartitionedTranscript[];
};

/**
 * An input as ledger 10 states it, whichever era's execution produced it.
 *
 * A ledger 8 or ledger 9 execution records a tree position on every input (`mt_index`, making it a
 * `QualifiedShieldedCoinInfo`); a ledger 10 one does not. This builder is reached from BOTH, because
 * the keep-state pipeline composes a PRE-FORK execution onto a ledger 10 head -- so the position is
 * dropped here, once, where inputs enter. Without this, `serializeCoinInfo`'s `checkKeys` refuses the
 * coin outright and a keep-state call that spends a transient cannot be composed at all.
 *
 * Dropping it is sound rather than lossy, for two reasons that have to hold together:
 *
 * - Every input reaching this builder is a TRANSIENT, created and spent inside the same call.
 *   `spendsHeldCoin` refuses a keep-state call that spends a coin already settled on chain, which is
 *   the only kind that HAS a meaningful tree position.
 * - So collapsing two inputs that differ only by `mt_index` cannot merge two distinct spends: a
 *   transient has no position on the tree yet, and its `nonce` already makes the coin unique.
 *
 * Ledger 10 resolves the position it needs from the rehashed chain state instead -- see the
 * `ZswapInput.newContractOwned` call below, which omits the trailing `mtIndex` argument for the
 * same reason.
 */
const asLedger10Input = (input: ShieldedInput): ShieldedInput => {
  if (!('mt_index' in input)) {
    return input;
  }
  const { mt_index: _treePosition, ...coinInfo } = input as ShieldedInput & { readonly mt_index: bigint };

  return coinInfo;
};

/**
 * Identity of an input: the coin alone.
 *
 * Ledger 10's `ZswapLocalState` records no tree position, so unlike ledger 9 there is no `mt_index`
 * to key on. The coin is still unique: its `nonce` exists precisely to stop it colliding with
 * another coin.
 */
const inputKey = (coinInfo: ShieldedInput): string => serializeCoinInfo(coinInfo);

// Union by identity, never the last snapshot; transcripts kept in full (see CrossContractOffers).
const groupByOwner = (
  contributions: readonly ZswapCallContribution[],
  resolver: EncryptionPublicKeyResolver
): readonly OwnerActivity[] => {
  type Draft = {
    owner: ShieldedOwner;
    readonly outputs: Map<string, ResolvedOutput>;
    readonly inputs: Map<string, ShieldedInput>;
    readonly transcripts: PartitionedTranscript[];
  };
  const drafts = new Map<string, Draft>();
  for (const { contractAddress, zswapLocalState, zswapChainState, partitionedTranscript } of contributions) {
    if (contractAddress !== undefined) assertIsContractAddress(contractAddress);
    const key = contractAddress === undefined ? '' : String(contractAddress);
    let draft = drafts.get(key);
    if (draft === undefined) {
      draft = {
        owner:
          contractAddress === undefined
            ? { kind: 'unattributed' }
            : { kind: 'contract', address: contractAddress, chainState: zswapChainState },
        outputs: new Map(),
        inputs: new Map(),
        transcripts: []
      };
      drafts.set(key, draft);
    } else if (draft.owner.kind === 'contract' && draft.owner.chainState === undefined) {
      // The call that reports a settled spend need not be the one that carried the chain state.
      draft.owner = { ...draft.owner, chainState: zswapChainState };
    }
    draft.transcripts.push(partitionedTranscript);
    for (const output of zswapLocalState.outputs) {
      const resolved = resolveOutput(output, resolver);
      draft.outputs.set(resolved.commitment, resolved);
    }
    // Normalised ONCE, here, rather than at each serialization site: the stored input reaches the
    // dedup key, the transient pairing in `soleCommitmentFor` and `ZswapInput.newContractOwned`
    // alike, and every one of them wants the coin as ledger 10 states it.
    for (const input of zswapLocalState.inputs) {
      const coinInfo = asLedger10Input(input);
      draft.inputs.set(inputKey(coinInfo), coinInfo);
    }
  }
  return Array.from(drafts.values(), ({ owner, outputs, inputs, transcripts }) => ({
    owner,
    outputs: Array.from(outputs.values()),
    inputs: Array.from(inputs.values()),
    transcripts
  }));
};

// Unattributed inputs only (single-state entry points): paired by coin contents alone.
const soleCommitmentFor = (
  coinInfo: ShieldedCoinInfo,
  commitmentsByCoinInfo: ReadonlyMap<string, readonly CoinCommitment[]>
): CoinCommitment | undefined => {
  const candidates = commitmentsByCoinInfo.get(serializeCoinInfo(coinInfo)) ?? [];
  if (candidates.length > 1) {
    throw new ZswapOutputResolutionError(
      `Ambiguous transient: ${candidates.length} outputs carry the coin info of an input whose ` +
        `spending contract is unknown, so the pair cannot be identified. Supply the contract ` +
        `address that spent it.`
    );
  }
  return candidates[0];
};

// Offers from EVERY call, routed per call as midnight-ledger `construct.rs` does (see
// CrossContractOffers "Shielded offers").
export const zswapCallsToSegmentedOffer = (
  contributions: readonly ZswapCallContribution[],
  encryptionPublicKeyOrResolver: EncPublicKey | EncryptionPublicKeyResolver
): { guaranteed: UnprovenOffer | undefined; fallible: UnprovenOffer | undefined } => {
  const resolver: EncryptionPublicKeyResolver =
    typeof encryptionPublicKeyOrResolver === 'function'
      ? encryptionPublicKeyOrResolver
      : () => encryptionPublicKeyOrResolver;

  const activities = groupByOwner(contributions, resolver);

  const buckets: Record<0 | 1, SegmentBucket> = {
    [GUARANTEED_SEGMENT_NUMBER]: emptyBucket(),
    [FALLIBLE_SEGMENT_NUMBER]: emptyBucket()
  };
  const segmentOfOutput = new Map<string, 0 | 1>();
  // Read only by the unattributed branch of pass 2, which has no address to derive a commitment from.
  const commitmentsByCoinInfo = new Map<string, CoinCommitment[]>();

  // Pass 1: every output, keyed by commitment, so a send/receive pair is one output (a duplicate
  // commitment is rejected as "faerie gold").
  for (const { outputs, transcripts } of activities) {
    for (const { commitment, coinInfo, build } of outputs) {
      const segment = segmentForCommitment(commitment, transcripts);
      const already = segmentOfOutput.get(commitment);
      if (already !== undefined) {
        // A send/receive pair must agree on the segment; picking one would build a rejected offer.
        if (already !== segment) {
          throw new ZswapOutputResolutionError(
            `Shielded commitment ${commitment} is claimed in segment ${already} by one call and ` +
              `segment ${segment} by another; the calls' transcripts disagree.`
          );
        }
        continue;
      }
      segmentOfOutput.set(commitment, segment);
      const serialized = serializeCoinInfo(coinInfo);
      const sameCoinInfo = commitmentsByCoinInfo.get(serialized);
      if (sameCoinInfo === undefined) commitmentsByCoinInfo.set(serialized, [commitment]);
      else sameCoinInfo.push(commitment);
      buckets[segment].outputs.set(commitment, {
        unproven: build(segment),
        type: coinInfo.type,
        value: coinInfo.value
      });
    }
  }

  // Pass 2: inputs, once every output is known, so a transient is recognised.
  for (const { owner, inputs, transcripts } of activities) {
    // Rehash once per owner, and only when a settled coin needs it.
    let rehashedChainState: ZswapChainState | undefined;

    for (const coinInfo of inputs) {

      // Attributed: pair by commitment, which binds the owner. Unattributed: pair by coin, and refuse
      // to guess when it names more than one output.
      const ownCommitment =
        owner.kind === 'contract'
          ? ZswapOutput.newContractOwned(coinInfo, GUARANTEED_SEGMENT_NUMBER, owner.address).commitment
          : soleCommitmentFor(coinInfo, commitmentsByCoinInfo);
      const transientSegment = ownCommitment === undefined ? undefined : segmentOfOutput.get(ownCommitment);

      if (ownCommitment !== undefined && transientSegment !== undefined) {
        // Each coin is visited once per owner, so a commitment that routed here still has its
        // output: an absence is a real invariant violation, not a repeat.
        const candidate = buckets[transientSegment].outputs.get(ownCommitment);
        assertDefined(candidate, `bucketed output for transient commitment ${ownCommitment}`);
        // On ledger 9 this had to force `mt_index: 0n`, because a transient's input is proved at
        // index 0 of a one-leaf tree rather than at the reported index (see CrossContractOffers).
        // Ledger 10 takes a plain `ShieldedCoinInfo` and carries no index at all, so there is
        // nothing left to override.
        buckets[transientSegment].transients.set(ownCommitment, {
          unproven: ZswapTransient.newFromContractOwnedOutput(coinInfo, transientSegment, candidate.unproven),
          type: coinInfo.type,
          value: coinInfo.value
        });
        buckets[transientSegment].outputs.delete(ownCommitment);
        continue;
      }

      // Settled coin: proved against the owner's own view of the commitment tree.
      if (owner.kind !== 'contract') {
        throw new ZswapOutputResolutionError(
          `A call that spends a settled shielded coin must name the contract that spent it, since ` +
            `the nullifier binds the spender. Only an input that pairs into a transient can be ` +
            `assembled without one.`
        );
      }
      const { address, chainState } = owner;
      assertDefined(
        chainState,
        `Zswap chain state for contract '${String(address)}', which spends a settled shielded coin`
      );
      rehashedChainState ??= chainState.postBlockUpdate(new Date(), ZSWAP_MERKLE_ROOT_RETENTION_SECONDS);

      // Probe segment 0 — nullifier is segment-independent (pinned by invariant test).
      // Probe doubles as the final input when routing settles on guaranteed.
      // The trailing `mtIndex` argument ledger 10 added is deliberately omitted: the local state
      // no longer records a tree position, so there is no index to supply and the ledger resolves
      // it from `rehashedChainState`.
      const probeInput = ZswapInput.newContractOwned(
        coinInfo,
        GUARANTEED_SEGMENT_NUMBER,
        address,
        rehashedChainState
      );
      const segment = segmentForNullifier(probeInput.nullifier, transcripts);

      buckets[segment].inputs.set(probeInput.nullifier, {
        unproven:
          segment === GUARANTEED_SEGMENT_NUMBER
            ? probeInput
            : ZswapInput.newContractOwned(coinInfo, segment, address, rehashedChainState),
        type: coinInfo.type,
        value: coinInfo.value
      });
    }
  }

  return {
    guaranteed: bucketToOffer(buckets[GUARANTEED_SEGMENT_NUMBER]),
    fallible: bucketToOffer(buckets[FALLIBLE_SEGMENT_NUMBER])
  };
};

// One local state, routed as midnight-ledger `construct.rs` does. Throws when both transcript halves
// are given and an item matches neither (see CrossContractOffers "When there is no transcript").
export const zswapStateToSegmentedOffer = (
  zswapLocalState: ZswapLocalState,
  encryptionPublicKeyOrResolver: EncPublicKey | EncryptionPublicKeyResolver,
  addressAndChainStateTuple?: { contractAddress: ContractAddress; zswapChainState: ZswapChainState },
  partitionedTranscript: PartitionedTranscript = [undefined, undefined]
): { guaranteed: UnprovenOffer | undefined; fallible: UnprovenOffer | undefined } =>
  zswapCallsToSegmentedOffer(
    [
      {
        contractAddress: addressAndChainStateTuple?.contractAddress,
        zswapLocalState,
        zswapChainState: addressAndChainStateTuple?.zswapChainState,
        partitionedTranscript
      }
    ],
    encryptionPublicKeyOrResolver
  );

// Guaranteed-only offer for callers with no transcript (deploy). Contract calls must pass one.
export const zswapStateToOffer = (
  zswapLocalState: ZswapLocalState,
  encryptionPublicKeyOrResolver: EncPublicKey | EncryptionPublicKeyResolver,
  addressAndChainStateTuple?: { contractAddress: ContractAddress; zswapChainState: ZswapChainState }
): UnprovenOffer | undefined =>
  zswapStateToSegmentedOffer(zswapLocalState, encryptionPublicKeyOrResolver, addressAndChainStateTuple).guaranteed;
