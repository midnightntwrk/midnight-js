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
import { SigningKey as PlatformSigningKey } from '@midnightntwrk/midnight-js-protocol/platform-js';
import { Intent, type MaintenanceUpdate, Transaction } from '@midnightntwrk/midnight-js-protocol/v9';
import { type CompiledContract, ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { type Contract, ProvableCircuitId, VerifierKey as ContractVerifierKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import type {
  CoinPublicKey,
  ContractAddress,
  ContractState,
  SigningKey
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import {
  asContractAddress,
  LedgerTransaction,
  makeLedger9ContractExecutableRuntime,
  type MidnightConfig,
  type UnprovenTx,
  type VerifierKey,
  type ZKConfigProvider
} from '@midnightntwrk/midnight-js-types';
import { intentTtl } from '@midnightntwrk/midnight-js-utils';
import { Option } from 'effect';


export const unprovenTxFromContractUpdates = async (
  updateAndSignFn: () => Promise<MaintenanceUpdate>,
  config: MidnightConfig
): Promise<UnprovenTx> => {
  const ttl = intentTtl(config);
  const { networkId } = config;
  return LedgerTransaction.seal(
    'v9',
    'Unproven',
    Transaction.fromParts(networkId, undefined, undefined, Intent.new(ttl).addMaintenanceUpdate(await updateAndSignFn()))
  );
};

export const createUnprovenReplaceAuthorityTx = <C extends Contract.Any>(
  zkConfigProvider: ZKConfigProvider<string>,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress,
  newAuthority: SigningKey,
  contractState: ContractState,
  currentAuthority: SigningKey,
  coinPublicKey: CoinPublicKey,
  config: MidnightConfig
): Promise<UnprovenTx> => {
  const contractExec = ContractExecutable.make(compiledContract);
  const contractRuntime = makeLedger9ContractExecutableRuntime(zkConfigProvider, {
    coinPublicKey,
    signingKey: currentAuthority
  });

  return unprovenTxFromContractUpdates(async () => {
    return (await contractRuntime.runPromise(contractExec.replaceContractMaintenanceAuthority(
      Option.some({
        tag: newAuthority.tag,
        value: Option.getOrThrowWith(
          PlatformSigningKey.Value.option(newAuthority.value),
          () => new InvalidArgumentError('The new authority signing key value must be plain hex without a 0x prefix, 32 to 35 bytes long')
        )
      }),
      {
        address: asContractAddress(contractAddress),
        contractState
      }
    ))).public.maintenanceUpdate
  }, config);
};

export const createUnprovenRemoveVerifierKeyTx = <C extends Contract.Any>(
  zkConfigProvider: ZKConfigProvider<string>,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress,
  operation: string,
  contractState: ContractState,
  currentAuthority: SigningKey,
  coinPublicKey: CoinPublicKey,
  config: MidnightConfig
): Promise<UnprovenTx> => {
  const contractExec = ContractExecutable.make(compiledContract);
  const contractRuntime = makeLedger9ContractExecutableRuntime(zkConfigProvider, {
    coinPublicKey,
    signingKey: currentAuthority
  });

  return unprovenTxFromContractUpdates(async () => {
    return (await contractRuntime.runPromise(contractExec.removeContractOperation(
      ProvableCircuitId(operation),
      {
        address: asContractAddress(contractAddress),
        contractState
      }
    ))).public.maintenanceUpdate
  }, config);
};

export const createUnprovenInsertVerifierKeyTx = <C extends Contract.Any>(
  zkConfigProvider: ZKConfigProvider<string>,
  compiledContract: CompiledContract.CompiledContract<C, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  contractAddress: ContractAddress,
  operation: string,
  newVk: VerifierKey,
  contractState: ContractState,
  currentAuthority: SigningKey,
  coinPublicKey: CoinPublicKey,
  config: MidnightConfig
): Promise<UnprovenTx> => {
  const contractExec = ContractExecutable.make(compiledContract);
  const contractRuntime = makeLedger9ContractExecutableRuntime(zkConfigProvider, {
    coinPublicKey,
    signingKey: currentAuthority
  });

  return unprovenTxFromContractUpdates(async () => {
    return (await contractRuntime.runPromise(contractExec.addOrReplaceContractOperation(
      ProvableCircuitId(operation),
      ContractVerifierKey(newVk),
      {
        address: asContractAddress(contractAddress),
        contractState
      }
    ))).public.maintenanceUpdate
  }, config);
};
