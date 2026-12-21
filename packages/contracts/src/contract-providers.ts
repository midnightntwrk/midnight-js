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

import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import type { ContractModuleProvider as ContractModuleProvider10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import type {
  MidnightProviders,
  PrivateStateId
} from '@midnightntwrk/midnight-js-types';

/**
 * Convenience type for representing the set of providers necessary to use
 * a given contract.
 */
export type Ledger9ContractProviders<
  C extends Contract.Any = Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>,
  PS = Contract.PrivateState<C>
> = MidnightProviders<PCK, PrivateStateId, PS>;

/**
 * Convenience type for representing the set of providers necessary to use
 * a given ledger 10 contract.
 *
 * Supply a `contractModuleProvider` for the ledger 10 Compact runtime when the
 * contract calls other contracts. See ADR 0033.
 */
export type Ledger10ContractProviders<
  C extends Contract.Any = Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>,
  PS = Contract.PrivateState<C>
> = MidnightProviders<PCK, PrivateStateId, PS, ContractModuleProvider10>;

/** Providers accepted before a compiled contract's artifacts distinguish ledger 9 from ledger 10. */
export type ContainerContractProviders<
  C extends Contract.Any = Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>,
  PS = Contract.PrivateState<C>
> = Ledger9ContractProviders<C, PCK, PS> | Ledger10ContractProviders<C, PCK, PS>;
