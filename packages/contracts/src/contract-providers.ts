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
 * Structurally the same as {@link Ledger9ContractProviders}: every provider in the set is
 * era-routing. Named per era so a call site reads which era it is wiring (ADR 0018). The one member
 * that IS era-bound — `contractModuleProvider`, which resolves a cross-contract callee to a module
 * of the era's own runtime — is overridden where it is used, on the call path.
 */
export type Ledger10ContractProviders<
  C extends Contract.Any = Contract.Any,
  PCK extends Contract.ProvableCircuitId<C> = Contract.ProvableCircuitId<C>,
  PS = Contract.PrivateState<C>
> = MidnightProviders<PCK, PrivateStateId, PS>;
