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

import { type CompiledContract, type Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import {
  type CoinPublicKey,
  type ContractState,
  type ZswapLocalState
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import {
  type ContractState as ContractState10,
  type ZswapLocalState as ZswapLocalState10
} from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';

/**
 * Describes the target of a circuit invocation.
 */
export interface Ledger9ContractConstructorOptionsBase<C extends Contract.Any> {
  /**
   * The compiled contract defining the circuit to call.
   */
  readonly compiledContract: CompiledContract.CompiledContract<C, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

/**
 * Conditional type that optionally adds the inferred contract constructor argument types
 * to the constructor options.
 */
export type Ledger9ContractConstructorOptionsWithArguments<C extends Contract.Any> =
  Contract.InitializeParameters<C> extends []
    ? Ledger9ContractConstructorOptionsBase<C>
    : Ledger9ContractConstructorOptionsBase<C> & {
        /**
         * Arguments to pass to the circuit being called.
         */
        readonly args: Contract.InitializeParameters<C>;
      };

/**
 * Data retrieved via providers that should be included in the constructor call options.
 */
export interface ContractConstructorOptionsProviderDataDependencies {
  /**
   * The current user's ZSwap public key.
   */
  readonly coinPublicKey: CoinPublicKey;
}

/**
 * Contract constructor options including arguments and provider data.
 */
export type Ledger9ContractConstructorOptionsWithProviderDataDependencies<C extends Contract.Any> =
  Ledger9ContractConstructorOptionsWithArguments<C> & ContractConstructorOptionsProviderDataDependencies;

/**
 * Conditional type that optionally adds the inferred circuit argument types to
 * the target of a circuit invocation.
 */
export type Ledger9ContractConstructorOptionsWithPrivateState<C extends Contract.Any> =
  Ledger9ContractConstructorOptionsWithProviderDataDependencies<C> & {
    /**
     * The private state to run the circuit against.
     */
    readonly initialPrivateState: Contract.PrivateState<C>;
  };

/**
 * Conditional type that optionally adds the inferred circuit argument types to
 * the target of a circuit invocation.
 */
export type Ledger9ContractConstructorOptions<C extends Contract.Any> =
  | Ledger9ContractConstructorOptionsWithProviderDataDependencies<C>
  | Ledger9ContractConstructorOptionsWithPrivateState<C>;

/**
 * The updated states resulting from executing a contract constructor.
 */
export interface Ledger9ContractConstructorResult<C extends Contract.Any> {
  /**
   * The public state resulting from executing the contract constructor.
   */
  readonly nextContractState: ContractState;
  /**
   * The private state resulting from executing the contract constructor.
   */
  readonly nextPrivateState: Contract.PrivateState<C>;
  /**
   * The Zswap local state resulting from executing the contract constructor.
   */
  readonly nextZswapLocalState: ZswapLocalState;
  /**
   * The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v9';
}

/**
 * Describes the target of a circuit invocation.
 */
export interface Ledger10ContractConstructorOptionsBase<C extends Contract.Any> {
  /**
   * The compiled contract defining the circuit to call.
   */
  readonly compiledContract: CompiledContract.CompiledContract<C, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}
/**
 * Conditional type that optionally adds the inferred contract constructor argument types
 * to the constructor options.
 */
export type Ledger10ContractConstructorOptionsWithArguments<C extends Contract.Any> =
  Contract.InitializeParameters<C> extends []
    ? Ledger10ContractConstructorOptionsBase<C>
    : Ledger10ContractConstructorOptionsBase<C> & {
        /**
         * Arguments to pass to the circuit being called.
         */
        readonly args: Contract.InitializeParameters<C>;
      };
/**
 * Contract constructor options including arguments and provider data.
 */
export type Ledger10ContractConstructorOptionsWithProviderDataDependencies<C extends Contract.Any> =
  Ledger10ContractConstructorOptionsWithArguments<C> & ContractConstructorOptionsProviderDataDependencies;
/**
 * Conditional type that optionally adds the inferred circuit argument types to
 * the target of a circuit invocation.
 */
export type Ledger10ContractConstructorOptionsWithPrivateState<C extends Contract.Any> =
  Ledger10ContractConstructorOptionsWithProviderDataDependencies<C> & {
    /**
     * The private state to run the circuit against.
     */
    readonly initialPrivateState: Contract.PrivateState<C>;
  };
/**
 * Conditional type that optionally adds the inferred circuit argument types to
 * the target of a circuit invocation.
 */
export type Ledger10ContractConstructorOptions<C extends Contract.Any> =
  | Ledger10ContractConstructorOptionsWithProviderDataDependencies<C>
  | Ledger10ContractConstructorOptionsWithPrivateState<C>;
/**
 * The updated states resulting from executing a contract constructor.
 */
export interface Ledger10ContractConstructorResult<C extends Contract.Any> {
  /**
   * The public state resulting from executing the contract constructor.
   */
  readonly nextContractState: ContractState10;
  /**
   * The private state resulting from executing the contract constructor.
   */
  readonly nextPrivateState: Contract.PrivateState<C>;
  /**
   * The Zswap local state resulting from executing the contract constructor.
   */
  readonly nextZswapLocalState: ZswapLocalState10;
  /**
   * The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v10';
}