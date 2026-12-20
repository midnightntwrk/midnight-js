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
import type { ProvableCircuitId } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import type { PrivateStateId } from '@midnightntwrk/midnight-js-types';
import { describe, expectTypeOf, it } from 'vitest';

import type { Ledger9CallOptionsWithArguments, Ledger9CallResult } from '../../call';
import type { Ledger9ContractProviders } from '../../contract-providers';
import type { Ledger8CallTxOptions } from '../../ledger8-contract';
import { submitCallTx } from '../../submit-call-tx';
import type { Ledger9TransactionContext } from '../../transaction';
import { createCallTxOptions, createCircuitCallTxInterface,type Ledger9CircuitCallTxInterface } from '../../tx-interfaces';
import type { Ledger9FinalizedCallTxData, Ledger10FinalizedCallTxData } from '../../tx-model';
import type { Ledger9CallTxOptions, Ledger9CallTxOptionsWithPrivateStateId } from '../../unproven-call-tx';
import type {
  CoinReceiver016Coin,
  CoinReceiver016Contract,
  Counter016Contract
} from '../ledger8-fixture-types';

// The current era's twin of `overloads.test-d.ts`'s ledger 8 assertions.
// compact-js's `CircuitParameters` unbrands the circuit id itself as of
// 3.0.0-rc.2 (midnightntwrk/midnight-sdk#402), so a branded id and a plain
// literal resolve to the same parameter tuple. These assertions hold both
// keyings to that, so a regression to `unknown[]` -- which is a real,
// non-empty array type, and so would keep `args` present on every circuit and
// accept any argument list -- fails here rather than reaching a consumer.
describe('Ledger9CallOptionsWithArguments', () => {
  it('carries the circuit\'s real parameter tuple', () => {
    // `CoinReceiver016Coin` is read off the generated circuit signature rather than restated,
    // so this cannot drift from the artifact.
    expectTypeOf<
      Ledger9CallOptionsWithArguments<CoinReceiver016Contract, 'receive_coin'>['args']
    >().toEqualTypeOf<[CoinReceiver016Coin]>();
  });

  it('omits args entirely for a LITERAL-keyed zero-argument circuit', () => {
    expectTypeOf<Ledger9CallOptionsWithArguments<Counter016Contract, 'increment'>>().not.toHaveProperty(
      'args'
    );
  });

  it('does not degrade a LITERAL-keyed parameter tuple to unknown[]', () => {
    expectTypeOf<
      Ledger9CallOptionsWithArguments<CoinReceiver016Contract, 'receive_coin'>['args']
    >().not.toEqualTypeOf<unknown[]>();
  });

  // The case real call sites produce. `getProvableCircuitIds()` is the producer real call sites
  // in this package go through -- compact-js also exports a `ProvableCircuitId(id)` smart
  // constructor that brands an id directly, so it is not the only one. `circuit()` consumes a
  // branded id, it does not hand one back. The literal-keyed assertions above cannot stand in
  // for this one: no brand ever enters their computation, so they pass whether or not the
  // branded lookup resolves.
  it('carries the real tuple for the BRANDED id that call sites produce', () => {
    type BrandedId = ProvableCircuitId<CoinReceiver016Contract, 'receive_coin'>;
    expectTypeOf<Ledger9CallOptionsWithArguments<CoinReceiver016Contract, BrandedId>['args']>()
      .toEqualTypeOf<[CoinReceiver016Coin]>();
  });

  // The zero-argument side of the same case, and the only assertion in this file that covers the
  // half of the failure mode the header states: `args` staying present on a circuit that takes
  // NONE. The literal-keyed omission assertion above cannot reach it -- no brand enters its
  // computation. Should the branded key resolve to `unknown[]` again, it does NOT extend `[]`,
  // so the conditional takes the wrong branch and this type gains a spurious REQUIRED `args`.
  it('omits args for a zero-argument circuit at the BRANDED id too', () => {
    type BrandedIncrementId = ProvableCircuitId<Counter016Contract, 'increment'>;
    expectTypeOf<Ledger9CallOptionsWithArguments<Counter016Contract, BrandedIncrementId>>().not.toHaveProperty('args');
  });
});

