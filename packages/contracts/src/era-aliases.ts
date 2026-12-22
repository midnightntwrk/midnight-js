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

import type { Ledger9CallResultPrivate,Ledger10CallResultPrivate } from './call';
import type { ContainerContractProviders } from './contract-providers';
import type {
  Ledger9DeployContractOptions,
  Ledger9DeployContractOptionsBase,
  Ledger9DeployContractOptionsWithPrivateState,
  Ledger9DeployedContract,
  Ledger10DeployedContract
} from './deploy-contract';
import type {
  Ledger9FindDeployedContractOptions,
  Ledger9FoundContract,
  Ledger10FoundContract
} from './find-deployed-contract';
import type { Ledger9CircuitMaintenanceTxInterfaces, Ledger10CircuitMaintenanceTxInterfaces } from './governance';
import type {
  Ledger8CallResultPrivate,
  Ledger8CallTxOptions,
  Ledger8CallTxOptionsBase,
  Ledger8CallTxOptionsWithPrivateStateId,
  Ledger8CircuitCallTxInterface,
  Ledger8CircuitId,
  Ledger8CircuitMaintenanceTxInterfaces,
  Ledger8Contract,
  Ledger8ContractProviders,
  Ledger8DeployContractOptions,
  Ledger8DeployContractOptionsBase,
  Ledger8DeployContractOptionsWithPrivateState,
  Ledger8DeployedContract,
  Ledger8FinalizedCallTxData,
  Ledger8FinalizedDeployTxData,
  Ledger8FinalizedMaintenanceTxData,
  Ledger8FindDeployedContractOptions,
  Ledger8FoundContract,
  Ledger8FoundDeployTxData,
  Ledger8SubmittedCallTx,
  Ledger8UnsubmittedCallTxData
} from './ledger8-contract';
import type { Ledger9SubmitTxProviders, Ledger10SubmitTxProviders } from './submit-tx';
import type { Ledger9CircuitCallTxInterface, Ledger10CircuitCallTxInterface } from './tx-interfaces';
import type {
  Ledger9FinalizedCallTxData,
  Ledger9FinalizedDeployTxData,
  Ledger9FinalizedMaintenanceTxData,
  Ledger9FoundDeployTxData,
  Ledger9SubmittedCallTx,
  Ledger9UnsubmittedCallTxData,
  Ledger10FinalizedCallTxData,
  Ledger10FinalizedDeployTxData,
  Ledger10FinalizedMaintenanceTxData,
  Ledger10FoundDeployTxData,
  Ledger10SubmittedCallTx,
  Ledger10UnsubmittedCallTxData
} from './tx-model';
import type { Ledger9CallTxOptions, Ledger9CallTxOptionsBase, Ledger9CallTxOptionsWithPrivateStateId } from './unproven-call-tx';

/**
 * A contract compiled with the ledger 9 Compact toolchain.
 */
export type Ledger9Contract = Contract.Any;

/**
 * The circuit ids of a contract compiled with the ledger 9 Compact toolchain.
 */
export type Ledger9CircuitId<C extends Ledger9Contract> = Contract.ProvableCircuitId<C>;

/**
 * A contract compiled with the toolchain of any ledger era this release serves.
 *
 * Use it as a constraint (`C extends AnyContract`). Instantiated with itself, a flat name such
 * as `FinalizedCallTxData<AnyContract, …>` types the circuit values as `any`; for a call of any
 * contract use `AnyFinalizedCallTxData`. The flat names tell the eras apart by testing
 * `Ledger8Contract` first: `Contract.Any` alone accepts a ledger 8 artifact too.
 */
export type AnyContract = Ledger8Contract | Ledger9Contract;

/**
 * The circuit ids of `C`, read the way the era that compiled `C` reads them.
 */
export type CircuitIdOf<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8CircuitId<C>
  : C extends Ledger9Contract
    ? Contract.ProvableCircuitId<C>
    : never;

