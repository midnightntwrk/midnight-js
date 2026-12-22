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

import type { ContractAddress } from '@midnightntwrk/midnight-js-protocol/v9';
import type { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';

import type { ContainerContractProviders, Ledger9ContractProviders, Ledger10ContractProviders } from '../contract-providers';
import type { Ledger9FoundContract, Ledger10FoundContract } from '../find-deployed-contract';
import { createCircuitMaintenanceTxInterfaces, createContractMaintenanceTxInterface } from '../governance/tx-interfaces';

type MaintenanceFields = 'era' | 'circuitMaintenanceTx' | 'contractMaintenanceTx';

// Deploy and find already resolved the artifact. The standalone factories only know its shape.
export function createResolvedMaintenance<C extends Contract.Any, R>(
  era: 'v9',
  providers: Ledger9ContractProviders<C>,
  compiledContract: CompiledContract.CompiledContract<C, R>,
  contractAddress: ContractAddress
): Pick<Ledger9FoundContract<C>, MaintenanceFields>;
export function createResolvedMaintenance<C extends Contract.Any, R>(
  era: 'v10',
  providers: Ledger10ContractProviders<C>,
  compiledContract: CompiledContract.CompiledContract<C, R>,
  contractAddress: ContractAddress
): Pick<Ledger10FoundContract<C>, MaintenanceFields>;
export function createResolvedMaintenance<C extends Contract.Any, R>(
  era: 'v9' | 'v10',
  providers: ContainerContractProviders<C>,
  compiledContract: CompiledContract.CompiledContract<C, R>,
  contractAddress: ContractAddress
) {
  return {
    era,
    circuitMaintenanceTx: createCircuitMaintenanceTxInterfaces(providers, compiledContract, contractAddress),
    contractMaintenanceTx: createContractMaintenanceTxInterface(providers, compiledContract, contractAddress)
  };
}
