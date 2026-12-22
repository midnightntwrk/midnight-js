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
 * The ledger 8 contract type family: the shape of a contract produced by
 * the PREVIOUS Compact toolchain (`compact-runtime@0.16`), which the current
 * entry points accept through an additive overload alongside the current
 * (`compact-runtime@0.22`) `CompiledContract` container.
 *
 * Every declaration here is hand-written (see {@link OverloadTyping}). The single runtime era
 * decision is `resolveArtifactEra` in `./internal/era`; do not add a second one here.
 *
 * @see {@link EraDispatch}
 */

import type {
  EncodedStateValue,
  LedgerEra,
  TranscriptPojo
} from '@midnightntwrk/midnight-js-protocol';

/**
 * The ledger 8 contract-state handle.
 *
 * DERIVED from the engine's own results rather than restated: it is compact-js's
 * ledger-8 type, and naming it structurally keeps this package free of any
 * dependency on the ledger 8 runtime.
 */
type Ledger8StateValue = TranscriptPojo['postContractState'];

import type { CoinPublicKey, EncPublicKey } from '@midnightntwrk/midnight-js-protocol/v9';
import type {
  CommunicationCommitmentData,
  ContractAddress,
  SigningKey,
  ZswapLocalState
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type {
  CallResultPrivateBase,
  CallResultPublicBase,
  ContractCallPrivateBase,
  FinalizedTxRead,
  Ledger8FinalizedTxData,
  LedgerTransaction,
  MidnightConfig,
  MidnightProviders,
  PrivateStateId,
  SerializedContractState,
  SerializedLedgerParameters,
  SubmittedCallTxBase,
  UnprovenTx,
  UnsubmittedTxDataBase,
  VerifierKey} from '@midnightntwrk/midnight-js-types';
import type { Option } from 'effect';

import type { Ledger8TransactionContext } from './transaction';
import type { Ledger8FoundDeployTxPublicData } from './tx-model';


/**
 * The context a ledger 8 circuit receives as its first argument, as a
 * caller READS it.
 *
 * The members must be exactly the ledger 8 runtime's REQUIRED ones: naming an optional member
 * (such as `gasLimit`) without `?` collapses {@link Ledger8CircuitParameters} to `never[]`. The
 * era-internal members are `unknown` live values of the previous runtime. The parameter-position
 * type is {@link Ledger8CircuitContextArgument}.
 *
 * @see {@link OverloadTyping}
 */
export interface Ledger8CircuitContext<PS = unknown> {
  readonly currentQueryContext: unknown;
  readonly currentPrivateState: PS;
  readonly currentZswapLocalState: unknown;
  readonly costModel: unknown;
}

/**
 * The context in the position where a ledger 8 circuit ACCEPTS it.
 *
 * A parameter position is contravariant, so every member is `never`, mapped from
 * {@link Ledger8CircuitContext} so the two cannot drift apart. Uninhabited, so no caller can hold one.
 *
 * @see {@link OverloadTyping}; ADR 0018 for the `Ledger8` names.
 */
export type Ledger8CircuitContextArgument = { readonly [K in keyof Ledger8CircuitContext]: never };

/**
 * What a ledger 8 circuit member returns: a plain object, NOT a `Promise`.
 *
 * The absence of `Promise` here is the load-bearing half of the era
 * discriminator — a current-era circuit's `Promise<CircuitResults<...>>` has
 * none of these four members, so it is not assignable to this type.
 */
export interface Ledger8CircuitResult {
  readonly result: unknown;
  readonly context: unknown;
  readonly proofData: unknown;
  readonly gasCost: unknown;
}

/**
 * A ledger 8 circuit member.
 *
 * Two things here are load-bearing and neither is cosmetic: the leading context is declared
 * EXPLICITLY, and both it and the argument tail are bottom types rather than `unknown`. Do not
 * widen either for readability.
 *
 * @see {@link OverloadTyping} for what each buys and what breaks without it.
 */
export type Ledger8Circuit = (context: Ledger8CircuitContextArgument, ...args: never[]) => Ledger8CircuitResult;

/**
 * A ledger 8 witness implementation, which returns the next private state
 * paired with the value the circuit reads.
 *
 * `PS` is threaded through the FIRST tuple member so a witness declared over the wrong private
 * state is refused. It sits in a result position, where `PS` is covariant, so every concrete
 * contract still satisfies the era top type.
 */
export type Ledger8Witness<PS = unknown> = (...args: never[]) => readonly [PS, unknown];

/**
 * What a ledger 8 artifact's own `initialState` returns: a plain object,
 * NOT a `Promise`.
 *
 * A declaration of the artifact, not a framework result, and not the counterpart of
 * `Ledger9ContractConstructorResult`. The current era's `initialState` answers with a `Promise`,
 * which is what tells the eras apart at the type level.
 */
export interface Ledger8InitialStateResult<PS = unknown> {
  readonly currentContractState: unknown;
  readonly currentPrivateState: PS;
  readonly currentZswapLocalState: unknown;
}

/**
 * A contract instance produced by the ledger 8 (`compact-runtime@0.16`)
 * toolchain, as the real generated artifact declares it: `witnesses`, the three
 * circuit collections, and a synchronous `initialState`.
 *
 * Structurally excludes a current-era contract, whose `initialState` and
 * circuit members return `Promise`s.
 */
export interface Ledger8Contract<PS = unknown> {
  readonly witnesses: Readonly<Record<string, Ledger8Witness<PS>>>;
  readonly circuits: Readonly<Record<string, Ledger8Circuit>>;
  readonly impureCircuits: Readonly<Record<string, Ledger8Circuit>>;
  readonly provableCircuits: Readonly<Record<string, Ledger8Circuit>>;
  initialState(...args: never[]): Ledger8InitialStateResult<PS>;
}

/**
 * The private state type a ledger 8 contract carries.
 */
export type Ledger8PrivateState<C extends Ledger8Contract> =
  C extends Ledger8Contract<infer PS> ? PS : never;

/**
 * The name of a callable circuit on a ledger 8 contract.
 *
 * Keyed off `provableCircuits`, the map compact-js runs and the deploy pre-check demands a
 * verifier key for; `impureCircuits` could ask for a key the caller cannot name.
 */
export type Ledger8CircuitId<C extends Ledger8Contract> = keyof C['provableCircuits'] & string;

/**
 * The arguments a caller supplies for circuit `PCK` on a ledger 8 contract.
 *
 * The leading {@link Ledger8CircuitContext} is stripped, exactly as the current
 * era's `Contract.CircuitParameters` strips its own leading `CircuitContext`:
 * the context is built by the framework from provider data, never passed in by
 * the caller.
 *
 * A circuit whose parameters are not tuple-shaped falls to `never[]`, NOT to `never`: `never`
 * satisfies `extends []`, so it would make {@link Ledger8CallTxOptionsBase} report that such a
 * circuit takes no arguments at all. `never[]` is uninhabited but not empty, so the caller is
 * asked for an `args` it cannot supply and the mismatch surfaces instead of being swallowed.
 *
 * @see {@link OverloadTyping} for why a caller may not be handed the raw
 *      `Parameters<...>`.
 */
export type Ledger8CircuitParameters<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> =
  Parameters<C['provableCircuits'][PCK]> extends [Ledger8CircuitContext, ...infer A] ? A : never[];

/**
 * The providers a ledger 8 call transaction needs.
 *
 * The same provider set the current era uses, keyed by the ledger 8 circuit
 * id.
 *
 * @see {@link OverloadTyping} for why there is no separate ledger 8 provider
 *      surface.
 */
export type Ledger8ContractProviders<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> = MidnightProviders<
  PCK,
  PrivateStateId,
  Ledger8PrivateState<C>
>;

/**
 * The target of a ledger 8 circuit invocation, without its arguments.
 */
export interface Ledger8CallTxTarget<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> {
  /**
   * The ledger 8 contract instance, passed raw — there is no
   * `CompiledContract` container for this era.
   */
  readonly compiledContract: C;
  /**
   * The address of the contract being called.
   */
  readonly contractAddress: ContractAddress;
  /**
   * The identifier of the circuit to call.
   */
  readonly circuitId: PCK;
  /**
   * An optional mapping of {@link CoinPublicKey} to {@link EncPublicKey} used to
   * encrypt shielded coins the circuit pays to a recipient other than the
   * calling wallet. A user-owned recipient that is neither the calling wallet,
   * the burn address, nor a key in this map is refused with
   * `Ledger8CallUnsupportedError` (reason `'unmappable-recipient'`) before anything is proven.
   */
  readonly additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>;
}

/**
 * Base configuration for a ledger 8 call transaction.
 *
 * A circuit with no arguments has no `args` member, as in the current era.
 */
export type Ledger8CallTxOptionsBase<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> =
  Ledger8CircuitParameters<C, PCK> extends []
    ? Ledger8CallTxTarget<C, PCK>
    : Ledger8CallTxTarget<C, PCK> & {
        /**
         * Arguments to pass to the circuit being called.
         */
        readonly args: Ledger8CircuitParameters<C, PCK>;
      };

/**
 * A ledger 8 call transaction configuration that also names where to store
 * the private state the call produces.
 */
export type Ledger8CallTxOptionsWithPrivateStateId<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> =
  Ledger8CallTxOptionsBase<C, PCK> & {
    /**
     * The identifier for the private state of the contract.
     */
    readonly privateStateId: PrivateStateId;
  };

/**
 * Ledger 8 call transaction configuration.
 */
export type Ledger8CallTxOptions<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> =
  | Ledger8CallTxOptionsBase<C, PCK>
  | Ledger8CallTxOptionsWithPrivateStateId<C, PCK>;

/**
 * Configuration for building a ledger 8 call on states the caller read itself, with
 * `createLedger8UnprovenCallTxFromInitialStates`. The head era is stated, and each state carries the
 * era that wrote it, because after the fork a ledger 8 contract's state may already be a ledger 9
 * one.
 */
export type Ledger8CallOptionsWithInitialStates<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> =
  Ledger8CallTxOptionsBase<C, PCK> & {
    /** The era of the network head the transaction is built for. */
    readonly head: LedgerEra;
    /**
     * The contract state to run the circuit against, as read: pass `read.contractState`. Its era is
     * `'v8'` before the fork and `'v9'` after it. An indexer older than 4.4.0-rc.6 may still serve the
     * pre-fork `'v8'` bytes after the fork.
     */
    readonly initialContractState: SerializedContractState;
    /** The ledger parameters of the block the state was read at, as read: pass `read.ledgerParameters`. */
    readonly ledgerParameters: SerializedLedgerParameters;
    /** The Zswap public key of the current user. */
    readonly coinPublicKey: CoinPublicKey;
    /** Network and transaction settings, normally `providers.config`. */
    readonly config: MidnightConfig;
    /**
     * The private state the circuit runs against.
     *
     * @remarks **Privacy-sensitive.**
     */
    readonly initialPrivateState?: Ledger8PrivateState<C>;
  };

/**
 * What a ledger 8 circuit's own return value narrows to.
 *
 * Derived through `infer` with a fallback rather than read off
 * {@link Ledger8CircuitResult}, whose `result` is `unknown` because that type is
 * the ERA DISCRIMINATOR and has to stay wide enough to match any ledger 8
 * codegen. A concrete contract type narrows it here; anything that does not
 * falls to `unknown` rather than to `never`, so a caller is handed a value it
 * has to check instead of one it cannot use.
 */
export type Ledger8CircuitReturnType<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> =
  ReturnType<C['provableCircuits'][PCK]> extends { readonly result: infer R } ? R : unknown;

/**
 * The public, non-sensitive half of a ledger 8 circuit execution.
 *
 * Carries {@link CallResultPublicBase} plus the post-call state. Against
 * `Ledger9CallResultPublic` exactly ONE member is missing: `logEvents`,
 * because the ledger 8 toolchain has no log-event concept at any layer, so
 * there is no value to carry rather than a value being dropped. That absence is
 * named in the era key-set parity gate's allow-list, which is what keeps a
 * second absence from joining it unnoticed.
 */
export interface Ledger8CallResultPublic extends CallResultPublicBase {
  /**
   * The state the execution ENDED on, as a LIVE `onchain-runtime-v3` handle
   * rather than as bytes.
   *
   * Valid only while the ledger 8 runtime instance that produced it is loaded.
   * It does not survive `structuredClone`, a `postMessage` to a worker, or
   * serialization — anything that walks it sees `__wbg_ptr`, an integer that
   * means nothing outside its module. Serialize it yourself if you need to
   * keep it; see ADR 0010.
   */
  readonly nextContractState: Ledger8StateValue;
  /**
   * The same state as an {@link EncodedStateValue}: the form that survives this
   * process, a `structuredClone`, a worker transfer and storage.
   *
   * `EncodedStateValue` is pinned identical across `onchain-runtime-v3`,
   * `ledger-v8` and `ledger-v9`, so this is the member era-agnostic code reads
   * and the one to persist. The handle above is for use in the process that
   * produced it.
   */
  readonly nextContractStateEncoded: EncodedStateValue;
}

/**
 * The private, ZK-confidential half of a ledger 8 circuit execution.
 *
 * Carries {@link CallResultPrivateBase} and {@link UnsubmittedTxDataBase} — so
 * the execution members and the caller's new coins come from the same
 * declarations the current era uses — and adds `unprovenTx`, the transaction
 * this call composed.
 *
 * @remarks **Privacy-sensitive.** Carries the ZK input and output, the private
 * transcript outputs, the next private state, the post-call Zswap local state
 * and shielded coin material. Treat as confidential when logging, serializing
 * or transmitting.
 */
export interface Ledger8CallResultPrivate<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>
  extends CallResultPrivateBase<Ledger8CircuitReturnType<C, PCK>, Ledger8PrivateState<C>>,
    UnsubmittedTxDataBase {
  /**
   * The UNPROVEN transaction this call composed, in the era of the network
   * head it was composed for: a v8 handle before the fork, a v9 handle after
   * it. Read `unprovenTx.era` before unwrapping it.
   */
  readonly unprovenTx: UnprovenTx;
}

/**
 * The public data of a finalized ledger 8 call: the execution's public half
 * combined with the finalized record.
 *
 * The record stays {@link FinalizedTxRead} rather than being narrowed
 * to `Ledger9FinalizedTxData`. A ledger 8 call is recorded by
 * whichever era the network is on, so `era` is a union here where the
 * current era pins `'v9'` -- narrowing it would refuse the very records this
 * pipeline exists to produce.
 */
export type Ledger8FinalizedCallTxPublicData = Ledger8CallResultPublic & FinalizedTxRead;

/**
 * What a ledger 8 call transaction resolves with once finalized.
 *
 * The SAME two-level structure the current era answers with -- `public` for the
 * non-sensitive half, `private` for the confidential one -- so a caller reads
 * `private.result`, `public.txId` and `public.status` identically in both eras.
 * Both halves are built from the shared bases in `midnight-js-types`, so the
 * members that differ are only the ones each era adds: see
 * {@link Ledger8CallResultPublic} and {@link Ledger8CallResultPrivate} for what
 * they are, what stands in for them, and why.
 */
export interface Ledger8FinalizedCallTxData<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> {
  /**
   * The pipeline that produced this result: always ledger 8 here, even when a keep-state
   * transaction tagged `'v9'` recorded it (see ADR 0011).
   */
  readonly era: 'v8';
  readonly circuitId: PCK;
  readonly public: Ledger8FinalizedCallTxPublicData;
  readonly private: Ledger8CallResultPrivate<C, PCK>;
  /** See {@link Ledger8UnsubmittedCallTxData.calls}. */
  readonly calls: readonly Ledger8ContractCall[];
}

/**
 * The public half of ONE ledger 8 contract call.
 *
 * Both state members are LIVE `onchain-runtime-v3` handles, valid only while
 * the ledger 8 runtime instance that produced them is loaded. Neither survives
 * `structuredClone`, a worker transfer or serialization; both are published
 * under ADR 0010 for callers that want the object rather than another decode of
 * the same bytes, and both carry an {@link EncodedStateValue} twin for
 * everything else.
 *
 * @typeParam TState - The ledger 8 state type; the framework's own
 * ledger 8 runtime fills it with compact-js's ledger-8 state handle.
 */
export interface Ledger8ContractCallPublic<TState = Ledger8StateValue> extends CallResultPublicBase {
  /**
   * The state this call ENDED on.
   *
   * The current era's member of this name is filled from `compact-js`'s FINAL
   * query context, so the two eras answer the same question here. For the state
   * the call started from, read {@link Ledger8ContractCallPublic.preContractState}
   * — a different fact, under a different name.
   */
  readonly contractState: TState;
  /**
   * The same post-call state as an {@link EncodedStateValue} — see
   * {@link Ledger8CallResultPublic.nextContractStateEncoded} for which of the
   * two to reach for.
   */
  readonly contractStateEncoded: EncodedStateValue;
  /**
   * The state this call BOUND to: the ledger 8 handle the pipeline
   * executed against, forwarded rather than re-derived.
   *
   * Ledger 8 only. The current era publishes no pre-call state on a call
   * entry, so era-agnostic code must not reach for this member.
   *
   * Indistinguishable from {@link Ledger8ContractCallPublic.postContractState}
   * BY TYPE: compact-js resolves the pre- and post-execution state to the same
   * declaration, so swapping the two is not a compile error. Partitioning
   * against the wrong one rejects a state the transcript's reads do not fit, or
   * silently mis-charges one that merely differs in value.
   */
  readonly preContractState: TState;
  /**
   * The same pre-call state as an {@link EncodedStateValue} — this one IS the
   * snapshot's own primary state, the value the handle was decoded from, so it
   * is forwarded rather than re-encoded.
   */
  readonly preContractStateEncoded: EncodedStateValue;
}

/**
 * Proof data for ONE ledger 8 contract call.
 *
 * The ledger 8 counterpart of `compact-js`'s `ContractCall`: it carries
 * every member that one does, under the same name and meaning, and adds three.
 * `public.contractState` differs only in TYPE — each era's state handle comes
 * from its own runtime. The additions are `public.contractStateEncoded` and the
 * pre-call pair, which the current era has no counterpart for.
 *
 * @typeParam TState - See {@link Ledger8ContractCallPublic}.
 */
export interface Ledger8ContractCall<TState = Ledger8StateValue> {
  readonly contractAddress: ContractAddress;
  readonly circuitId: string;
  readonly public: Ledger8ContractCallPublic<TState>;
  readonly private: ContractCallPrivateBase;
  /**
   * ALWAYS `Option.none()` on this era: the commitment binds a cross-contract
   * sub-call to its caller, and a pre-fork contract cannot make one. The member
   * is carried rather than omitted so a caller reading a call entry does not
   * have to branch on which era produced it.
   */
  readonly communicationCommitment: Option.Option<CommunicationCommitmentData>;
}

/**
 * The execution data of a ledger 8 call, before the chain has recorded it.
 *
 * The same two halves {@link Ledger8FinalizedCallTxData} carries, minus the
 * finalized record — which is the one thing a submission that does not wait
 * for finalization cannot answer with.
 */
export interface Ledger8UnsubmittedCallTxData<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>> {
  /**
   * The pipeline that produced this result: always ledger 8 here, even when a keep-state
   * transaction tagged `'v9'` recorded it (see ADR 0011).
   */
  readonly era: 'v8';
  readonly public: Ledger8CallResultPublic;
  readonly private: Ledger8CallResultPrivate<C, PCK>;
  /**
   * Proof data for every contract call this circuit made, as the current era's
   * `Ledger9CallResult.calls` carries. Always exactly ONE entry, the root call: a
   * pre-fork contract cannot make a cross-contract call.
   */
  readonly calls: readonly Ledger8ContractCall[];
}

/**
 * What a ledger 8 call transaction resolves with when submitted without
 * waiting for finalization.
 *
 * Carries the execution data on `callTxData`, as the current era's
 * {@link Ledger9SubmittedCallTx} does, and names the same members it does. The next
 * private state is reachable at `callTxData.private.nextPrivateState`, the one
 * path both eras publish it on.
 */
export interface Ledger8SubmittedCallTx<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>
  extends SubmittedCallTxBase<Ledger8UnsubmittedCallTxData<C, PCK>> {
  /**
   * The pipeline that produced this result: always ledger 8 here, even when a keep-state
   * transaction tagged `'v9'` recorded it (see ADR 0011).
   */
  readonly era: 'v8';
  readonly circuitId: PCK;
}

/**
 * The arguments a ledger 8 CONSTRUCTOR takes, with the framework-built
 * context stripped — the constructor counterpart of
 * {@link Ledger8CircuitParameters}, and it follows the same rule: a constructor
 * whose parameters are not tuple-shaped falls to `never[]`, not to `never`, so
 * the caller is asked for an `args` it cannot supply rather than told there is
 * nothing to supply.
 */
export type Ledger8ConstructorParameters<C extends Ledger8Contract> =
  Parameters<C['initialState']> extends [unknown, ...infer A] ? A : never[];

/**
 * What both ledger 8 deploy options variants carry, and nothing either variant decides.
 *
 * NOT published, and neither variant extends the other. A variant declaring
 * `privateStateId: PrivateStateId` over a base declaring `privateStateId?:
 * never` is an illegal extension, and under the `args` intersection below it
 * collapses the member to `never` — so the pairing rule can only be stated by
 * making the two variants siblings over this.
 */
interface Ledger8DeployContractOptionsShared<C extends Ledger8Contract> {
  readonly compiledContract: C;
  /**
   * The signing key to register as the deployed contract's maintenance
   * authority. If undefined, a fresh one is sampled.
   *
   * The same `{ tag, value }` shape the current era takes. Ledger 8
   * signs with `schnorr` only, so any other key -- or a value that is not
   * exactly 64 hexadecimal characters -- is refused with
   * `Ledger8SigningKeyError` (reason `'unusable'`) before anything is composed.
   */
  readonly signingKey?: SigningKey;
}

/**
 * The deploy options variant for a ledger 8 contract whose private state is stored
 * NOWHERE: the constructor runs against `undefined` and nothing is written.
 *
 * The other variant is {@link Ledger8DeployContractOptionsWithPrivateState}.
 */
export interface Ledger8DeployContractOptionsBase<C extends Ledger8Contract>
  extends Ledger8DeployContractOptionsShared<C> {
  /** Always `undefined` on this variant (see {@link OverloadTyping}). */
  readonly privateStateId?: never;
  /** Always `undefined` on this variant (see {@link OverloadTyping}). */
  readonly initialPrivateState?: never;
}

/**
 * Deploy configuration for a ledger 8 contract that carries private state,
 * naming where the state the constructor produces is stored.
 *
 * Both members together or neither; see {@link PrivateStatePairing}.
 */
export interface Ledger8DeployContractOptionsWithPrivateState<C extends Ledger8Contract>
  extends Ledger8DeployContractOptionsShared<C> {
  /** An identifier for the private state of the contract being deployed. */
  readonly privateStateId: PrivateStateId;
  /**
   * The private state the constructor runs against.
   *
   * @remarks **Privacy-sensitive.**
   */
  readonly initialPrivateState: Ledger8PrivateState<C>;
}

/**
 * Configuration for deploying a ledger 8 contract.
 *
 * A constructor with no arguments has no `args` member; one with parameters demands `args` on
 * both variants (see {@link OverloadTyping}).
 *
 * `additionalCoinEncPublicKeyMappings`, which the current era's deploy options
 * also carry, stays absent by decision; see {@link KeepStatePipeline}.
 */
export type Ledger8DeployContractOptions<C extends Ledger8Contract> =
  Ledger8ConstructorParameters<C> extends []
    ? Ledger8DeployContractOptionsBase<C> | Ledger8DeployContractOptionsWithPrivateState<C>
    : (Ledger8DeployContractOptionsBase<C> | Ledger8DeployContractOptionsWithPrivateState<C>) & {
        /** Arguments to pass to the contract's constructor. */
        readonly args: Ledger8ConstructorParameters<C>;
      };

/**
 * Configuration for building a ledger 8 deploy without submitting it, with
 * `createLedger8UnprovenDeployTx` or `createLedger8UnprovenDeployTxFromVerifierKeys`. A builder
 * stores nothing, so the constructor's private state needs no id to be stored under.
 */
export interface Ledger8UnprovenDeployTxOptionsBase<C extends Ledger8Contract>
  extends Ledger8DeployContractOptionsShared<C> {
  /**
   * The private state the constructor runs against.
   *
   * @remarks **Privacy-sensitive.**
   */
  readonly initialPrivateState?: Ledger8PrivateState<C>;
}

/** {@link Ledger8UnprovenDeployTxOptionsBase}, with the constructor's arguments when it takes any. */
export type Ledger8UnprovenDeployTxOptions<C extends Ledger8Contract> =
  Ledger8ConstructorParameters<C> extends []
    ? Ledger8UnprovenDeployTxOptionsBase<C>
    : Ledger8UnprovenDeployTxOptionsBase<C> & {
        /** Arguments to pass to the contract's constructor. */
        readonly args: Ledger8ConstructorParameters<C>;
      };

/**
 * Configuration for attaching to an already-deployed ledger 8 contract.
 */
export interface Ledger8FindDeployedContractOptions<C extends Ledger8Contract> {
  readonly compiledContract: C;
  readonly contractAddress: ContractAddress;
  /**
   * Where the calls made through {@link Ledger8FoundContract.callTx} read and
   * store this contract's private state.
   *
   * Optional because a ledger 8 contract may genuinely carry none: OMITTING
   * the property means nothing is read and nothing is written. Naming one the
   * provider holds nothing under is a caller error and is refused, rather than
   * executing against a default state — and so is writing the property with an
   * undefined value, which is a caller that believes it named an id.
   */
  readonly privateStateId?: PrivateStateId;
  /**
   * The private state to store at {@link Ledger8FindDeployedContractOptions.privateStateId},
   * overwriting whatever is held there.
   *
   * Honoured by the same six-case rule the current era's `findDeployedContract`
   * applies, and it is the same rule rather than a second copy of it. Supplying
   * this without an id is a caller error: there is nowhere to put the state, and
   * `IncompleteFindContractPrivateStateConfig` says so rather than the state
   * being dropped.
   *
   * @remarks **Privacy-sensitive.**
   */
  readonly initialPrivateState?: Ledger8PrivateState<C>;
  /**
   * The key to record as this contract's maintenance authority key, for a
   * caller that holds one and deployed the contract somewhere else.
   *
   * VALIDATED BEFORE IT IS STORED. A ledger 8 key is a `schnorr` key whose
   * value is exactly 64 hexadecimal characters, which is what that era's
   * `sampleSigningKey` produces; this type also admits `ecdsa` and values of any
   * length, and those are refused with `Ledger8SigningKeyError` (reason `'unusable'`).
   * Nothing is written when it is refused.
   *
   * Stored against {@link Ledger8FindDeployedContractOptions.contractAddress}
   * in the private-state provider, which is the same storage a deploy writes its
   * key to, and is what `deployTxData.private.signingKey` on the found handle
   * then reports. When a different entry is already held for that address, of
   * either signature kind and usable or not, the attach is refused with
   * `StoredSigningKeyConflictError` and the entry is kept, unless
   * {@link Ledger8FindDeployedContractOptions.replaceStoredSigningKey} is `true`.
   *
   * OMITTING it reports the key already stored, and stores nothing. It does NOT
   * sample a fresh key when none is stored, where the current era's
   * `findDeployedContract` does.
   *
   * @remarks **Privacy-sensitive.** Signing-key material.
   * @see {@link KeepStatePipeline} for why this path samples nothing, and how a
   * supplied key replaces an entry this path cannot use.
   */
  readonly signingKey?: SigningKey;
  /**
   * Set to `true` to let {@link Ledger8FindDeployedContractOptions.signingKey}
   * replace a different entry already held for the address. The replaced key
   * cannot be recovered.
   */
  readonly replaceStoredSigningKey?: boolean;
}

/**
 * Lifts every circuit a ledger 8 contract declares to a function that
 * builds and submits a call transaction against one address.
 *
 * Two signatures per circuit, as `Ledger9CircuitCallTxInterface` has: called with a
 * {@link Ledger8TransactionContext} first, the call joins that scope instead of being submitted on
 * its own. A scope made after the hard fork is a ledger 9 one, which a ledger 8 call cannot join
 * (`EraMismatchError`, reason `'ledger8-call-in-scope'`).
 */
export type Ledger8CircuitCallTxInterface<C extends Ledger8Contract> = {
  [PCK in Ledger8CircuitId<C>]: {
    (...args: Ledger8CircuitParameters<C, PCK>): Promise<Ledger8FinalizedCallTxData<C, PCK>>;
    (
      txCtx: Ledger8TransactionContext<C, PCK>,
      ...args: Ledger8CircuitParameters<C, PCK>
    ): Promise<Ledger8UnsubmittedCallTxData<C, PCK>>;
  };
};

/**
 * The deploy data of a ledger 8 contract found on chain: the same
 * `{ era, public, private }` structure `Ledger9FoundDeployTxData`
 * has, so a caller reads `deployTxData.public.txId` and
 * `deployTxData.private.signingKey` identically in both eras.
 *
 * @remarks **Privacy-sensitive.** `private` carries signing-key material and
 * private state. Read only `public` when logging or transmitting.
 */
export interface Ledger8FoundDeployTxData<C extends Ledger8Contract> {
  /**
   * The pipeline this handle runs on: always ledger 8 here. The era
   * that recorded the deploy transaction is `public.era`.
   */
  readonly era: 'v8';
  /**
   * The record of the transaction that DEPLOYED the contract, and the address
   * it created. Version-tagged because a ledger 8 contract was deployed in
   * whichever era was current at the time — narrow it with
   * `switch (deployTxData.public.era)`.
   */
  readonly public: FinalizedTxRead & {
    readonly contractAddress: ContractAddress;
    /**
     * The deploy-time state of the contract, as `queryDeployContractState` serves it. Its `era`
     * names the ledger that wrote these bytes. Decode it with your own runtime of that era.
     */
    readonly initialContractState: SerializedContractState;
  };
  /**
   * What this device holds for the contract.
   *
   * @remarks **Privacy-sensitive.** Signing-key material and private state.
   */
  readonly private: {
    /**
     * The key this framework holds for the contract's maintenance authority, or
     * `undefined` when it holds none it can use.
     *
     * `undefined` covers three cases: nothing is stored for this address; an entry this framework
     * did not write (the other signature kind, or not a ledger 8 key's shape); or an entry that could
     * not be read. The attach does not fail; only the DEBUG dispatch breadcrumb tells the cases apart.
     * Remedy: pass the ledger 8 key on {@link Ledger8FindDeployedContractOptions.signingKey}, with
     * {@link Ledger8FindDeployedContractOptions.replaceStoredSigningKey} when an entry is stored, or
     * first remove the entry with `privateStateProvider.removeSigningKey(address)`.
     *
     * @remarks **Privacy-sensitive.** Signing-key material.
     * @see {@link KeepStatePipeline}
     */
    readonly signingKey: SigningKey | undefined;
    /**
     * The private state the attach seeded, or the one already stored under the
     * id it named; `undefined` when it named none.
     *
     * @remarks **Privacy-sensitive.**
     */
    readonly initialPrivateState: Ledger8PrivateState<C> | undefined;
  };
}

/**
 * What a ledger 8 deploy builder answers with: everything the constructor produced and the
 * unproven transaction, before the chain has recorded anything. Nothing is stored yet; storing the
 * signing key and the private state once the deploy is final is the caller's job.
 */
export interface Ledger8UnsubmittedDeployTxData<C extends Ledger8Contract> {
  /** The pipeline that produced this result. A ledger 8 deploy runs only before the fork. */
  readonly era: 'v8';
  readonly public: {
    /** The address the composition minted, which no other deployment shares. */
    readonly contractAddress: ContractAddress;
    /** See {@link Ledger8FinalizedDeployTxData}. */
    readonly initialContractState: SerializedContractState<'v8'>;
  };
  readonly private: {
    /**
     * The key the maintenance authority is built from: the caller's, or a SAMPLED one. A sampled
     * key exists nowhere else, so a caller that submits this deploy has to store it.
     *
     * @remarks **Privacy-sensitive.** Signing-key material.
     */
    readonly signingKey: SigningKey;
    /**
     * The private state the constructor produced.
     *
     * @remarks **Privacy-sensitive.**
     */
    readonly initialPrivateState: Ledger8PrivateState<C>;
    /**
     * The Zswap local state the constructor ended on.
     *
     * @remarks **Privacy-sensitive.** Shielded coin material.
     */
    readonly initialZswapState: ZswapLocalState;
    /** The unproven deploy transaction, a ledger 8 one. */
    readonly unprovenTx: LedgerTransaction<'Unproven', 'v8'>;
  };
}

/**
 * The deploy data of a ledger 8 contract deployed by the caller: the
 * {@link Ledger8FoundDeployTxData} structure, carrying what the constructor
 * produced as well.
 *
 * @remarks **Privacy-sensitive.** `private` carries signing-key material,
 * private state and shielded coin material.
 */
export interface Ledger8FinalizedDeployTxData<C extends Ledger8Contract> extends Ledger8FoundDeployTxData<C> {
  /**
   * The record of the deploy transaction, always a ledger 8 one: a ledger 8
   * deploy runs only before the fork.
   */
  readonly public: Omit<Ledger8FoundDeployTxPublicData, 'initialContractState'> & {
    /**
     * The state the contract was deployed with: the bytes the contract address
     * was derived from. A deploy mints a fresh nonce, so these bytes and that
     * address belong to each other and to no other deployment. Decode it with
     * your own ledger 8 runtime.
     */
    readonly initialContractState: SerializedContractState<'v8'>;
  };
  readonly private: {
    /**
     * The key the deployed contract's maintenance authority was built from: ONE
     * verifying key at threshold 1, so this single key is the whole authority.
     *
     * SAMPLED when the caller named none on the deploy options, and stored
     * against the contract address in the private-state provider once the chain
     * has recorded the deployment — the same storage and the same moment the
     * current era's deploy writes its own key to. Attaching to the same address
     * through the same provider reports it again.
     *
     * The provider is the ONLY copy besides this handle. It is not on chain and
     * not derivable from anything that is, so a store that is lost, cleared or
     * never persisted takes the authority with it: no verifier key can then be
     * inserted, removed or replaced on that contract by anyone.
     *
     * @remarks **Privacy-sensitive.** Signing-key material.
     */
    readonly signingKey: SigningKey;
    /**
     * The private state the constructor produced.
     *
     * @remarks **Privacy-sensitive.**
     */
    readonly initialPrivateState: Ledger8PrivateState<C>;
    /**
     * The Zswap local state the constructor ended on, carrying any coin it
     * minted. Empty for a constructor that minted none.
     *
     * @remarks **Privacy-sensitive.** Shielded coin material.
     */
    readonly initialZswapState: ZswapLocalState;
  };
}

/**
 * What a ledger 8 maintenance update resolves with once the chain has recorded it: the
 * ledger 8 counterpart of `Ledger9FinalizedMaintenanceTxData`.
 *
 * `public` is always the ledger 8 record. A ledger 8 artifact maintains a contract only before
 * the fork, so no other era can record the update.
 */
export interface Ledger8FinalizedMaintenanceTxData {
  /** The pipeline that produced this result: always ledger 8 here. */
  readonly era: 'v8';
  /** The finalized record of the maintenance transaction. */
  readonly public: Ledger8FinalizedTxData;
}

/**
 * Maintenance updates for one circuit of a ledger 8 contract, bound to one address: the
 * ledger 8 counterpart of `Ledger9CircuitMaintenanceTxInterface`.
 */
export interface Ledger8CircuitMaintenanceTxInterface {
  /** Removes the verifier key the contract holds for this circuit. */
  removeVerifierKey(): Promise<Ledger8FinalizedMaintenanceTxData>;
  /**
   * Inserts a verifier key for this circuit into a slot that holds none.
   *
   * @param newVk The verifier key to insert.
   */
  insertVerifierKey(newVk: VerifierKey): Promise<Ledger8FinalizedMaintenanceTxData>;
}

/** One {@link Ledger8CircuitMaintenanceTxInterface} per circuit the ledger 8 contract declares. */
export type Ledger8CircuitMaintenanceTxInterfaces<C extends Ledger8Contract> = Record<
  Ledger8CircuitId<C>,
  Ledger8CircuitMaintenanceTxInterface
>;

/**
 * Maintenance updates for a whole ledger 8 contract, bound to one address: ledger 8's
 * counterpart of `Ledger9ContractMaintenanceTxInterface`.
 */
export interface Ledger8ContractMaintenanceTxInterface {
  /**
   * Replaces the contract's maintenance authority with one built from `newAuthority`, and stores
   * that key for the address once the chain has recorded the replacement.
   *
   * @param newAuthority The new authority's key: a `schnorr` key, as every ledger 8 key is.
   */
  replaceAuthority(newAuthority: SigningKey): Promise<Ledger8FinalizedMaintenanceTxData>;
}

/**
 * A ledger 8 contract found on the blockchain.
 *
 * Carries a {@link Ledger8CircuitCallTxInterface} for the same reason
 * `Ledger9FoundContract` carries one: a caller that has just supplied
 * the contract and its address should not have to supply them again to call it.
 *
 * It carries the maintenance interfaces `Ledger9FoundContract` carries,
 * for the same reason. They work only before the fork; after it, the same contract
 * is maintained through a handle built from the recompiled artifact.
 */
export interface Ledger8FoundContract<C extends Ledger8Contract> {
  /**
   * The pipeline that produced this result: always ledger 8 here, even when a keep-state
   * transaction tagged `'v9'` recorded it (see ADR 0011).
   */
  readonly era: 'v8';
  /** The artifact this handle was built from: the caller's own contract instance, unchanged. */
  readonly compiledContract: C;
  /** The address on chain every call made through {@link Ledger8FoundContract.callTx} targets. */
  readonly contractAddress: ContractAddress;
  /**
   * The deploy record under `public` and what this device holds for the
   * contract under `private`, at the same paths as on the current era's
   * `Ledger9FoundContract.deployTxData`.
   */
  readonly deployTxData: Ledger8FoundDeployTxData<C>;
  /**
   * One function per circuit the artifact declares, each bound to
   * {@link Ledger8FoundContract.contractAddress} and to the private state id
   * the attach or the deploy named — so a call needs only the circuit's own
   * arguments.
   */
  readonly callTx: Ledger8CircuitCallTxInterface<C>;
  /** One maintenance interface per circuit the artifact declares, bound to this address. */
  readonly circuitMaintenanceTx: Ledger8CircuitMaintenanceTxInterfaces<C>;
  /** The contract-wide maintenance interface, bound to this address. */
  readonly contractMaintenanceTx: Ledger8ContractMaintenanceTxInterface;
}

/**
 * A ledger 8 contract deployed by the caller.
 *
 * It differs from {@link Ledger8FoundContract} only in its
 * {@link Ledger8DeployedContract.deployTxData}, which carries what the
 * constructor produced and a signing key that is always present.
 *
 * Exported flat so a caller that receives one by inference can also NAME it, and
 * a dApp's declaration emit can write it. This is what `deployContract`'s
 * ledger 8 overload answers with.
 */
export interface Ledger8DeployedContract<C extends Ledger8Contract> extends Ledger8FoundContract<C> {
  /** See {@link Ledger8FinalizedDeployTxData}. */
  readonly deployTxData: Ledger8FinalizedDeployTxData<C>;
}

/**
 * The widest instantiation of each ledger 8 type, which the era-dispatching implementation
 * signatures widen to.
 *
 * An implementation signature has to be compatible with every overload declared over it, so each
 * entry point's implementation carries the ledger 8 overload's parameter and result types alongside
 * the current era's. It is never the signature a caller sees — the overloads above it are.
 */
export type AnyLedger8CallTxOptions = Ledger8CallTxOptions<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8CallOptionsWithInitialStates = Ledger8CallOptionsWithInitialStates<
  Ledger8Contract,
  Ledger8CircuitId<Ledger8Contract>
>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8FinalizedCallTxData = Ledger8FinalizedCallTxData<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8SubmittedCallTx = Ledger8SubmittedCallTx<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>;

/** {@link Ledger8UnsubmittedCallTxData} at the era top type. */
export type AnyLedger8UnsubmittedCallTxData = Ledger8UnsubmittedCallTxData<
  Ledger8Contract,
  Ledger8CircuitId<Ledger8Contract>
>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8DeployContractOptions = Ledger8DeployContractOptions<Ledger8Contract>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8UnprovenDeployTxOptions = Ledger8UnprovenDeployTxOptions<Ledger8Contract>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8UnsubmittedDeployTxData = Ledger8UnsubmittedDeployTxData<Ledger8Contract>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8FinalizedDeployTxData = Ledger8FinalizedDeployTxData<Ledger8Contract>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8DeployedContract = Ledger8DeployedContract<Ledger8Contract>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8FindDeployedContractOptions = Ledger8FindDeployedContractOptions<Ledger8Contract>;
/** @see {@link AnyLedger8CallTxOptions} */
export type AnyLedger8FoundContract = Ledger8FoundContract<Ledger8Contract>;

/**
 * The message for a contract belonging to neither era, written only here. It names ledgers, not
 * toolchain versions, so a runtime bump cannot make it stale.
 *
 * DO NOT DELETE AS UNUSED or inline it: `EraMismatchError` consumes it, and
 * `src/test/typecheck/overloads.test-d.ts` pins the wording. Keep it ONE string literal: a `+`
 * concatenation widens to `string` and costs {@link NeitherContractShape} its literal member.
 *
 * @see {@link OverloadTyping}
 */
export const NEITHER_ERA_CONTRACT_MESSAGE =
  'Object is neither a ledger 8 nor a ledger 9 generated contract.';

/**
 * The named shape a neither-era contract is reported against. No overload takes it (there is no
 * catch-all overload); the `__error` member only carries {@link NEITHER_ERA_CONTRACT_MESSAGE}.
 *
 * @see {@link OverloadTyping}
 */
export type NeitherContractShape = { readonly __error: typeof NEITHER_ERA_CONTRACT_MESSAGE }

/**
 * An options object whose contract belongs to neither era, kept as the named counterpart to
 * {@link NeitherContractShape}.
 *
 * No overload takes this type. `src/test/typecheck/overloads.test-d.ts` pins that a
 * neither-era object really is refused by it — the assignability fact the overloads rely on,
 * whether or not any overload spells it out.
 *
 * @see {@link OverloadTyping} for why no overload spells it out.
 */
export interface NeitherEraContractOptions {
  readonly compiledContract: NeitherContractShape;
}