/**
 * Restates the two members that would otherwise arrive as `any` on the widest ledger 9
 * instantiation, where `Contract.Any` is `Contract<any>`. A concrete result stays assignable:
 * every `Result` and `PrivateState` is assignable to `unknown`.
 */
type WithOpaqueCircuitValues<T extends { readonly private: object }> = Omit<T, 'private'> & {
  readonly private: Omit<T['private'], 'nextPrivateState' | 'result'> & {
    readonly nextPrivateState: unknown;
    readonly result: unknown;
  };
};

/**
 * A finalized circuit call of any contract, in either era. Its `result` and `nextPrivateState` are
 * `unknown`. Narrow it with `isLedger8Result`; name the contract to get precise types back.
 */
export type AnyFinalizedCallTxData =
  | WithOpaqueCircuitValues<Ledger9FinalizedCallTxData<Contract.Any, Contract.ProvableCircuitId<Contract.Any>>>
  | WithOpaqueCircuitValues<Ledger10FinalizedCallTxData<Contract.Any, Contract.ProvableCircuitId<Contract.Any>>>
  | Ledger8FinalizedCallTxData<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>;

/**
 * A submitted, not yet finalized circuit call of any contract, in either era. Its `result` and
 * `nextPrivateState` are `unknown`. Narrow it with `isLedger8Result`.
 */
export type AnySubmittedCallTx =
  | (Omit<Ledger9SubmittedCallTx<Contract.Any, Contract.ProvableCircuitId<Contract.Any>>, 'callTxData'> & {
      readonly callTxData: WithOpaqueCircuitValues<
        Ledger9SubmittedCallTx<Contract.Any, Contract.ProvableCircuitId<Contract.Any>>['callTxData']
      >;
    })
  | (Omit<Ledger10SubmittedCallTx<Contract.Any, Contract.ProvableCircuitId<Contract.Any>>, 'callTxData'> & {
      readonly callTxData: WithOpaqueCircuitValues<
        Ledger10SubmittedCallTx<Contract.Any, Contract.ProvableCircuitId<Contract.Any>>['callTxData']
      >;
    })
  | Ledger8SubmittedCallTx<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>;

// Every flat name below picks the variant of the era that compiled `C`.
//
// For a contract that is not ledger 8 the name is a UNION of the v9 and the v10 variant, because
// the two eras' contracts are the same TypeScript shape -- only the artifact declaration separates
// them, which no type can read (see ERAS_OF_SHAPE in internal/era.ts). The era is settled at
// runtime, from the network head, so these names must hold what `deployContract` and
// `findDeployedContract` actually return. Narrow one with the `era` on the state it carries.

/** The contract found at an address. Generic code names an era: `Ledger9FoundContract<C>`. */
export type FoundContract<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8FoundContract<C>
  : C extends Ledger9Contract
    ? Ledger9FoundContract<C> | Ledger10FoundContract<C>
    : never;

/** The contract a deploy created. Generic code names an era: `Ledger9DeployedContract<C>`. */
export type DeployedContract<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8DeployedContract<C>
  : C extends Ledger9Contract
    ? Ledger9DeployedContract<C> | Ledger10DeployedContract<C>
    : never;

/**
 * A finalized circuit call. Generic code names an era: `Ledger9FinalizedCallTxData<C, PCK>`.
 * A call of any contract, in either era, is {@link AnyFinalizedCallTxData}.
 */
export type FinalizedCallTxData<C extends AnyContract, PCK extends CircuitIdOf<C>> = C extends Ledger8Contract
  ? Ledger8FinalizedCallTxData<C, PCK & Ledger8CircuitId<C>>
  : C extends Ledger9Contract
    ? Ledger9FinalizedCallTxData<C, PCK & Contract.ProvableCircuitId<C>> | Ledger10FinalizedCallTxData<C, PCK & Contract.ProvableCircuitId<C>>
    : never;