type ReceiveCoinBrandedId = ProvableCircuitId<CoinReceiver016Contract, 'receive_coin'>;

declare const compiledContract: CompiledContract.CompiledContract<CoinReceiver016Contract, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
declare const contractAddress: ContractAddress;
declare const brandedCircuitId: ReceiveCoinBrandedId;

// `createCallTxOptions` is the exported function `Ledger9CallOptionsWithArguments` only describes the
// shape of -- see F1 in the branch review. It is assented to separately because it is the
// published entry point a consumer actually calls: were its `args` parameter to widen while the
// return type kept the real tuple, it would accept any argument list and hand back a value
// TypeScript believed was checked.
//
// `CoinReceiver016Contract` is a ledger 8 artifact type, so it also fits the ledger 8 overload.
// `Parameters` reads the last overload, the ledger 9 one, and a call that matches no overload is
// reported at the call itself, not at the argument that failed.
describe('createCallTxOptions', () => {
  it('exposes the real tuple and rejects a wrongly-typed argument list for a branded id', () => {
    expectTypeOf<
      Parameters<typeof createCallTxOptions<CoinReceiver016Contract, ReceiveCoinBrandedId>>[5]
    >().toEqualTypeOf<[CoinReceiver016Coin]>();

    // @ts-expect-error -- a branded id must reject a wrongly-typed argument list, not accept unknown[]
    createCallTxOptions<CoinReceiver016Contract, ReceiveCoinBrandedId>(
      compiledContract,
      brandedCircuitId,
      contractAddress,
      undefined,
      undefined,
      [1, 2, 3]
    );
  });
});

declare const counter016Contract: Counter016Contract;
declare const coinReceiver016Contract: CoinReceiver016Contract;
declare const coin016: CoinReceiver016Coin;

describe('createCallTxOptions for a ledger 8 contract', () => {
  it('returns ledger 8 options for a circuit without arguments', () => {
    expectTypeOf(
      createCallTxOptions(counter016Contract, 'increment', contractAddress, undefined, undefined, [])
    ).toEqualTypeOf<Ledger8CallTxOptions<Counter016Contract, 'increment'>>();
  });

  it("returns ledger 8 options carrying the circuit's real argument tuple", () => {
    expectTypeOf(
      createCallTxOptions(coinReceiver016Contract, 'receive_coin', contractAddress, undefined, undefined, [coin016])
    ).toEqualTypeOf<Ledger8CallTxOptions<CoinReceiver016Contract, 'receive_coin'>>();
  });

  it('refuses a circuit id the ledger 8 contract does not declare', () => {
    // @ts-expect-error - `decrement` is not a circuit of the counter contract
    createCallTxOptions(counter016Contract, 'decrement', contractAddress, undefined, undefined, []);
  });

  it('refuses a wrongly-typed argument list', () => {
    // @ts-expect-error - `receive_coin` takes one coin, not numbers
    createCallTxOptions(coinReceiver016Contract, 'receive_coin', contractAddress, undefined, undefined, [1, 2, 3]);
  });
});

// Both fixtures declare one circuit each, so on them the chosen circuit and the union of all circuits
// are the same type. This contract joins the two to tell them apart.
type TwoCircuit016Contract = Omit<Counter016Contract, 'circuits' | 'impureCircuits' | 'provableCircuits'> & {
  circuits: Counter016Contract['circuits'] & CoinReceiver016Contract['circuits'];
  impureCircuits: Counter016Contract['impureCircuits'] & CoinReceiver016Contract['impureCircuits'];
  provableCircuits: Counter016Contract['provableCircuits'] & CoinReceiver016Contract['provableCircuits'];
};

