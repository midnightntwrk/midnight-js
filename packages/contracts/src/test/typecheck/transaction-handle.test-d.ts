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
import type { AnyProvableCircuitId, FinalizedTx, LedgerTransaction, UnprovenTx } from '@midnightntwrk/midnight-js-types';
import { describe, expectTypeOf, it } from 'vitest';

import type {
  FinalizedCallTxData,
  FinalizedDeployTxData,
  Ledger8CallResultPrivate,
  Ledger8CircuitId,
  Ledger8Contract,
  Ledger8FinalizedCallTxData,
  Ledger8UnsubmittedDeployTxData,
  Ledger9UnsubmittedCallTxData,
  Ledger9UnsubmittedDeployTxData,
  Ledger9UnsubmittedTxData,
  SubmitTxOptions,
  UnsubmittedCallTxData} from '../../index';

type AnyLedger8CircuitId = Ledger8CircuitId<Ledger8Contract>;

describe('every transaction the contracts barrel publishes is a handle', () => {
  it('carries the unproven transaction of a v9 build as a v9 handle', () => {
    expectTypeOf<Ledger9UnsubmittedTxData['unprovenTx']>().toEqualTypeOf<LedgerTransaction<'Unproven', 'v9'>>();
    // A ledger 9 CALL follows the head across the ledger 10 fork (#1872), so its handle spans both
    // post-fork eras even though the result's own `era` stays `'v9'`. The deploy below does not:
    // a ledger 9 deploy is refused outright on a ledger 10 head.
    expectTypeOf<
      Ledger9UnsubmittedCallTxData<Contract.Any, AnyProvableCircuitId>['private']['unprovenTx']
    >().toEqualTypeOf<LedgerTransaction<'Unproven', 'v9' | 'v10'>>();
    // The flat name spans both post-fork eras, so its handle does too.
    expectTypeOf<UnsubmittedCallTxData<Contract.Any, AnyProvableCircuitId>['private']['unprovenTx']>().toEqualTypeOf<
      LedgerTransaction<'Unproven', 'v9' | 'v10'> | LedgerTransaction<'Unproven', 'v10'>
    >();
    expectTypeOf<Ledger9UnsubmittedDeployTxData<Contract.Any>['private']['unprovenTx']>().toEqualTypeOf<
      LedgerTransaction<'Unproven', 'v9'>
    >();
  });

  it('carries the unproven transaction of a ledger 8 deploy as a v8 handle', () => {
    expectTypeOf<Ledger8UnsubmittedDeployTxData<Ledger8Contract>['private']['unprovenTx']>().toEqualTypeOf<
      LedgerTransaction<'Unproven', 'v8'>
    >();
  });

  it('takes an unproven transaction of any era to submit', () => {
    expectTypeOf<SubmitTxOptions<AnyProvableCircuitId>['unprovenTx']>().toEqualTypeOf<UnprovenTx>();
  });

  it('carries the ledger 8 call result as an UnprovenTx and no transaction bytes', () => {
    expectTypeOf<Ledger8CallResultPrivate<Ledger8Contract, AnyLedger8CircuitId>['unprovenTx']>().toEqualTypeOf<UnprovenTx>();
    expectTypeOf<Ledger8CallResultPrivate<Ledger8Contract, AnyLedger8CircuitId>>().not.toHaveProperty('txBytes');
  });

  it('carries the finalized record as a FinalizedTx of the record era', () => {
    // A ledger 9 call's record follows the HEAD across the ledger 10 fork (#1872), so its own
    // member already spans both post-fork eras rather than being v9 alone.
    expectTypeOf<FinalizedCallTxData<Contract.Any, AnyProvableCircuitId>['public']['tx']>().toEqualTypeOf<
      LedgerTransaction<'Finalized', 'v9'> | LedgerTransaction<'Finalized', 'v10'>
    >();
    expectTypeOf<FinalizedDeployTxData<Contract.Any>['public']['tx']>().toExtend<FinalizedTx>();
    // One member per era the head can be on: a ledger 8 call is recorded by whichever ledger
    // finalized it, so this union widens as the vocabulary does.
    expectTypeOf<Ledger8FinalizedCallTxData<Ledger8Contract, AnyLedger8CircuitId>['public']['tx']>().toEqualTypeOf<
      LedgerTransaction<'Finalized', 'v8'> | LedgerTransaction<'Finalized', 'v9'> | LedgerTransaction<'Finalized', 'v10'>
    >();
  });
});
