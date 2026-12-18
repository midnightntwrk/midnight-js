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

import { type EncodedStateValue, type EncPublicKey } from '@midnightntwrk/midnight-js-protocol/v9';
import type { CompiledContract, ContractExecutable  } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import {
  type CoinPublicKey,
  type ContractAddress,
  type LogEvent,
  type StateValue
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { type EncodedStateValue as EncodedStateValue10 } from '@midnightntwrk/midnight-js-protocol/v10';
import type { ContractExecutable as ContractExecutable10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-js';
import type { ZswapLocalState as ZswapLocalState10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import {
  type LogEvent as LogEvent10,
  type StateValue as StateValue10
} from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import type {
  CallResultPrivateBase,
  CallResultPublicBase,
  MidnightConfig,
  SerializedContractState,
  SerializedLedgerParameters,
  SerializedZswapChainState
} from '@midnightntwrk/midnight-js-types';

/**
 * Describes the target of a circuit invocation.
 */
export interface Ledger9CallOptionsBase<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> {
  /**
   * An optional mapping of {@link CoinPublicKey} to {@link EncPublicKey} that can be used to resolve encryption
   * keys for coins created during circuit execution.
   */
  readonly additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>;

  /**
   * The contract defining the circuit to call.
   */
  readonly compiledContract: CompiledContract.CompiledContract<C, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

  /**
   * The identifier of the circuit to call.
   */
  readonly circuitId: PCK;
  /**
   * The address of the contract being executed.
   */
  readonly contractAddress: ContractAddress;
}

/**
 * Conditional type that optionally adds the inferred circuit argument types to
 * the options for a circuit call.
 */
export type Ledger9CallOptionsWithArguments<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  Contract.CircuitParameters<C, PCK> extends []
    ? Ledger9CallOptionsBase<C, PCK>
    : Ledger9CallOptionsBase<C, PCK> & {
    /**
     * Arguments to pass to the circuit being called.
     */
    readonly args: Contract.CircuitParameters<C, PCK>;
  };

/**
 * Data retrieved via providers that should be included in the call options.
 */
export interface Ledger9CallOptionsProviderDataDependencies {
  /**
   * The Zswap public key of the current user.
   */
  readonly coinPublicKey: CoinPublicKey;
  /**
   * The initial public state of the contract to run the circuit against, as read: pass
   * `read.contractState` of a `PublicDataProvider` read. It must be written by the v9 ledger.
   */
  readonly initialContractState: SerializedContractState;
  /**
   * The initial public Zswap state of the contract to run the circuit against, as read: pass
   * `read.zswapChainState`. It must be written by the v9 ledger.
   */
  readonly initialZswapChainState: SerializedZswapChainState;
  /**
   * The ledger parameters to use when executing the circuit, as read: pass `read.ledgerParameters`.
   * They must be written by the v9 ledger.
   */
  readonly ledgerParameters: SerializedLedgerParameters;
  /**
   * Network and transaction settings, normally `providers.config`.
   */
  readonly config: MidnightConfig;
}

/**
 * Call options with circuit arguments and data
 */
export type Ledger9CallOptionsWithProviderDataDependencies<
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
> = Ledger9CallOptionsWithArguments<C, PCK> & Ledger9CallOptionsProviderDataDependencies;

/**
 * Call options for contracts with private state.
 */
export type Ledger9CallOptionsWithPrivateState<
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
> = Ledger9CallOptionsWithProviderDataDependencies<C, PCK> & {
  /**
   * The private state to run the circuit against.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
};

/**
 * Call options for a given contract and circuit.
 */
export type Ledger9CallOptions<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  | Ledger9CallOptionsWithProviderDataDependencies<C, PCK>
  | Ledger9CallOptionsWithPrivateState<C, PCK>;

/**
 * The private (sensitive) portions of the call result.
 *
 * @remarks
 * **Privacy-sensitive type.** Every field on this type carries data the zero-knowledge proofs were
 * designed to keep confidential: the ZK-aligned circuit input/output, the private transcript
 * outputs from witness calls, the JS-typed circuit result, the next private state, and the next
 * Zswap local state. Do not log, serialize or transmit it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export type Ledger9CallResultPrivate<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  CallResultPrivateBase<Contract.CircuitReturnType<C, PCK>, Contract.PrivateState<C>>;

/**
 * The public portions of the call result.
 */
export interface Ledger9CallResultPublic extends CallResultPublicBase {
  /**
   * The public state resulting from executing the circuit.
   */
  readonly nextContractState: StateValue;
  /**
   * The same state as an {@link EncodedStateValue}: the form that survives this
   * process, a `structuredClone`, a worker transfer and storage.
   *
   * The handle above is valid only while the runtime instance that produced it
   * is loaded -- anything that walks it sees `__wbg_ptr`, an integer that means
   * nothing outside its module. `EncodedStateValue` is pinned identical across
   * `onchain-runtime-v3`, `ledger-v8` and `ledger-v9`, so this is the member
   * era-agnostic code reads and the one to persist, in either era.
   *
   * Derived from the handle rather than fetched again, so the two cannot
   * describe different states. It costs one encode per call; read
   * {@link Ledger9CallResultPublic.nextContractState} instead when the value never
   * leaves the process that produced it.
   *
   * @see ADR 0010 for the decision to publish the handle AND the bytes.
   */
  readonly nextContractStateEncoded: EncodedStateValue;
  /**
   * The MIP-0002 contract log events emitted during circuit execution. Surfaced on the `compact-js`
   * executor result and typed by `compact-runtime`'s `LogEvent`, published here as `Ledger9LogEvent`. This is the single
   * execution-wide list across the whole call tree (not just the root call), in emission order; each
   * event is tagged with its emitting contract's address, so a per-contract view is a filter over
   * that address.
   *
   * Events are carried **raw** — decode on demand with `Ledger9ContractLog.decodeAll` (re-exported from
   * this package). The decoder degrades gracefully and never throws, but it is `@experimental`: a
   * successful decode can still yield a silently-wrong payload, so treat decoded values with care.
   * Empty when the circuit emits no logs.
   */
  readonly logEvents: readonly LogEvent[];
}

/**
 * Contains all information resulting from circuit execution.
 *
 * @remarks
 * **Privacy-sensitive type.** The `private` field is a {@link Ledger9CallResultPrivate} carrying
 * ZK-confidential data. Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger9CallResult<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> {
  /**
   * The public/non-sensitive data produced by the circuit execution.
   *
   * @remarks Describes the **root** contract call (the circuit that was invoked). It is the
   * application-facing view; equivalent to the last entry of {@link calls}.
   */
  readonly public: Ledger9CallResultPublic;
  /**
   * The private/sensitive data produced by the circuit execution.
   *
   * @remarks Describes the **root** contract call. Equivalent to the last entry of {@link calls}.
   */
  readonly private: Ledger9CallResultPrivate<C, PCK>;
  /**
   * Proof data for every contract call made while executing the circuit, in execution-trace order:
   * cross-contract callees first, the root call last. For a circuit that performs no cross-contract
   * calls this contains a single entry (the root). Consistent with `compact-js`'s
   * `ContractExecutable.CallResult.calls`.
   *
   * @remarks **Privacy-sensitive.** Each entry carries ZK input/output and private transcript data
   * for a call in the tree. Treat as confidential alongside {@link private}.
   */
  readonly calls: readonly ContractExecutable.ContractExecutable.ContractCall[];
  /**
   * The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v9';
}

/**
 * Describes the target of a circuit invocation.
 */
export interface Ledger10CallOptionsBase<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> {
  /**
   * An optional mapping of {@link CoinPublicKey} to {@link EncPublicKey} that can be used to resolve encryption
   * keys for coins created during circuit execution.
   */
  readonly additionalCoinEncPublicKeyMappings?: ReadonlyMap<CoinPublicKey, EncPublicKey>;

  /**
   * The contract defining the circuit to call.
   */
  readonly compiledContract: CompiledContract.CompiledContract<C, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

  /**
   * The identifier of the circuit to call.
   */
  readonly circuitId: PCK;
  /**
   * The address of the contract being executed.
   */
  readonly contractAddress: ContractAddress;
}

/**
 * Conditional type that optionally adds the inferred circuit argument types to
 * the options for a circuit call.
 */
export type Ledger10CallOptionsWithArguments<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  Contract.CircuitParameters<C, PCK> extends []
    ? Ledger10CallOptionsBase<C, PCK>
    : Ledger10CallOptionsBase<C, PCK> & {
    /**
     * Arguments to pass to the circuit being called.
     */
    readonly args: Contract.CircuitParameters<C, PCK>;
  };

/**
 * Data retrieved via providers that should be included in the call options.
 */
export interface Ledger10CallOptionsProviderDataDependencies {
  /**
   * The Zswap public key of the current user.
   */
  readonly coinPublicKey: CoinPublicKey;
  /**
   * The initial public state of the contract to run the circuit against, as read: pass
   * `read.contractState` of a `PublicDataProvider` read. It must be written by the v10 ledger.
   */
  readonly initialContractState: SerializedContractState;
  /**
   * The initial public Zswap state of the contract to run the circuit against, as read: pass
   * `read.zswapChainState`. It must be written by the v10 ledger.
   */
  readonly initialZswapChainState: SerializedZswapChainState;
  /**
   * The ledger parameters to use when executing the circuit, as read: pass `read.ledgerParameters`.
   * They must be written by the v10 ledger.
   */
  readonly ledgerParameters: SerializedLedgerParameters;
  /**
   * Network and transaction settings, normally `providers.config`.
   */
  readonly config: MidnightConfig;
}

/**
 * Call options with circuit arguments and data
 */
export type Ledger10CallOptionsWithProviderDataDependencies<
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
> = Ledger10CallOptionsWithArguments<C, PCK> & Ledger10CallOptionsProviderDataDependencies;

/**
 * Call options for contracts with private state.
 */
export type Ledger10CallOptionsWithPrivateState<
  C extends Contract.Any,
  PCK extends Contract.ProvableCircuitId<C>
> = Ledger10CallOptionsWithProviderDataDependencies<C, PCK> & {
  /**
   * The private state to run the circuit against.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
};

/**
 * Call options for a given contract and circuit.
 */
export type Ledger10CallOptions<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  | Ledger10CallOptionsWithProviderDataDependencies<C, PCK>
  | Ledger10CallOptionsWithPrivateState<C, PCK>;

/**
 * The private (sensitive) portions of the call result.
 *
 * @remarks
 * **Privacy-sensitive type.** Every field on this type carries data the zero-knowledge proofs were
 * designed to keep confidential: the ZK-aligned circuit input/output, the private transcript
 * outputs from witness calls, the JS-typed circuit result, the next private state, and the next
 * Zswap local state. Do not log, serialize or transmit it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export type Ledger10CallResultPrivate<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  CallResultPrivateBase<Contract.CircuitReturnType<C, PCK>, Contract.PrivateState<C>, ZswapLocalState10>;

/**
 * The public portions of the call result.
 */
export interface Ledger10CallResultPublic extends CallResultPublicBase {
  /**
   * The public state resulting from executing the circuit.
   */
  readonly nextContractState: StateValue10;
  /**
   * The same state as an {@link EncodedStateValue10}: the form that survives this
   * process, a `structuredClone`, a worker transfer and storage.
   *
   * The handle above is valid only while the runtime instance that produced it
   * is loaded -- anything that walks it sees `__wbg_ptr`, an integer that means
   * nothing outside its module. `EncodedStateValue10` is pinned identical across
   * `onchain-runtime-v3`, `ledger-v8` and `ledger-v9`, so this is the member
   * era-agnostic code reads and the one to persist, in either era.
   *
   * Derived from the handle rather than fetched again, so the two cannot
   * describe different states. It costs one encode per call; read
   * {@link Ledger10CallResultPublic.nextContractState} instead when the value never
   * leaves the process that produced it.
   *
   * @see ADR 0010 for the decision to publish the handle AND the bytes.
   */
  readonly nextContractStateEncoded: EncodedStateValue10;
  /**
   * The MIP-0002 contract log events emitted during circuit execution. Surfaced on the `compact-js`
   * executor result and typed by `compact-runtime`'s `LogEvent10`, published here as `Ledger10LogEvent`. This is the single
   * execution-wide list across the whole call tree (not just the root call), in emission order; each
   * event is tagged with its emitting contract's address, so a per-contract view is a filter over
   * that address.
   *
   * Events are carried **raw** — decode on demand with `Ledger10ContractLog.decodeAll` (re-exported from
   * this package). The decoder degrades gracefully and never throws, but it is `@experimental`: a
   * successful decode can still yield a silently-wrong payload, so treat decoded values with care.
   * Empty when the circuit emits no logs.
   */
  readonly logEvents: readonly LogEvent10[];
}

/**
 * Contains all information resulting from circuit execution.
 *
 * @remarks
 * **Privacy-sensitive type.** The `private` field is a {@link Ledger10CallResultPrivate} carrying
 * ZK-confidential data. Read only `public` when logging or sending it; see
 * `docs/guides/privacy-sensitive-results.md`.
 */
export interface Ledger10CallResult<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> {
  /**
   * The public/non-sensitive data produced by the circuit execution.
   *
   * @remarks Describes the **root** contract call (the circuit that was invoked). It is the
   * application-facing view; equivalent to the last entry of {@link calls}.
   */
  readonly public: Ledger10CallResultPublic;
  /**
   * The private/sensitive data produced by the circuit execution.
   *
   * @remarks Describes the **root** contract call. Equivalent to the last entry of {@link calls}.
   */
  readonly private: Ledger10CallResultPrivate<C, PCK>;
  /**
   * Proof data for every contract call made while executing the circuit, in execution-trace order:
   * cross-contract callees first, the root call last. For a circuit that performs no cross-contract
   * calls this contains a single entry (the root). Consistent with `compact-js`'s
   * `ContractExecutable10.CallResult.calls`.
   *
   * @remarks **Privacy-sensitive.** Each entry carries ZK input/output and private transcript data
   * for a call in the tree. Treat as confidential alongside {@link private}.
   */
  readonly calls: readonly ContractExecutable10.ContractExecutable.ContractCall[];
  /**
   * The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v10';
}