declare const twoCircuit016Contract: TwoCircuit016Contract;

describe('createCallTxOptions for a ledger 8 contract with two circuits', () => {
  it('returns options for the chosen circuit, not for every circuit', () => {
    expectTypeOf(
      createCallTxOptions(twoCircuit016Contract, 'increment', contractAddress, undefined, undefined, [])
    ).toEqualTypeOf<Ledger8CallTxOptions<TwoCircuit016Contract, 'increment'>>();
    expectTypeOf(
      createCallTxOptions(twoCircuit016Contract, 'receive_coin', contractAddress, undefined, undefined, [coin016])
    ).toEqualTypeOf<Ledger8CallTxOptions<TwoCircuit016Contract, 'receive_coin'>>();
  });

  it("refuses another circuit's argument list", () => {
    // @ts-expect-error - `increment` takes no arguments; the coin belongs to `receive_coin`
    createCallTxOptions(twoCircuit016Contract, 'increment', contractAddress, undefined, undefined, [coin016]);
  });
});

declare const providers: Ledger9ContractProviders<CoinReceiver016Contract>;
declare const privateStateId: PrivateStateId;
declare const coin: CoinReceiver016Coin;
declare const transactionContext: Ledger9TransactionContext<CoinReceiver016Contract, ReceiveCoinBrandedId>;

// `createCircuitCallTxInterface` is the one changed production path with no test of its own. Its
// explicit type arguments and both `as` casts are ASSERTIONS -- a wrong one compiles -- and the
// runtime tests mock `submitCallTx` and check only that arguments are passed through, so nothing
// else pins the types the options reach it at. These assertions replicate both overloads of the call it
// makes, at the branded id a real call site carries.
describe('createCircuitCallTxInterface', () => {
  it('hands submitCallTx options carrying the circuit\'s real argument tuple', () => {
    const callOptions = createCallTxOptions<CoinReceiver016Contract, ReceiveCoinBrandedId>(
      compiledContract,
      brandedCircuitId,
      contractAddress,
      privateStateId,
      undefined,
      [coin]
    );

    expectTypeOf(callOptions).toEqualTypeOf<Ledger9CallTxOptions<CoinReceiver016Contract, ReceiveCoinBrandedId>>();
    expectTypeOf<Ledger9CallTxOptions<CoinReceiver016Contract, ReceiveCoinBrandedId>['args']>().toEqualTypeOf<
      [CoinReceiver016Coin]
    >();
  });

  it('resolves both submitCallTx overloads to the results the interface promises', () => {
    const callOptions = createCallTxOptions<CoinReceiver016Contract, ReceiveCoinBrandedId>(
      compiledContract,
      brandedCircuitId,
      contractAddress,
      privateStateId,
      undefined,
      [coin]
    );
    const scopedOptions = callOptions as Ledger9CallTxOptionsWithPrivateStateId<
      CoinReceiver016Contract,
      ReceiveCoinBrandedId
    >;

    expectTypeOf(submitCallTx(providers, scopedOptions)).toEqualTypeOf<
      Promise<
        Ledger9FinalizedCallTxData<CoinReceiver016Contract, ReceiveCoinBrandedId> |
        Ledger10FinalizedCallTxData<CoinReceiver016Contract, ReceiveCoinBrandedId>
      >
    >();
    expectTypeOf(submitCallTx(providers, scopedOptions, transactionContext)).toEqualTypeOf<
      Promise<Ledger9CallResult<CoinReceiver016Contract, ReceiveCoinBrandedId>>
    >();
  });

  it('exposes the interface type it claims, not a widened one', () => {
    expectTypeOf(
      createCircuitCallTxInterface(providers, compiledContract, contractAddress, privateStateId)
    ).toEqualTypeOf<Ledger9CircuitCallTxInterface<CoinReceiver016Contract>>();
  });
});