/**
 * A submitted, not yet finalized circuit call. Generic code names an era: `Ledger9SubmittedCallTx<C, PCK>`.
 * A submission of any contract, in either era, is {@link AnySubmittedCallTx}.
 */
export type SubmittedCallTx<C extends AnyContract, PCK extends CircuitIdOf<C>> = C extends Ledger8Contract
  ? Ledger8SubmittedCallTx<C, PCK & Ledger8CircuitId<C>>
  : C extends Ledger9Contract
    ? Ledger9SubmittedCallTx<C, PCK & Contract.ProvableCircuitId<C>> | Ledger10SubmittedCallTx<C, PCK & Contract.ProvableCircuitId<C>>
    : never;

/** A contract maintenance update recorded on chain, in either era. Narrow it on `era`. */
export type FinalizedMaintenanceTxData =
  | Ledger9FinalizedMaintenanceTxData
  | Ledger10FinalizedMaintenanceTxData
  | Ledger8FinalizedMaintenanceTxData;

/** A proven circuit call, not yet submitted. Generic code names an era: `Ledger9UnsubmittedCallTxData<C, PCK>`. */
export type UnsubmittedCallTxData<C extends AnyContract, PCK extends CircuitIdOf<C>> = C extends Ledger8Contract
  ? Ledger8UnsubmittedCallTxData<C, PCK & Ledger8CircuitId<C>>
  : C extends Ledger9Contract
    ? Ledger9UnsubmittedCallTxData<C, PCK & Contract.ProvableCircuitId<C>> | Ledger10UnsubmittedCallTxData<C, PCK & Contract.ProvableCircuitId<C>>
    : never;

/** The deploy transaction of a found contract. Generic code names an era: `Ledger9FoundDeployTxData<C>`. */
export type FoundDeployTxData<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8FoundDeployTxData<C>
  : C extends Ledger9Contract
    ? Ledger9FoundDeployTxData<C> | Ledger10FoundDeployTxData<C>
    : never;

/** A finalized deploy. Generic code names an era: `Ledger9FinalizedDeployTxData<C>` or `Ledger8FinalizedDeployTxData<C>`. */
export type FinalizedDeployTxData<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8FinalizedDeployTxData<C>
  : C extends Ledger9Contract
    ? Ledger9FinalizedDeployTxData<C> | Ledger10FinalizedDeployTxData<C>
    : never;

/**
 * The providers that submit a transaction of `C`: the provider set of the era that compiled `C`,
 * without a private state provider. Generic code names an era: `Ledger9SubmitTxProviders<C, PCK>`.
 */
export type SubmitTxProviders<C extends AnyContract, PCK extends CircuitIdOf<C> = CircuitIdOf<C>> = C extends Ledger8Contract
  ? Omit<Ledger8ContractProviders<C, PCK & Ledger8CircuitId<C>>, 'privateStateProvider'>
  : C extends Ledger9Contract
    ? Ledger9SubmitTxProviders<C, PCK & Contract.ProvableCircuitId<C>> | Ledger10SubmitTxProviders<C, PCK & Contract.ProvableCircuitId<C>>
    : never;

/** The private result of a circuit call. Generic code names an era: `Ledger9CallResultPrivate<C, PCK>`. */
export type CallResultPrivate<C extends AnyContract, PCK extends CircuitIdOf<C>> = C extends Ledger8Contract
  ? Ledger8CallResultPrivate<C, PCK & Ledger8CircuitId<C>>
  : C extends Ledger9Contract
    ? Ledger9CallResultPrivate<C, PCK & Contract.ProvableCircuitId<C>> | Ledger10CallResultPrivate<C, PCK & Contract.ProvableCircuitId<C>>
    : never;

