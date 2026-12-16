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

import { ContractExecutionError, findCodedCause } from '@midnightntwrk/midnight-js-protocol/errors';
import { ContractAddress } from '@midnightntwrk/midnight-js-protocol/platform-js';
import * as Configuration from '@midnightntwrk/midnight-js-protocol/platform-js/effect/Configuration';
import { type CompiledContract, Contract, type ContractExecutable, ContractExecutableRuntime,
  ZKConfiguration, ZKConfigurationReadError } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect';
import type { SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import {
  type ContractExecutable as ContractExecutable10,
  ContractExecutableRuntime as ContractExecutableRuntime10
} from '@midnightntwrk/midnight-js-protocol/v10/compact-js/effect';
import type { SigningKey as SigningKey10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import { Cause, type ConfigError, ConfigProvider, Effect, Exit,Layer, Option } from 'effect';
import { type ManagedRuntime } from 'effect/ManagedRuntime';

import { type ZKConfigProvider } from './zk-config-provider';

/**
 * Creates a ZK configuration reader by adapting a given {@link ZKConfigProvider}.
 *
 * @param zkConfigProvider The {@link ZKConfigProvider} that is to be adapted.
 * @returns A {@link ZKConfiguration.ZKConfiguration.Reader | ZKConfiguration.Reader} that reads from
 * `zkConfigProvider`.
 *
 * @internal
 */
const makeAdaptedReader = <C extends Contract.Contract<PS>, PS>(zkConfigProvider: ZKConfigProvider<string>) =>
  (compiledContract: CompiledContract.CompiledContract<C, PS>) =>
    Effect.gen(function* () { // eslint-disable-line require-yield
      // TODO: Consider implementing the logic used in Compact.js (look at the contract manifest to determine
      // if the circuit is verifiable). See PM-21376.
      const getVerifierKey = (provableCircuitId: Contract.ProvableCircuitId<C>) =>
        Effect.tryPromise({
          try: () => zkConfigProvider.getVerifierKey(provableCircuitId).then((verifierKey) => Option.some(Contract.VerifierKey(verifierKey))),
          catch: (err: unknown) => ZKConfigurationReadError.make(compiledContract.tag, provableCircuitId, 'verifier-key', err)
        });
      return {
        getVerifierKey,
        getVerifierKeys: (provableCircuitIds) =>
          Effect.forEach(
            provableCircuitIds,
            (provableCircuitId) =>
              getVerifierKey(provableCircuitId).pipe(
                Effect.map((verifierKey) => [provableCircuitId, verifierKey] as const)
              ),
            { concurrency: 'unbounded', discard: false }
          )
      } satisfies ZKConfiguration.ZKConfiguration.Reader<C, PS>
    });

const makeAdaptedRuntimeLayer = (zkConfigProvider: ZKConfigProvider<string>, configMap: Map<string, string>) =>
  Layer.mergeAll(
    Layer.succeed(
      ZKConfiguration.ZKConfiguration,
      ZKConfiguration.ZKConfiguration.of({
        createReader: makeAdaptedReader(zkConfigProvider)
      })
    ),
    Configuration.layer
  ).pipe(
    Layer.provide(
      Layer.setConfigProvider(ConfigProvider.fromMap(configMap, { pathDelim: '_' }).pipe(ConfigProvider.constantCase))
    )
  );

/**
 * Options for use when constructing a Compact.js contract executable runtime.
 */
export type Ledger9ContractExecutableRuntimeOptions = {
  /** The current user's ZSwap public key. */
  readonly coinPublicKey: string;

  /** The signing key to add as the to-be-deployed contract's maintenance authority. */
  readonly signingKey?: SigningKey;
}

/**
 * Constructs an Effect managed runtime configured to execute contract executables.
 *
 * @param zkConfigProvider The {@link ZKConfigProvider} that is to be adapted.
 * @param options Values that will be mapped into and made available within the constructed runtime.
 * @returns An Effect {@link ManagedRuntime} that can be used to execute {@link ContractExecutable} instances.
 */
export const makeLedger9ContractExecutableRuntime:
  (zkConfigProvider: ZKConfigProvider<string>, options: Ledger9ContractExecutableRuntimeOptions) => ManagedRuntime<ContractExecutable.ContractExecutable.Context, ConfigError.ConfigError> =
  (zkConfigProvider, options) => {
    let config: readonly [string, string][] = [['KEYS_COIN_PUBLIC', options.coinPublicKey]];
    if (options.signingKey) {
      config = config.concat([
        ['KEYS_SIGNING', options.signingKey.value],
        ['KEYS_SIGNING_KIND', options.signingKey.tag]
      ])
    }
    return ContractExecutableRuntime.make(makeAdaptedRuntimeLayer(zkConfigProvider, new Map(config)));
  };

/**
 * Unwraps an Effect `Exit` instance, returning its value if it is successful, or throwing the error contained
 * within it.
 *
 * A lone failure is thrown as the midnight-js error it is or carries on its `cause` chain, so that error's
 * `category` reaches the caller; a failure carrying none is thrown unchanged, and so is a defect. A coded
 * failure raised directly among several is thrown as is; otherwise several failures are reported together
 * as a `ContractExecutionError`.
 *
 * @param exit The source Effect `Exit` instance.
 * @returns The value from `exit` if it is successful, otherwise throws the error contained within it.
 */
export const exitResultOrError: <A, E>(exit: Exit.Exit<A, E>) => A =
  (exit) => Exit.match(exit, {
    onSuccess: (a) => a,
    onFailure: (cause) => {
      const failures: readonly unknown[] = Array.from(Cause.failures(cause));
      const direct = failures.find((failure) => findCodedCause(failure) === failure);
      if (direct !== undefined) {
        throw direct;
      }
      if (failures.length > 1) {
        throw ContractExecutionError.fromFailures(failures);
      }
      const failure = failures.length === 1 ? failures[0] : Cause.squash(cause);
      throw findCodedCause(failure) ?? failure;
    }
  });

/**
 * Wraps an object into an `Option.some`.
 *
 * @param obj The value that should be wrapped into an `Option`.
 * @returns An `Option.some` for `obj`.
 * @deprecated Use `Option.some` from `effect`. This helper casts any value to `T` unchecked.
 */
export const asEffectOption = <T>(obj: unknown): Option.Option<T> => {
  return Option.some(obj) as Option.Option<T>;
}

/**
 * Constructs a branded contract address from a given string value.
 *
 * @param address A string value representing a contract address.
 * @returns A {@link ContractAddress.ContractAddress | ContractAddress} constructed from `address`.
 */
export const asContractAddress = (address: string): ContractAddress.ContractAddress =>
  ContractAddress.ContractAddress(address);

/**
 * Options for use when constructing a ledger 10 Compact.js contract executable runtime.
 *
 * Separate from {@link Ledger9ContractExecutableRuntimeOptions} because `signingKey` is the
 * `SigningKey` of the era's own compact-runtime, and the two runtimes' classes refuse each other.
 */
export type Ledger10ContractExecutableRuntimeOptions = {
  /** The current user's ZSwap public key. */
  readonly coinPublicKey: string;

  /** The signing key to add as the to-be-deployed contract's maintenance authority. */
  readonly signingKey?: SigningKey10;
}

/**
 * Constructs an Effect managed runtime configured to execute ledger 10 contract executables.
 *
 * The ledger 10 twin of {@link makeLedger9ContractExecutableRuntime}. The configuration layer is
 * shared between the two: `ZKConfiguration` and `Contract` are in compact-js's era-free surface, so
 * only the executable runtime itself is era-bound.
 *
 * @param zkConfigProvider The {@link ZKConfigProvider} that is to be adapted.
 * @param options Values that will be mapped into and made available within the constructed runtime.
 * @returns An Effect {@link ManagedRuntime} that can be used to execute ledger 10
 * {@link ContractExecutable} instances.
 */
export const makeLedger10ContractExecutableRuntime:
  (zkConfigProvider: ZKConfigProvider<string>, options: Ledger10ContractExecutableRuntimeOptions) => ManagedRuntime<ContractExecutable10.ContractExecutable.Context, ConfigError.ConfigError> =
  (zkConfigProvider, options) => {
    let config: readonly [string, string][] = [['KEYS_COIN_PUBLIC', options.coinPublicKey]];
    if (options.signingKey) {
      config = config.concat([
        ['KEYS_SIGNING', options.signingKey.value],
        ['KEYS_SIGNING_KIND', options.signingKey.tag]
      ])
    }
    return ContractExecutableRuntime10.make(makeAdaptedRuntimeLayer(zkConfigProvider, new Map(config)));
  };