/** The options of a circuit call. Generic code names an era: `Ledger9CallTxOptions<C, PCK>`. */
export type CallTxOptions<C extends AnyContract, PCK extends CircuitIdOf<C>> = C extends Ledger8Contract
  ? Ledger8CallTxOptions<C, PCK & Ledger8CircuitId<C>>
  : C extends Ledger9Contract
    ? Ledger9CallTxOptions<C, PCK & Contract.ProvableCircuitId<C>>
    : never;

/** The options of a circuit call without private state. Generic code names an era: `Ledger9CallTxOptionsBase<C, PCK>`. */
export type CallTxOptionsBase<C extends AnyContract, PCK extends CircuitIdOf<C>> = C extends Ledger8Contract
  ? Ledger8CallTxOptionsBase<C, PCK & Ledger8CircuitId<C>>
  : C extends Ledger9Contract
    ? Ledger9CallTxOptionsBase<C, PCK & Contract.ProvableCircuitId<C>>
    : never;

/** The options of a circuit call with a private state id. Generic code names an era: `Ledger9CallTxOptionsWithPrivateStateId<C, PCK>`. */
export type CallTxOptionsWithPrivateStateId<C extends AnyContract, PCK extends CircuitIdOf<C>> = C extends Ledger8Contract
  ? Ledger8CallTxOptionsWithPrivateStateId<C, PCK & Ledger8CircuitId<C>>
  : C extends Ledger9Contract
    ? Ledger9CallTxOptionsWithPrivateStateId<C, PCK & Contract.ProvableCircuitId<C>>
    : never;

/** The options of `deployContract`. Generic code names an era: `Ledger9DeployContractOptions<C>`. */
export type DeployContractOptions<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8DeployContractOptions<C>
  : C extends Ledger9Contract
    ? Ledger9DeployContractOptions<C>
    : never;

/** The options of `deployContract` without private state. Generic code names an era: `Ledger9DeployContractOptionsBase<C>`. */
export type DeployContractOptionsBase<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8DeployContractOptionsBase<C>
  : C extends Ledger9Contract
    ? Ledger9DeployContractOptionsBase<C>
    : never;

/** The options of `deployContract` with private state. Generic code names an era: `Ledger9DeployContractOptionsWithPrivateState<C>`. */
export type DeployContractOptionsWithPrivateState<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8DeployContractOptionsWithPrivateState<C>
  : C extends Ledger9Contract
    ? Ledger9DeployContractOptionsWithPrivateState<C>
    : never;

/** The options of `findDeployedContract`. Generic code names an era: `Ledger9FindDeployedContractOptions<C>`. */
export type FindDeployedContractOptions<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8FindDeployedContractOptions<C>
  : C extends Ledger9Contract
    ? Ledger9FindDeployedContractOptions<C>
    : never;

/** One call function per circuit. Generic code names an era: `Ledger9CircuitCallTxInterface<C>`. */
export type CircuitCallTxInterface<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8CircuitCallTxInterface<C>
  : C extends Ledger9Contract
    ? Ledger9CircuitCallTxInterface<C> | Ledger10CircuitCallTxInterface<C>
    : never;

/** One maintenance interface per circuit. Generic code names an era: `Ledger9CircuitMaintenanceTxInterfaces<C>`. */
export type CircuitMaintenanceTxInterfaces<C extends AnyContract> = C extends Ledger8Contract
  ? Ledger8CircuitMaintenanceTxInterfaces<C>
  : C extends Ledger9Contract
    ? Ledger9CircuitMaintenanceTxInterfaces<C> | Ledger10CircuitMaintenanceTxInterfaces<C>
    : never;

/** The providers a contract needs. Generic code names an era: `Ledger9ContractProviders<C, PCK>`. */
export type ContractProviders<C extends AnyContract, PCK extends CircuitIdOf<C> = CircuitIdOf<C>> = C extends Ledger8Contract
  ? Ledger8ContractProviders<C, PCK & Ledger8CircuitId<C>>
  : C extends Ledger9Contract
    ? ContainerContractProviders<C, PCK & Contract.ProvableCircuitId<C>>
    : never;
