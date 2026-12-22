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

import type { Ledger8SigningKey } from '@midnightntwrk/midnight-js-protocol';
import type { EncPublicKey } from '@midnightntwrk/midnight-js-protocol/v9';
import type { CompiledContract, ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import type { Contract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import type {
  CoinPublicKey,
  ContractAddress,
  ContractModuleProvider,
  LogEvent,
  SigningKey
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { ContractModuleProvider as ContractModuleProvider10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import type { CurrentLedgerEra, LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import type { FinalizedTxRead, PrivateStateId, SerializedContractState, UnprovenTx, VerifierKey } from '@midnightntwrk/midnight-js-types';
import { describe, expectTypeOf, it } from 'vitest';

// The current-era twin of the ledger 8 fixture. Imported TYPE-ONLY from the artifact's own
// generated `index.d.ts`, so the current-era side of every assertion below is the real compiler's
// view of real generated code rather than a restatement of it. The ledger 8 side is imported
// the same way, from the declarations `compactc` 0.31.1 emitted beside the module the runtime test
// loads (see `../ledger8-fixture-types.ts`).
//
// The twin is a `0.18.0-rc.1` artifact while the installed runtime is `0.23.0` -- it was not
// regenerated when the repo bumped. That does not weaken these assertions: the generated
// `Contract` class declaration is IDENTICAL across the two (same four members, same async
// `initialState`), so the shape they discriminate on is the current era's. If the twin is ever
// regenerated, the identifiers named `Twin018*` should be renamed with it.
import type { Contract as Twin018Contract } from '../../../../../testkit-js/testkit-js/src/fixtures/hf/twin-contract/compiled/contract/index.js';
import type { Ledger9CallResult } from '../../call';
import type { Ledger9ContractProviders, Ledger10ContractProviders } from '../../contract-providers';
import {
  deployContract,
  type Ledger9DeployContractOptionsWithPrivateState,
  type Ledger9DeployedContract,
  type Ledger10DeployedContract
} from '../../deploy-contract';
import type {
  AnyFinalizedCallTxData,
  AnySubmittedCallTx,
  ContractProviders,
  DeployedContract,
  FinalizedMaintenanceTxData,
  FoundContract
} from '../../era-aliases';
import { isLedger8Result } from '../../era-results';
import {
  findDeployedContract,
  type Ledger9FindDeployedContractOptionsBase,
  type Ledger9FindDeployedContractOptionsStorePrivateState,
  type Ledger9FoundContract,
  type Ledger10FoundContract
} from '../../find-deployed-contract';
import {
  createCircuitMaintenanceTxInterface,
  createCircuitMaintenanceTxInterfaces,
  createContractMaintenanceTxInterface,
  submitInsertVerifierKeyTx,
  submitRemoveVerifierKeyTx,
  submitReplaceAuthorityTx
} from '../../governance';
import { ScopeEra } from '../../internal/transaction';
import {
  type AnyLedger8CallTxOptions,
  type Ledger8CallResultPrivate,
  type Ledger8CallTxOptionsBase,
  type Ledger8CallTxOptionsWithPrivateStateId,
  type Ledger8CallTxTarget,
  type Ledger8Circuit,
  type Ledger8CircuitCallTxInterface,
  type Ledger8CircuitId,
  type Ledger8CircuitMaintenanceTxInterfaces,
  type Ledger8CircuitParameters,
  type Ledger8CircuitResult,
  type Ledger8Contract,
  type Ledger8ContractCall,
  type Ledger8ContractProviders,
  type Ledger8DeployContractOptions,
  type Ledger8DeployContractOptionsBase,
  type Ledger8DeployContractOptionsWithPrivateState,
  type Ledger8DeployedContract,
  type Ledger8FinalizedCallTxData,
  type Ledger8FinalizedMaintenanceTxData,
  type Ledger8FindDeployedContractOptions,
  type Ledger8FoundContract,
  type Ledger8InitialStateResult,
  type Ledger8SubmittedCallTx,
  type Ledger8UnsubmittedCallTxData,
  type Ledger8Witness,
  type NEITHER_ERA_CONTRACT_MESSAGE,
  type NeitherContractShape,
  type NeitherEraContractOptions
} from '../../ledger8-contract';
import { type Ledger9SubmitCallTxProviders, type Ledger10SubmitCallTxProviders, submitCallTx, submitCallTxAsync } from '../../submit-call-tx';
import type { Ledger9SubmitTxProviders, Ledger10SubmitTxProviders } from '../../submit-tx';
import {
  type Ledger8TransactionContext,
  type Ledger9TransactionContext,
  withContractScopedTransaction,
  withLedger8ContractScopedTransaction
} from '../../transaction';
import { createCircuitCallTxInterface,type Ledger9CircuitCallTxInterface } from '../../tx-interfaces';
import type {
  FoundDeployTxPublicData,
  Ledger8FoundDeployTxPublicData,
  Ledger9FinalizedCallTxData,
  Ledger9FinalizedDeployTxPublicData,
  Ledger9FinalizedMaintenanceTxData,
  Ledger9FoundDeployTxPublicData,
  Ledger9SubmittedCallTx,
  Ledger10FinalizedCallTxData,
  Ledger10FinalizedMaintenanceTxData,
  Ledger10SubmittedCallTx
} from '../../tx-model';
import { createUnprovenCallTx, type Ledger9CallTxOptions, type Ledger9CallTxOptionsBase, type Ledger9CallTxOptionsWithPrivateStateId } from '../../unproven-call-tx';
import type {
  CoinReceiver016Coin,
  CoinReceiver016Contract,
  Counter016Contract,
  Counter016PrivateState,
  PrivateCounter016Contract,
  PrivateCounter016PrivateState,
  PrivateCounter016Witness
} from '../ledger8-fixture-types';

// These are compile-level tests: the property under test is that this file type-checks (or, for
// the `@ts-expect-error` cases, that it does NOT type-check without the suppressed error). They
// are verified by vitest's typecheck pass for this package, enabled in `vitest.config.ts`, which
// surfaces `tsc` diagnostics against this file as test failures; a plain `yarn test` runs them,
// and the root `typecheck:tests` script is a second gate over the same file. Running these bodies
// at runtime is incidental — `expectTypeOf(...)` performs no runtime assertion.
//
// The ledger 8 ("0.16") side of every assertion is the hand-written family in
// `../../ledger8-contract.ts`, checked here against the fixtures' own generated declarations
// through `../ledger8-fixture-types.ts`. So these assertions prove two things: that the OVERLOADS
// discriminate the two eras, and that the family accepts a real artifact at all.
// `../ledger8-contract.test.ts` remains the other half — it proves the runtime facts no
// declaration file states, such as which members the constructor installs and that none is async.

type Twin018PrivateState = { readonly round: bigint };
type Twin018 = Twin018Contract<Twin018PrivateState>;

declare const contractAddress: ContractAddress;

// Ledger 8 ("0.16") call-site material.
declare const providers016: Ledger8ContractProviders<Counter016Contract, 'increment'>;
declare const ledger8Scope: Ledger8TransactionContext<Counter016Contract, 'increment'>;
declare const options016: Ledger8CallTxOptionsBase<Counter016Contract, 'increment'>;
declare const options016WithPrivateStateId: Ledger8CallTxOptionsWithPrivateStateId<Counter016Contract, 'increment'>;
declare const contract016: Counter016Contract;
declare const counter016PrivateState: Counter016PrivateState;

// The ARGUMENT-TAKING ledger 8 fixture, which is what makes the family's contravariance
// testable at all.
declare const providersCoin: Ledger8ContractProviders<CoinReceiver016Contract, 'receive_coin'>;
declare const optionsCoin: Ledger8CallTxOptionsBase<CoinReceiver016Contract, 'receive_coin'>;

// Current-era call-site material, typed off the real generated declaration file.
declare const providers018: Ledger9ContractProviders<Twin018, 'increment'>;
declare const containerProviders: ContractProviders<Twin018>;
declare const ledger10Providers: Ledger10ContractProviders<Twin018, 'increment'>;
declare const currentCallTx: Ledger9FoundContract<Twin018>['callTx']['increment'];
declare const ledger8CallTx: Ledger8FoundContract<Counter016Contract>['callTx']['increment'];
declare const options018: Ledger9CallTxOptionsWithPrivateStateId<Twin018, 'increment'>;
declare const compiledContract018: CompiledContract.CompiledContract<Twin018, Twin018PrivateState>;
declare const contract018: Twin018;

// An object matching NEITHER era: not a container, not a ledger 8 instance.
declare const neitherShapeContract: { readonly nonsense: true };

// Signing-key material for the two eras. They are DIFFERENT SHAPES -- the ledger 8 runtime's key is
// a bare string, the current era's a `{ tag, value }` record -- which is the only reason the
// ledger 8 overloads can be pinned to one of them at all.
declare const ledger8SigningKey: Ledger8SigningKey;
declare const currentSigningKey: SigningKey;

// A ledger 8 contract whose circuit is NOT tuple-shaped, so `Ledger8CircuitParameters`
// cannot destructure a leading context off it. Real 0.16 codegen never emits this; the type
// family must still not claim such a circuit takes no arguments.
type NotTupleShapedCircuits = { readonly odd: (...args: never[]) => Ledger8CircuitResult };
type NotTupleShaped = Ledger8Contract & { readonly impureCircuits: NotTupleShapedCircuits };

describe('cross-contract module providers', () => {
  it('binds each provider set to the matching Compact runtime', () => {
    expectTypeOf(providers018.contractModuleProvider).toEqualTypeOf<ContractModuleProvider | undefined>();
    expectTypeOf(ledger10Providers.contractModuleProvider).toEqualTypeOf<ContractModuleProvider10 | undefined>();
    expectTypeOf(ledger10Providers).not.toExtend<typeof providers018>();
    expectTypeOf(providers018).not.toExtend<typeof ledger10Providers>();
  });

  it('accepts the ledger 10 provider set throughout the contract lifecycle', () => {
    const options = { compiledContract: compiledContract018, privateStateId: 'counter', initialPrivateState: { round: 0n } };
    void deployContract(ledger10Providers, options);
    void findDeployedContract(ledger10Providers, { ...options, contractAddress });
    const calls = createCircuitCallTxInterface(ledger10Providers, compiledContract018, contractAddress, 'counter');
    expectTypeOf(calls.increment()).resolves.toEqualTypeOf<
      Ledger9FinalizedCallTxData<Twin018, 'increment'> | Ledger10FinalizedCallTxData<Twin018, 'increment'>
    >();
    void createUnprovenCallTx(ledger10Providers, options018);
    void submitCallTx(ledger10Providers, options018);
    void submitCallTxAsync(ledger10Providers, options018);
  });
});

describe('the ledger 8 contract type family pins the real 0.16 artifact shape', () => {
  it('accepts a REAL generated ledger 8 contract, which is what #1312 found it did not', () => {
    // The regression test for #1312, and the one assertion the earlier fixture could not make.
    // `Counter016Contract` used to be hand-written in terms of `Ledger8CircuitContext`, so it
    // agreed with the family whatever the family said. It is now the `Contract` class `compactc`
    // 0.31.1 declared, which names the ledger 8 runtime's own `CircuitContext` and knows nothing
    // about this family -- so this fails the moment the two drift apart.
    //
    // They had drifted. The CAUSE was reusing the descriptive, `unknown`-membered
    // `Ledger8CircuitContext` in the circuit's contravariant parameter position, where the
    // assignability runs the other way; the missing `costModel` is merely the first error `tsc`
    // prints, and adding it alone just moves the failure on to `currentZswapLocalState`. Either
    // way no real artifact satisfied `Ledger8Contract` and every ledger 8 overload was unreachable.
    expectTypeOf<Counter016Contract>().toMatchTypeOf<Ledger8Contract<Counter016PrivateState>>();
    expectTypeOf<CoinReceiver016Contract>().toMatchTypeOf<Ledger8Contract>();
    expectTypeOf<Counter016Contract['impureCircuits']['increment']>().toMatchTypeOf<Ledger8Circuit>();
  });

  it('reads the fixture through the LEDGER 8 runtime, so the assertions above cannot go vacuous', () => {
    // The guard on the guard. `skipLibCheck` is on, so if `compact-runtime-ledger8` ever stops
    // resolving from inside the committed declaration -- dropped, renamed, or compiled from a
    // context that cannot see it -- every circuit signature in it degrades to `any`, and `any`
    // satisfies `Ledger8Contract` trivially. The assertions above would then pass while proving
    // nothing, with no diagnostic anywhere. `ledger8-contract.test.ts` pins the SPELLING of the
    // specifier on the committed bytes; this pins that it actually resolved to something.
    expectTypeOf<Parameters<Counter016Contract['impureCircuits']['increment']>[0]>().not.toBeAny();
    expectTypeOf<Parameters<CoinReceiver016Contract['impureCircuits']['receive_coin']>[1]>().not.toBeAny();
  });

  it('reads the fixture circuit ids off the family rather than off the fixture declaration', () => {
    expectTypeOf<Ledger8CircuitId<Counter016Contract>>().toEqualTypeOf<'increment'>();
  });

  it('reports the circuit arguments a CALLER supplies, with the framework-built context stripped', () => {
    // The fixture's `increment` takes only the context, so the caller supplies nothing. If this
    // ever reported the context itself, callers would be obliged to construct a live value of the
    // previous runtime.
    expectTypeOf<Ledger8CircuitParameters<Counter016Contract, 'increment'>>().toEqualTypeOf<[]>();
  });

  it('keeps the era top type INHABITABLE, so its args are a real tuple and not never', () => {
    // The regression test for a whole class of mistake. `Ledger8CircuitParameters` destructures
    // `Parameters<T>` as `[Ledger8CircuitContext, ...infer A]`, and a bare `(...args: never[])`
    // circuit is not tuple-shaped, so that pattern matched nothing and `A` never bound: every
    // `args` on the era TOP type silently became `never`, making `AnyLedger8CallTxOptions`
    // impossible to satisfy or to read inside the widened implementation signatures. Concrete
    // contracts were unaffected, which is exactly why it needed asserting here.
    //
    // The tuple shape comes from the explicit leading CONTEXT, not from the width of the argument
    // tail; the tail must stay `never[]`. See {@link OverloadTyping} for why, and the
    // argument-taking fixture's describe block below for the assertion that holds it.
    expectTypeOf<Ledger8CircuitParameters<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>>().toEqualTypeOf<never[]>();
    expectTypeOf<AnyLedger8CallTxOptions['args']>().toEqualTypeOf<never[]>();
    expectTypeOf<AnyLedger8CallTxOptions['args']>().not.toBeNever();

    // And the no-match branch is `never[]`, not `never`. `never` satisfies `extends []`, so a
    // circuit whose parameters are not tuple-shaped would be reported as taking NO arguments --
    // silently wrong in the one direction a caller cannot detect. `never[]` keeps `args` required
    // and uninhabitable, so the mismatch surfaces.
    expectTypeOf<Ledger8CircuitParameters<NotTupleShaped, 'odd'>>().toEqualTypeOf<never[]>();
    expectTypeOf<Ledger8CallTxOptionsBase<NotTupleShaped, 'odd'>>().toHaveProperty('args');
  });

  it('rejects a current-era contract instance', () => {
    // The near-miss guard. Deliberately reason-BLIND: a bare `@ts-expect-error` is satisfied by any
    // error at all, so on its own it says only that the two eras do not mix. The assertion that
    // isolates WHICH reason fires is the next one; this one exists to pin the whole-contract case.
    // @ts-expect-error - a current-era contract is not a ledger 8 one
    const notLedger8Era: Ledger8Contract = contract018;
    // `void`, not an `expectTypeOf` against its own annotation: that would assert nothing and read
    // as coverage. The directive above is the assertion.
    void notLedger8Era;
  });

  it('rejects a current-era circuit on the CONTEXT alone, with sync/async taken out of play', () => {
    // What the `@ts-expect-error` guards above cannot say. Both of them pass if ANY reason rejects,
    // and the sync/async split alone is enough -- so dropping the leading context from
    // `Ledger8Circuit` entirely would leave both of them green and the contravariance guard gone.
    //
    // This circuit returns a PLAIN OBJECT satisfying `Ledger8CircuitResult`, so the sync/async
    // discriminator cannot fire and the context is the only thing left that can reject it. The
    // current runtime's `CircuitContext` requires seven members; `Ledger8CircuitContextArgument`
    // names the ledger 8 runtime's four, of which only `costModel` is shared, so six required
    // members are absent and the contravariant parameter check fails.
    type CurrentEraContext = Parameters<Twin018['impureCircuits']['increment']>[0];
    type SyncCurrentEraCircuit = (context: CurrentEraContext) => Ledger8CircuitResult;
    expectTypeOf<SyncCurrentEraCircuit>().not.toMatchTypeOf<Ledger8Circuit>();

    // ...and the mirror, on a real LEDGER 8 circuit reduced to the same shape, so the context is
    // again the only thing that can differ. It must still be ACCEPTED.
    type Ledger8EraContext = Parameters<Counter016Contract['impureCircuits']['increment']>[0];
    type SyncLedger8EraCircuit = (context: Ledger8EraContext) => Ledger8CircuitResult;
    expectTypeOf<SyncLedger8EraCircuit>().toMatchTypeOf<Ledger8Circuit>();
  });

  it('rejects the async results the current era returns, independently of any context mismatch', () => {
    // The sync/async discriminator on its own, read off the REAL current-era declaration file: a
    // `Promise` has none of the members the ledger 8 result types declare, in either position.
    expectTypeOf<ReturnType<Twin018['impureCircuits']['increment']>>().not.toMatchTypeOf<Ledger8CircuitResult>();
    expectTypeOf<ReturnType<Twin018['initialState']>>().not.toMatchTypeOf<Ledger8InitialStateResult>();

    // ...and the mirror, so the split is pinned in BOTH directions rather than only the one the
    // near-miss guard happens to exercise: a plain ledger 8 result is not a `Promise` either.
    expectTypeOf<Ledger8CircuitResult>().not.toMatchTypeOf<ReturnType<Twin018['impureCircuits']['increment']>>();
    expectTypeOf<Ledger8InitialStateResult>().not.toMatchTypeOf<ReturnType<Twin018['initialState']>>();
  });

  it('is accepted BY the current era since compact-js 3.0.0, which does not weaken era dispatch', () => {
    // compact-js 3.0.0-rc.0 made `Contract` deliberately era-agnostic -- `Awaitable<A> = A | Promise<A>`
    // and `CircuitContext = any` -- so a ledger 8 contract now satisfies `Contract.Any`. Before
    // that bump this assignment was a type error, and this test asserted the two shapes were
    // mutually exclusive.
    //
    // Nothing in this package depended on that exclusivity. Era selection is a RUNTIME decision:
    // `resolveArtifactEra` (`../../internal/era.ts`) reads the artifact's shape and the
    // compact-runtime version its own artifacts declare, and it is what catches a current-era
    // contract passed raw with its `async` erased. `era-dispatch.test.ts` and
    // `era-dispatch-ledger8.test.ts` cover that behaviour.
    //
    // Pinned as a positive assertion so that a future compact-js reverting to era-specific
    // contract types fails here loudly rather than silently restoring an assumption this file
    // no longer makes. The four assertions above still pin the directional split.
    expectTypeOf<Counter016Contract>().toMatchTypeOf<Contract.Any>();
  });
});

describe('an argument-taking ledger 8 contract works, not just a zero-argument one', () => {
  // `counter-016`'s circuit takes only the framework-built context, so every assertion above
  // exercises `Ledger8CircuitParameters` at the empty tuple. `coin-receiver-016` is a real
  // ledger 8 artifact whose `receive_coin` takes one argument after the context (its own arity
  // guard is `args_1.length !== 2`), and these four assertions are what a zero-argument fixture
  // could never have caught: with `Ledger8Circuit`'s tail widened to `unknown[]`, contravariance
  // put this contract OUTSIDE `Ledger8Contract` altogether, so `submitCallTx` silently fell through
  // to the current-era overloads and the ledger 8 overload did not apply to it at all.
  it('satisfies the ledger 8 family through the family own machinery', () => {
    expectTypeOf<Ledger8CircuitId<CoinReceiver016Contract>>().toEqualTypeOf<'receive_coin'>();
  });

  it('reports a NON-EMPTY caller argument tuple, with the framework-built context stripped', () => {
    // `CoinReceiver016Coin` is itself `Parameters<...>[1]`, so this compares a slice of the tuple
    // against the tuple: it proves exactly one leading element was stripped, and nothing about the
    // coin's shape.
    expectTypeOf<Ledger8CircuitParameters<CoinReceiver016Contract, 'receive_coin'>>().toEqualTypeOf<[coin: CoinReceiver016Coin]>();

    // So pin the shape separately. A restatement is legitimate here precisely because it is NOT
    // derived: `ledger8-contract.test.ts` pins the same three names and their byte widths against
    // the generated JavaScript, so the two generated files are cross-checked rather than trusted.
    expectTypeOf<CoinReceiver016Coin>().toEqualTypeOf<{ nonce: Uint8Array; color: Uint8Array; value: bigint }>();
  });

  it('carries args on its options, unlike the zero-argument fixture', () => {
    expectTypeOf<Ledger8CallTxOptionsBase<CoinReceiver016Contract, 'receive_coin'>>().toHaveProperty('args');
    expectTypeOf<Ledger8CallTxOptionsBase<CoinReceiver016Contract, 'receive_coin'>['args']>().toEqualTypeOf<
      [coin: CoinReceiver016Coin]
    >();
  });

  it('accepts additional recipient mappings on ledger 8 call options, typed as the current era types them', () => {
    expectTypeOf<Ledger8CallTxOptionsBase<CoinReceiver016Contract, 'receive_coin'>>()
      .toHaveProperty('additionalCoinEncPublicKeyMappings')
      .toEqualTypeOf<ReadonlyMap<CoinPublicKey, EncPublicKey> | undefined>();
    expectTypeOf<Ledger8CallTxOptionsBase<Counter016Contract, 'increment'>>().toHaveProperty(
      'additionalCoinEncPublicKeyMappings'
    );
    expectTypeOf<AnyLedger8CallTxOptions>().toHaveProperty('additionalCoinEncPublicKeyMappings');
  });

  it('RESOLVES to the ledger 8 overload, which is the assertion the unknown[] tail failed', () => {
    // The load-bearing one. Compiling is not the property under test: an argument-taking contract
    // that fell out of `Ledger8Contract` would still have compiled here by matching a current-era
    // overload, or failed for a reason that says nothing about eras. Only the resolved return type shows
    // that the ledger 8 overload was selected.
    expectTypeOf(submitCallTx(providersCoin, optionsCoin)).toEqualTypeOf<
      Promise<Ledger8FinalizedCallTxData<CoinReceiver016Contract, 'receive_coin'>>
    >();
    expectTypeOf(submitCallTxAsync(providersCoin, optionsCoin)).toEqualTypeOf<
      Promise<Ledger8SubmittedCallTx<CoinReceiver016Contract, 'receive_coin'>>
    >();
  });
});

describe('every result names the pipeline that produced it', () => {
  // The fact a caller cannot get anywhere else. `public.era` and
  // `deployTxData.public.era` answer a DIFFERENT question -- which ledger recorded
  // the transaction -- and after the fork they disagree with this one: a
  // ledger 8 call is recorded as a keep-state transaction tagged `'v9'`
  // while every object in its result comes from `onchain-runtime-v3`. A caller
  // branching on the record reaches for the wrong module.

  type EitherEraCall =
    | Ledger9FinalizedCallTxData<Twin018, 'increment'>
    | Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>;

  it('tags both eras at the same path, with that era own literal', () => {
    expectTypeOf<Ledger9FinalizedCallTxData<Twin018, 'increment'>['era']>().toEqualTypeOf<'v9'>();
    expectTypeOf<
      Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['era']
    >().toEqualTypeOf<'v8'>();
    // Both literals belong to the ONE vocabulary the dispatch already resolves, which the
    // current era is the newest member of rather than the whole of.
    expectTypeOf<CurrentLedgerEra>().toExtend<LedgerEra>();
    expectTypeOf<'v8' | 'v9' | 'v10'>().toEqualTypeOf<LedgerEra>();
  });

  it('DISCRIMINATES: a union of the two eras narrows on `era` alone', () => {
    // The property under test. Declaring `era: LedgerEra` on both variants would
    // satisfy every assertion above and narrow nothing.
    const narrow = (result: EitherEraCall): Ledger8CallResultPrivate<Counter016Contract, 'increment'> | undefined =>
      result.era === 'v8' ? result.private : undefined;

    expectTypeOf(narrow).parameter(0).toEqualTypeOf<EitherEraCall>();
    expectTypeOf(narrow).returns.toEqualTypeOf<Ledger8CallResultPrivate<Counter016Contract, 'increment'> | undefined>();
  });

  it('publishes a union per result surface, and a guard that narrows it', () => {
    // Without these a caller can RECEIVE either era and still not declare a
    // parameter that accepts both: the overloads select a type by inference,
    // and inference does not let anyone NAME the union. The widest
    // instantiation is the one a shared handler wants -- telemetry, retry, a
    // queue consumer -- which is why these are the published form rather than
    // a four-parameter generic nobody would write.
    // The LEDGER 8 variant is pinned by strict equality: it is published
    // unmodified, so anything that moves it moves this.
    expectTypeOf<Extract<AnyFinalizedCallTxData, { era: 'v8' }>>().toEqualTypeOf<
      Ledger8FinalizedCallTxData<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>
    >();
    expectTypeOf<Extract<AnySubmittedCallTx, { era: 'v8' }>>().toEqualTypeOf<
      Ledger8SubmittedCallTx<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>
    >();

    // The CURRENT variant is the widest instantiation with its two `any` members
    // restated as `unknown` (see below), so strict equality against the raw
    // instantiation would pin the `any` back in. What has to hold instead is
    // that it is the current era's variant and carries that variant's members.
    type CurrentFinalized = Exclude<AnyFinalizedCallTxData, { era: 'v8' }>;
    expectTypeOf<CurrentFinalized['era']>().toEqualTypeOf<'v9' | 'v10'>();
    expectTypeOf<CurrentFinalized['public']['logEvents']>().toEqualTypeOf<readonly LogEvent[]>();
    expectTypeOf<CurrentFinalized['circuitId']>().toEqualTypeOf<Contract.ProvableCircuitId<Contract.Any>>();

    // The guard narrows by `era`, on any union whose members carry the tag -- not
    // only on the published ones above. Stated against the NARROW union a
    // caller with concrete contract types would build, because that is the
    // case a widest-instantiation-only guard would fail to serve.
    const narrow = (result: EitherEraCall): Ledger8CallResultPrivate<Counter016Contract, 'increment'> | undefined =>
      isLedger8Result(result) ? result.private : undefined;
    expectTypeOf(narrow).returns.toEqualTypeOf<Ledger8CallResultPrivate<Counter016Contract, 'increment'> | undefined>();

    // And it narrows the OTHER way too: the else branch is the current era's
    // variant, so a member only that variant carries is reachable there.
    const narrowCurrent = (result: EitherEraCall): readonly LogEvent[] | undefined =>
      isLedger8Result(result) ? undefined : result.public.logEvents;
    expectTypeOf(narrowCurrent).returns.toEqualTypeOf<readonly LogEvent[] | undefined>();
 
    // The two members that would otherwise arrive as `any`. `Contract.Any` is
    // `Contract<any>`, so on the WIDEST instantiation `Contract.PrivateState`
    // and `Contract.CircuitReturnType` both resolve to `any` -- and a union
    // member typed `any` silently disables checking for exactly the handlers
    // these unions exist to serve. The ledger 8 variant already answers `unknown`;
    // this pins the current variant to the same.
    expectTypeOf<AnyFinalizedCallTxData['private']['result']>().toEqualTypeOf<unknown>();
    expectTypeOf<AnyFinalizedCallTxData['private']['nextPrivateState']>().toEqualTypeOf<unknown>();
    expectTypeOf<AnySubmittedCallTx['callTxData']['private']['result']>().toEqualTypeOf<unknown>();

    // Concrete-to-widest assignability, which is the property the whole design
    // rests on and which nothing asserted. If a concrete result stops being
    // assignable to the union, every handler declared against it stops
    // compiling -- and no other assertion here would notice.
    expectTypeOf<Ledger9FinalizedCallTxData<Twin018, 'increment'>>().toExtend<AnyFinalizedCallTxData>();
    expectTypeOf<Ledger9SubmittedCallTx<Twin018, 'increment'>>().toExtend<AnySubmittedCallTx>();

    // A caller whose parameter is tagged with the WIDE union still narrows to
    // something usable. `Extract` alone answers `never` here -- there is no
    // union member to pick -- which rejects every property access in the true
    // branch with no hint as to why. `LedgerEra` is published, so this is a
    // parameter consumers will write.
    const wide = (result: { readonly era: LedgerEra; readonly txId: string }): string | undefined =>
      isLedger8Result(result) ? result.txId : undefined;
    expectTypeOf(wide).returns.toEqualTypeOf<string | undefined>();
  });

  it('publishes one union for a found contract and one for a deployed contract, of either era', () => {
    type Found = FoundContract<Twin018 | Counter016Contract>;
    type Deployed = DeployedContract<Twin018 | Counter016Contract>;

    expectTypeOf<Extract<Found, { era: 'v8' }>>().toEqualTypeOf<Ledger8FoundContract<Counter016Contract>>();
    expectTypeOf<Exclude<Found, { era: 'v8' }>>().toEqualTypeOf<Ledger9FoundContract<Twin018> | Ledger10FoundContract<Twin018>>();
    expectTypeOf<Extract<Deployed, { era: 'v8' }>>().toEqualTypeOf<Ledger8DeployedContract<Counter016Contract>>();
    expectTypeOf<Exclude<Deployed, { era: 'v8' }>>().toEqualTypeOf<
      Ledger9DeployedContract<Twin018> | Ledger10DeployedContract<Twin018>
    >();

    expectTypeOf<Deployed>().toExtend<Found>();

    // The same path in both eras, so neither member needs the union narrowed first.
    const signingKeyOf = (found: Found): SigningKey | undefined => found.deployTxData.private.signingKey;
    expectTypeOf(signingKeyOf).returns.toEqualTypeOf<SigningKey | undefined>();
    expectTypeOf<Deployed['deployTxData']['private']['signingKey']>().toEqualTypeOf<SigningKey>();
    // Every era the two contract types resolve to. The ledger 8 contract resolves to `v8`; the
    // post-fork one resolves to the v9|v10 union, because the two eras are the same TypeScript
    // shape and only the head decides which was served.
    expectTypeOf<Found['deployTxData']['era']>().toEqualTypeOf<'v8' | 'v9' | 'v10'>();
  });

  it('keeps the deploy record at deployTxData.public in both eras', () => {
    expectTypeOf<Ledger8FoundContract<Counter016Contract>['deployTxData']['public']>().toEqualTypeOf<
      FinalizedTxRead & { readonly contractAddress: ContractAddress; readonly initialContractState: SerializedContractState }
    >();
    const recordEra = (found: FoundContract<Twin018 | Counter016Contract>): LedgerEra =>
      found.deployTxData.public.era;
    expectTypeOf(recordEra).returns.toEqualTypeOf<LedgerEra>();
  });

  it('tags the asynchronous submit and the contract handles too', () => {
    expectTypeOf<Ledger9SubmittedCallTx<Twin018, 'increment'>['era']>().toEqualTypeOf<'v9'>();
    expectTypeOf<
      Ledger8SubmittedCallTx<Counter016Contract, 'increment'>['era']
    >().toEqualTypeOf<'v8'>();
    expectTypeOf<Ledger9FoundContract<Twin018>['era']>().toEqualTypeOf<'v9'>();
    expectTypeOf<Ledger8FoundContract<Counter016Contract>['era']>().toEqualTypeOf<'v8'>();
    expectTypeOf<Ledger9DeployedContract<Twin018>['era']>().toEqualTypeOf<'v9'>();
    expectTypeOf<Ledger8DeployedContract<Counter016Contract>['era']>().toEqualTypeOf<'v8'>();
  });
});

describe('the ledger 8 deploy publishes what it produced, and takes what a constructor needs', () => {
  interface SeededPrivateState {
    readonly seed: bigint;
  }

  /** A ledger 8 artifact whose CONSTRUCTOR takes an argument of its own. */
  interface SeededContract extends Ledger8Contract<SeededPrivateState> {
    initialState(context: unknown, seed: bigint): Ledger8InitialStateResult<SeededPrivateState>;
  }

  it('carries constructor args on its deploy options, and omits them for a zero-argument constructor', () => {
    // `Ledger8Contract.initialState(...args: never[])` says a ledger 8
    // constructor may take arguments, and the pipeline has passed them through
    // since it was written. The options type was the only place that denied it.
    expectTypeOf<Ledger8DeployContractOptions<SeededContract>>().toHaveProperty('args');
    expectTypeOf<Ledger8DeployContractOptions<SeededContract>['args']>().toEqualTypeOf<[seed: bigint]>();
    expectTypeOf<Ledger8DeployContractOptions<Counter016Contract>>().not.toHaveProperty('args');
  });

  it('demands constructor args on BOTH deploy-option variants, and on neither for a nullary constructor', () => {
    type SeededArgs = { readonly args: [seed: bigint] };

    // Each variant of the union, with the conditional applied. A conditional that stopped DISTRIBUTING
    // over the union would leave one of these two unsatisfiable, and `toHaveProperty('args')` on
    // the union alone cannot see that: `keyof` a union already intersects the variants' keys, so a variant
    // that lost `args` and a variant that never had it read the same.
    expectTypeOf<Ledger8DeployContractOptionsBase<SeededContract> & SeededArgs>().toMatchTypeOf<
      Ledger8DeployContractOptions<SeededContract>
    >();
    expectTypeOf<Ledger8DeployContractOptionsWithPrivateState<SeededContract> & SeededArgs>().toMatchTypeOf<
      Ledger8DeployContractOptions<SeededContract>
    >();
    expectTypeOf<Ledger8DeployContractOptionsBase<SeededContract>>().not.toMatchTypeOf<
      Ledger8DeployContractOptions<SeededContract>
    >();
    expectTypeOf<Ledger8DeployContractOptionsWithPrivateState<SeededContract>>().not.toMatchTypeOf<
      Ledger8DeployContractOptions<SeededContract>
    >();

    // The zero-argument constructor: both variants stand as they are, and neither carries the member.
    expectTypeOf<Ledger8DeployContractOptionsBase<Counter016Contract>>().toMatchTypeOf<
      Ledger8DeployContractOptions<Counter016Contract>
    >();
    expectTypeOf<Ledger8DeployContractOptionsWithPrivateState<Counter016Contract>>().toMatchTypeOf<
      Ledger8DeployContractOptions<Counter016Contract>
    >();
    expectTypeOf<Ledger8DeployContractOptionsBase<Counter016Contract>>().not.toHaveProperty('args');
    expectTypeOf<Ledger8DeployContractOptionsWithPrivateState<Counter016Contract>>().not.toHaveProperty('args');
  });

  it('names where the constructor private state is stored, on the private-state variant alone', () => {
    expectTypeOf<
      Ledger8DeployContractOptionsWithPrivateState<SeededContract>['privateStateId']
    >().toEqualTypeOf<PrivateStateId>();
    expectTypeOf<
      Ledger8DeployContractOptionsWithPrivateState<SeededContract>['initialPrivateState']
    >().toEqualTypeOf<SeededPrivateState>();
    // Declared on the no-private-state variant as `never`, not absent from it. Absent, union
    // excess-property checking admits a member declared on the SIBLING variant as long as one variant is
    // satisfied -- and `compiledContract` alone satisfies this one -- so `{ compiledContract,
    // privateStateId }` compiled, the constructor ran on `privateState: undefined`, and
    // `undefined` was stored under the caller's id.
    expectTypeOf<Ledger8DeployContractOptionsBase<SeededContract>['privateStateId']>().toEqualTypeOf<undefined>();
    expectTypeOf<
      Ledger8DeployContractOptionsBase<SeededContract>['initialPrivateState']
    >().toEqualTypeOf<undefined>();
  });

  // THE FOUR SHAPES, as a table. The two variants are SIBLINGS rather than base-and-derived: a derived
  // `privateStateId: PrivateStateId` over a base `privateStateId?: never` is an illegal extension,
  // and for the intersection-shaped `args` variant it collapses the member to `never`.
  it('admits the private-state PAIR, and refuses either half on its own', () => {
    const neither: Ledger8DeployContractOptions<Counter016Contract> = { compiledContract: contract016 };
    const both: Ledger8DeployContractOptions<Counter016Contract> = {
      compiledContract: contract016,
      privateStateId: 'counter',
      initialPrivateState: counter016PrivateState
    };

    expectTypeOf(neither).toMatchTypeOf<Ledger8DeployContractOptions<Counter016Contract>>();
    expectTypeOf(both).toMatchTypeOf<Ledger8DeployContractOptions<Counter016Contract>>();
    // An id with nothing to store under it: the deploy would store `undefined` there and hand back
    // a handle whose `initialPrivateState` is typed non-optional while actually undefined.
    expectTypeOf<{
      readonly compiledContract: Counter016Contract;
      readonly privateStateId: PrivateStateId;
    }>().not.toMatchTypeOf<Ledger8DeployContractOptions<Counter016Contract>>();
    // A state with nowhere to go, which `IncompleteDeployContractPrivateStateConfig` reports at
    // run time and this refuses at compile time.
    expectTypeOf<{
      readonly compiledContract: Counter016Contract;
      readonly initialPrivateState: Counter016PrivateState;
    }>().not.toMatchTypeOf<Ledger8DeployContractOptions<Counter016Contract>>();
  });

  // The same table again as DECLARATIONS, which is how a consumer writes them. `toMatchTypeOf`
  // above is plain assignability; these are what tsc reports at a call site, excess-property
  // checking included.
  it('refuses either half on its own where a consumer actually writes it', () => {
    // @ts-expect-error - a private state id with no state to store under it
    const idAlone: Ledger8DeployContractOptions<Counter016Contract> = {
      compiledContract: contract016,
      privateStateId: 'counter'
    };
    // @ts-expect-error - a private state with no id naming where it goes
    const stateAlone: Ledger8DeployContractOptions<Counter016Contract> = {
      compiledContract: contract016,
      initialPrivateState: counter016PrivateState
    };

    void idAlone;
    void stateAlone;
  });

  it('types every ledger 8 signing key as the key the CURRENT era publishes', () => {
    expectTypeOf<Ledger8DeployContractOptionsBase<Counter016Contract>['signingKey']>().toEqualTypeOf<
      SigningKey | undefined
    >();
    expectTypeOf<
      Ledger8DeployedContract<Counter016Contract>['deployTxData']['private']['signingKey']
    >().toEqualTypeOf<SigningKey>();
    expectTypeOf<Ledger8FindDeployedContractOptions<Counter016Contract>['signingKey']>().toEqualTypeOf<
      SigningKey | undefined
    >();
    expectTypeOf<Ledger8FoundContract<Counter016Contract>['deployTxData']['private']['signingKey']>().toEqualTypeOf<
      SigningKey | undefined
    >();
  });

  it('takes the current-era key shape on the deploy and find options, and refuses a bare ledger 8 one', () => {
    const deployWithKey: Ledger8DeployContractOptionsBase<Counter016Contract> = {
      compiledContract: contract016,
      signingKey: currentSigningKey
    };
    const findWithKey: Ledger8FindDeployedContractOptions<Counter016Contract> = {
      compiledContract: contract016,
      contractAddress,
      signingKey: currentSigningKey
    };

    expectTypeOf(deployWithKey.signingKey).toEqualTypeOf<SigningKey | undefined>();
    expectTypeOf(findWithKey.signingKey).toEqualTypeOf<SigningKey | undefined>();

    const refusedKey: Ledger8DeployContractOptionsBase<Counter016Contract> = {
      compiledContract: contract016,
      // @ts-expect-error - the bare ledger 8 runtime string is internal; the public key is `{ tag, value }`
      signingKey: ledger8SigningKey
    };
    void refusedKey;
  });

  it('publishes the constructor result under deployTxData as the serialized state the address came from', () => {
    type DeployTxData = Ledger8DeployedContract<Counter016Contract>['deployTxData'];
    expectTypeOf<keyof Ledger8DeployedContract<Counter016Contract>>().toEqualTypeOf<
      'era' | 'compiledContract' | 'contractAddress' | 'deployTxData' | 'callTx' | 'circuitMaintenanceTx' | 'contractMaintenanceTx'
    >();
    expectTypeOf<DeployTxData['era']>().toEqualTypeOf<'v8'>();
    expectTypeOf<keyof DeployTxData['private']>().toEqualTypeOf<
      'signingKey' | 'initialPrivateState' | 'initialZswapState'
    >();
    expectTypeOf<DeployTxData['private']['initialPrivateState']>().toEqualTypeOf<Counter016PrivateState>();
    expectTypeOf<DeployTxData['public']>().not.toHaveProperty('initialContractStateBytes');
    expectTypeOf<DeployTxData['public']['initialContractState']>().toExtend<SerializedContractState<'v8'>>();
    expectTypeOf<DeployTxData['public']['initialContractState']['era']>().toEqualTypeOf<'v8'>();
  });
});

describe('the ledger 8 find takes the private-state configuration the current era takes', () => {
  it('takes an optional initial private state alongside the id it is stored under', () => {
    expectTypeOf<Ledger8FindDeployedContractOptions<Counter016Contract>>().toHaveProperty('initialPrivateState');
    expectTypeOf<Ledger8FindDeployedContractOptions<Counter016Contract>['initialPrivateState']>().toEqualTypeOf<
      Counter016PrivateState | undefined
    >();
    expectTypeOf<Ledger8FindDeployedContractOptions<Counter016Contract>['privateStateId']>().toEqualTypeOf<
      PrivateStateId | undefined
    >();
  });
});

describe('both eras resolve a call to the SAME result structure', () => {
  // The caller-facing property. The ledger 8 result used to answer a thin
  // `{ circuitId, nextPrivateState, txData }` while the current era answered
  // `{ public, private }`, so the two eras' results were different objects and
  // the circuit's own return value was reachable in one era only -- even though
  // the ledger 8 pipeline computes it (`TranscriptPojo.result`) and then dropped
  // it. Every assertion here is about SHAPE, not about identical types: the two
  // eras' state and transaction members are handles from two different runtimes,
  // so they can never be the same TYPE even where both eras carry them.

  // KEY-SET EQUALITY, in both directions. `toHaveProperty` can only confirm that
  // a named member is PRESENT, so a member that fell off one era's surface is
  // invisible to it -- which is how four of them did. Everything one era carries
  // and the other does not has to be named in an allow-list below, with the
  // reason it is excused, or the assertion fails.
  //
  // THE RULE THE ALLOW-LISTS ANSWER TO: an era may add only what the other era
  // CANNOT answer, and every entry names why it cannot. "An era may add; it may
  // not drop" is the ratchet, and it is not sufficient on its own -- it licensed
  // `circuitId` and `nextPrivateState` on the ledger 8 result alone, both of which
  // the current era could answer and one of which it already answered by
  // another path. What is left below is about the ledger 8 TOOLCHAIN (no
  // log-event concept) and about TRANSPORT (bytes instead of a live
  // transaction), which is the only kind of entry this rule admits.

  /**
   * Public members the current era carries and the ledger 8 era does NOT, each
   * excused on its own grounds rather than as a group.
   */
  type CurrentEraOnlyPublicMembers =
    // The ledger 8 toolchain has no log-event concept at any layer -- neither
    // `compact-runtime-ledger8` nor `onchain-runtime-v3` declares one -- so
    // there is no value to carry rather than a value being dropped. The one
    // absence left on this half, and the only one about the toolchain rather
    // than about transport.
    'logEvents';

  /*
   * NO era-only private members. Both eras carry the composed transaction as
   * `unprovenTx`, a transaction handle in the era it was composed for.
   */

  /*
   * NO ledger-8-only public members. `nextContractStateEncoded` was excused
   * here on the grounds that the current era "publishes its post-state as a
   * handle only, so there is nothing on that side for this to pair with". That
   * was not true: `StateValue.encode()` exists on the current era's handle, so
   * the pair was available and simply was not built. Both eras publish the
   * encoded form now, which is what makes it the member era-agnostic code can
   * read -- the point ADR-0010 argued for and applied to one era.
   */

  /*
   * NO top-level ledger-8-only members. `circuitId` was excused here with
   * no reason written down at all, and the current era had it in hand at every
   * construction site. It is on both results now.
   */

  type CurrentEraResult = Ledger9FinalizedCallTxData<Twin018, 'increment'>;
  type Ledger8EraResult = Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>;

  it('still CARRIES every member the allow-lists above excuse from parity', () => {
    // `Exclude<keyof T, 'x'>` is a NO-OP when `x` is absent from `T`, so every
    // name written into an allow-list stops being checked in either direction:
    // dropping `nextContractStateEncoded` outright leaves all the parity
    // assertions below fully green. An allow-list may excuse a member from
    // PARITY; it may not excuse it from EXISTING.
    expectTypeOf<CurrentEraResult['public']>().toHaveProperty('logEvents');
    expectTypeOf<CurrentEraResult['private']>().toHaveProperty('unprovenTx');
    expectTypeOf<Ledger8EraResult['private']>().toHaveProperty('unprovenTx');
    expectTypeOf<Ledger8ContractCall['public']>().toHaveProperty('contractStateEncoded');
    expectTypeOf<Ledger8ContractCall['public']>().toHaveProperty('preContractState');
    expectTypeOf<Ledger8ContractCall['public']>().toHaveProperty('preContractStateEncoded');
    expectTypeOf<ContractExecutable.ContractExecutable.ContractCall['private']>().toHaveProperty('zswapLocalState');
  });

  it('carries the same top-level members in BOTH eras', () => {
    expectTypeOf<keyof CurrentEraResult>().toEqualTypeOf<keyof Ledger8EraResult>();
  });

  it('carries the same public members in BOTH eras, apart from the ONE excused above', () => {
    expectTypeOf<Exclude<keyof CurrentEraResult['public'], CurrentEraOnlyPublicMembers>>().toEqualTypeOf<
      keyof Ledger8EraResult['public']
    >();
  });

  it('carries the same private members in BOTH eras', () => {
    expectTypeOf<keyof CurrentEraResult['private']>().toEqualTypeOf<keyof Ledger8EraResult['private']>();
  });

  it('describes ONE call the same way in BOTH eras', () => {
    // The element type of `calls`. The current era's comes from `compact-js`,
    // so there is no shared base to inherit from and this equality is the only
    // thing holding the two in step. Nothing is excused: the ledger 8 entry
    // carries `communicationCommitment` too, always `Option.none()`, so that a
    // caller reading a call entry never has to branch on the era.
    type CurrentEraCall = ContractExecutable.ContractExecutable.ContractCall;

    expectTypeOf<keyof CurrentEraCall>().toEqualTypeOf<keyof Ledger8ContractCall>();
    // Three additions on the ledger 8 side, one on the current side.
    // `contractState` means the POST-call state in both eras -- `compact-js`
    // fills it from the final query context -- so the state the call BOUND to is
    // published beside it under its own name rather than under a name that
    // already means something else.
    type Ledger8EraOnlyCallPublicMembers =
      'contractStateEncoded' | 'preContractState' | 'preContractStateEncoded';

    // `partitionInputs` is the four values a transcript's partition was built
    // from, which compact-js publishes as of 3.0.0-rc.2
    // (midnightntwrk/midnight-sdk#400). The ledger 8 result answers the same
    // question through `preContractState` plus the `partitionContext` its
    // transcript carries, so it has no member of this name -- yet. Retiring
    // `lib/v8/execute.ts` onto `ContractExecutable` puts both eras on this one
    // member and this exclusion goes away with it.
    type CurrentEraOnlyCallPublicMembers = 'partitionInputs';

    expectTypeOf<Exclude<keyof CurrentEraCall['public'], CurrentEraOnlyCallPublicMembers>>().toEqualTypeOf<
      Exclude<keyof Ledger8ContractCall['public'], Ledger8EraOnlyCallPublicMembers>
    >();

    // `zswapLocalState` is per call because each cross-contract callee keeps its own, but a ledger 8
    // contract makes no cross-contract calls, so its one call's state is the execution's
    // `nextZswapLocalState`. `innerProofs` carries the proofs a circuit verifies in-circuit, which
    // ledger 8 cannot do at all.
    type CurrentEraOnlyCallPrivateMembers = 'zswapLocalState' | 'innerProofs';

    expectTypeOf<Exclude<keyof CurrentEraCall['private'], CurrentEraOnlyCallPrivateMembers>>().toEqualTypeOf<
      keyof Ledger8ContractCall['private']
    >();
  });

  it('lifts every declared circuit onto `callTx` in BOTH eras', () => {
    // Key-set equality against the artifact's OWN circuit ids, so an interface
    // that lifted a subset -- or nothing at all -- fails here rather than
    // leaving a caller to discover it at the call site.
    expectTypeOf<keyof Ledger8FoundContract<Counter016Contract>['callTx']>().toEqualTypeOf<
      Ledger8CircuitId<Counter016Contract>
    >();
    expectTypeOf<keyof Ledger9FoundContract<Twin018>['callTx']>().toEqualTypeOf<Contract.ProvableCircuitId<Twin018>>();
    expectTypeOf(ledger8CallTx()).toEqualTypeOf<Promise<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>>>();
  });

  it('declares BOTH call overloads in BOTH eras', () => {
    // The key sets above match while the SIGNATURES may diverge, so nothing there
    // notices an overload going missing. Each era lifts each circuit to a
    // PAIR -- bare args, or a scope context of its own era plus args.
    //
    // Asserted through `Parameters`/`ReturnType`, which resolve from the LAST
    // overload by design. That is what makes them usable here: the scoped overload
    // is declared last in both eras, so reading the last overload names it.
    expectTypeOf(currentCallTx).toBeCallableWith();
    expectTypeOf<ReturnType<Ledger9FoundContract<Twin018>['callTx']['increment']>>().toEqualTypeOf<
      Promise<Ledger9CallResult<Twin018, 'increment'>>
    >();
    expectTypeOf<Parameters<Ledger9FoundContract<Twin018>['callTx']['increment']>>().toEqualTypeOf<
      [txCtx: Ledger9TransactionContext<Twin018, 'increment'>]
    >();

    expectTypeOf(ledger8CallTx).toBeCallableWith();
    expectTypeOf<ReturnType<Ledger8FoundContract<Counter016Contract>['callTx']['increment']>>().toEqualTypeOf<
      Promise<Ledger8UnsubmittedCallTxData<Counter016Contract, 'increment'>>
    >();
    expectTypeOf<Parameters<Ledger8FoundContract<Counter016Contract>['callTx']['increment']>>().toEqualTypeOf<
      [txCtx: Ledger8TransactionContext<Counter016Contract, 'increment'>]
    >();
  });

  it('hands back the execution data on `callTxData` in BOTH eras, before finalization', () => {
    // The async surface answers before there is a record to pair execution data
    // with -- which is a reason it cannot carry a FINALIZED record, and not a
    // reason to drop the execution data itself.
    //
    // No allow-list: the ledger 8 result used to add `circuitId`, which the
    // current era can answer and now does, and `nextPrivateState`, which was
    // reachable TWICE on that result -- at the top level and at
    // `callTxData.private.nextPrivateState`, the path the current era publishes
    // and this result's own TSDoc example tells the caller to read. Two paths to
    // one value is a divergence waiting to happen, so the duplicate went rather
    // than being mirrored onto the current era.
    expectTypeOf<keyof Ledger9SubmittedCallTx<Twin018, 'increment'>>().toEqualTypeOf<
      keyof Ledger8SubmittedCallTx<Counter016Contract, 'increment'>
    >();

    // Descends into `callTxData` itself. The assertion above compares only the
    // TOP-LEVEL members of the two submitted results, so a member dropped from
    // the nested execution data is invisible to it -- which is how `era` fell
    // off this result while every top-level key set still matched.
    expectTypeOf<keyof Ledger9SubmittedCallTx<Twin018, 'increment'>['callTxData']>().toEqualTypeOf<
      keyof Ledger8SubmittedCallTx<Counter016Contract, 'increment'>['callTxData']
    >();
  });

  it('puts the circuit return value on `private.result` in BOTH eras', () => {
    expectTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>>().toHaveProperty('private');
    expectTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['private']>().toHaveProperty('result');
    expectTypeOf<Ledger9FinalizedCallTxData<Twin018, 'increment'>['private']>().toHaveProperty('result');
  });

  it('puts the finalized record on `public` in BOTH eras, keeping the ledger 8 era tag', () => {
    expectTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>>().toHaveProperty('public');
    expectTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['public']>().toHaveProperty('txId');
    expectTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['public']>().toHaveProperty('status');
    // The one member that must NOT be narrowed to the current era's: a ledger 8
    // call is recorded by whichever era the head is on, so the tag stays a union -- and it widens
    // with the vocabulary, which is why `v10` belongs here the moment the era exists.
    expectTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['public']['era']>().toEqualTypeOf<
      'v8' | 'v9' | 'v10'
    >();
  });

  it('carries the post-state as a HANDLE, and the composed transaction as a transaction handle', () => {
    expectTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['public']>().toHaveProperty(
      'nextContractState'
    );
    expectTypeOf<
      Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['private']['unprovenTx']
    >().toEqualTypeOf<UnprovenTx>();
    expectTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['private']>().not.toHaveProperty('txBytes');
  });

  it('keeps `nextPrivateState` reachable, on the private side as the current era does', () => {
    expectTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['private']>().toHaveProperty(
      'nextPrivateState'
    );
    expectTypeOf<Ledger9FinalizedCallTxData<Twin018, 'increment'>['private']>().toHaveProperty('nextPrivateState');
  });
});

describe('both eras answer with the SAME contract-handle structure', () => {
  // The handle types escaped the discipline ADR-0009 wrote for the RESULT
  // types, and drifted in BOTH directions while every result-shape assertion
  // above stayed green. A base cannot hold these in step: `era`, `callTx` and
  // `deployTxData` are era-specific types in every era, so a base over them
  // would declare a key set and nothing else -- the shape ADR-0009 already
  // rejected for `Ledger9FinalizedCallTxData`. The key-set gate is the whole
  // mechanism here.

  type CurrentFound = Ledger9FoundContract<Twin018>;
  type Ledger8Found = Ledger8FoundContract<Counter016Contract>;
  type CurrentDeployed = Ledger9DeployedContract<Twin018>;
  type Ledger8Deployed = Ledger8DeployedContract<Counter016Contract>;

  it('carries the same members on a FOUND contract in BOTH eras, the maintenance pair included', () => {
    expectTypeOf<keyof CurrentFound>().toEqualTypeOf<keyof Ledger8Found>();
  });

  it('carries the same members on a DEPLOYED contract in BOTH eras, the maintenance pair included', () => {
    expectTypeOf<keyof CurrentDeployed>().toEqualTypeOf<keyof Ledger8Deployed>();
  });

  it('keys the ledger 8 circuit maintenance interfaces by the circuits the artifact declares', () => {
    expectTypeOf<keyof Ledger8Found['circuitMaintenanceTx']>().toEqualTypeOf<Ledger8CircuitId<Counter016Contract>>();
  });

  it('nests the deploy data as { era, public, private } in BOTH eras', () => {
    expectTypeOf<keyof CurrentFound['deployTxData']>().toEqualTypeOf<keyof Ledger8Found['deployTxData']>();
    expectTypeOf<keyof CurrentDeployed['deployTxData']>().toEqualTypeOf<keyof Ledger8Deployed['deployTxData']>();
    expectTypeOf<keyof Ledger8Deployed['deployTxData']>().toEqualTypeOf<'era' | 'public' | 'private'>();
  });

  it('gives the deploy data the same members one level down, except the ones each era alone carries', () => {
    // Allow-lists, so a difference added on one side only fails here rather than going unnoticed.
    type CurrentOnlyDeployedPrivate = 'unprovenTx' | 'newCoins';

    expectTypeOf<keyof CurrentFound['deployTxData']['public']>().toEqualTypeOf<
      keyof Ledger8Found['deployTxData']['public']
    >();
    expectTypeOf<keyof CurrentFound['deployTxData']['private']>().toEqualTypeOf<
      keyof Ledger8Found['deployTxData']['private']
    >();
    expectTypeOf<keyof CurrentDeployed['deployTxData']['public']>().toEqualTypeOf<
      keyof Ledger8Deployed['deployTxData']['public']
    >();
    expectTypeOf<Exclude<keyof CurrentDeployed['deployTxData']['private'], CurrentOnlyDeployedPrivate>>().toEqualTypeOf<
      keyof Ledger8Deployed['deployTxData']['private']
    >();

    // The allow-listed members must still exist, or the lists above would excuse nothing.
    expectTypeOf<CurrentDeployed['deployTxData']['private']>().toHaveProperty('unprovenTx');
    expectTypeOf<CurrentDeployed['deployTxData']['private']>().toHaveProperty('newCoins');
  });

  it('types a ledger 8 deploy record as a ledger 8 record, the only era that can make one', () => {
    expectTypeOf<Ledger8Deployed['deployTxData']['public']['era']>().toEqualTypeOf<'v8'>();
  });

  it('admits an absent private state on a ledger 8 attach that named no private-state id', () => {
    expectTypeOf<Ledger8Found['deployTxData']['private']['initialPrivateState']>().toEqualTypeOf<
      Counter016PrivateState | undefined
    >();
  });

  it('names the contract and its address on the handle in BOTH eras', () => {
    // The two members that drifted onto the ledger 8 handle alone. A caller that
    // has a handle can reach the artifact and the address it was attached with,
    // without carrying either alongside it -- in either era.
    //
    // Stated against each era's OWN options type rather than against a spelled-out
    // type: the handle republishes exactly the value the caller supplied, and the
    // current era's container carries an unconstrained second parameter that a
    // restatement here would have to either widen or misreport.
    expectTypeOf<CurrentFound['compiledContract']>().toEqualTypeOf<
      Ledger9FindDeployedContractOptionsBase<Twin018>['compiledContract']
    >();
    expectTypeOf<Ledger8Found['compiledContract']>().toEqualTypeOf<
      Ledger8FindDeployedContractOptions<Counter016Contract>['compiledContract']
    >();
    expectTypeOf<CurrentFound['contractAddress']>().toEqualTypeOf<ContractAddress>();
    expectTypeOf<Ledger8Found['contractAddress']>().toEqualTypeOf<ContractAddress>();
  });

  it('discriminates a handle on `era` alone, in both directions', () => {
    expectTypeOf<CurrentFound['era']>().toEqualTypeOf<'v9'>();
    expectTypeOf<Ledger8Found['era']>().toEqualTypeOf<'v8'>();
    expectTypeOf<CurrentDeployed['era']>().toEqualTypeOf<'v9'>();
    expectTypeOf<Ledger8Deployed['era']>().toEqualTypeOf<'v8'>();
  });
});

describe('the two eras options types do not structurally match each other', () => {
  it('does not accept ledger 8 options where the current-era overload expects its own', () => {
    // @ts-expect-error - a raw ledger 8 contract instance is not a CompiledContract container
    const notCurrentEraOptions: Ledger9CallTxOptionsBase<Twin018, 'increment'> = options016;
    void notCurrentEraOptions;
  });

  it('does not accept current-era options where the ledger 8 overload expects its own, and does so ON the contract', () => {
    // @ts-expect-error - a CompiledContract container has no impureCircuits of its own
    const notLedger8EraOptions: Ledger8CallTxOptionsBase<Counter016Contract, 'increment'> = options018;
    void notLedger8EraOptions;

    // `compiledContract` is the ONLY thing that does not line up, which is what makes the directive
    // above a test of era discrimination rather than of a missing field. It was not: while
    // `Ledger8CallTxOptionsBase.args` was unconditional and the current era's was conditional, this
    // sat on `TS2741: Property 'args' is missing` and said nothing about either contract shape.
    // Asserting the remainder matches pins the reason, not just the failure — and it is asserted on
    // `Ledger8CallTxOptionsBase`, not on `Ledger8CallTxTarget`, precisely so that making `args`
    // unconditional again would fail here rather than quietly move the directive above.
    expectTypeOf<Omit<Ledger9CallTxOptionsWithPrivateStateId<Twin018, 'increment'>, 'compiledContract'>>().toMatchTypeOf<
      Omit<Ledger8CallTxOptionsBase<Counter016Contract, 'increment'>, 'compiledContract'>
    >();
  });

  it('omits args in BOTH eras for a circuit that takes no arguments of its own', () => {
    // The caller-facing symmetry, stated directly. The ledger 8 options type used to require
    // `args: []` for the fixture's zero-argument circuit while the current era required no `args` at
    // all — the same circuit, two different call shapes, for no reason a caller could see.
    expectTypeOf<Ledger8CircuitParameters<Counter016Contract, 'increment'>>().toEqualTypeOf<[]>();
    expectTypeOf<Ledger8CallTxOptionsBase<Counter016Contract, 'increment'>>().not.toHaveProperty('args');
    expectTypeOf<Ledger9CallTxOptionsBase<Twin018, 'increment'>>().not.toHaveProperty('args');
    expectTypeOf<Ledger8CallTxOptionsBase<Counter016Contract, 'increment'>>().toEqualTypeOf<
      Ledger8CallTxTarget<Counter016Contract, 'increment'>
    >();
  });

  it('does not accept the current-era container as a ledger 8 contract', () => {
    expectTypeOf<CompiledContract.CompiledContract<Twin018, Twin018PrivateState>>().not.toMatchTypeOf<Ledger8Contract>();
  });
});

describe('submitCallTx resolves a ledger 8 call to the ledger 8 return type', () => {
  // The overload-order hazard, asserted POSITIVELY. `submitCallTx` carries the ledger 8 overload
  // alongside four pre-existing current-era overloads, and TypeScript picks the FIRST overload that matches.
  // "It compiles" would not prove the ledger 8 overload was the one chosen — only the resolved
  // return type does.
  it('picks the ledger 8 overload for ledger 8 options without a private state id', () => {
    expectTypeOf(submitCallTx(providers016, options016)).toEqualTypeOf<
      Promise<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>>
    >();
  });

  it('picks the ledger 8 overload for ledger 8 options WITH a private state id', () => {
    expectTypeOf(submitCallTx(providers016, options016WithPrivateStateId)).toEqualTypeOf<
      Promise<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>>
    >();
  });

  it('allows either container era when submitting a call', () => {
    expectTypeOf(submitCallTx(providers018, options018)).toEqualTypeOf<
      Promise<Ledger9FinalizedCallTxData<Twin018, 'increment'> | Ledger10FinalizedCallTxData<Twin018, 'increment'>>
    >();
  });
});

describe('submitCallTxAsync, deployContract and findDeployedContract resolve both eras the same way', () => {
  it('resolves a ledger 8 submitCallTxAsync to the ledger 8 submitted-tx type', () => {
    expectTypeOf(submitCallTxAsync(providers016, options016)).toEqualTypeOf<
      Promise<Ledger8SubmittedCallTx<Counter016Contract, 'increment'>>
    >();
  });

  it('allows either container era when submitting asynchronously', () => {
    expectTypeOf(submitCallTxAsync(providers018, options018)).toEqualTypeOf<
      Promise<Ledger9SubmittedCallTx<Twin018, 'increment'> | Ledger10SubmittedCallTx<Twin018, 'increment'>>
    >();
  });

  // The ledger 8 DEPLOYED-contract type, not `never`: the path composes and
  // submits, so there is a value to describe -- and the type is exported flat
  // as `Ledger8DeployedContract`, so a caller that receives one by inference
  // can also annotate it.
  it('resolves a ledger 8 deployContract to the ledger 8 deployed-contract type', () => {
    const deployOptions: Ledger8DeployContractOptions<Counter016Contract> = { compiledContract: contract016 };

    expectTypeOf(deployContract(providers016, deployOptions)).toEqualTypeOf<
      Promise<Ledger8DeployedContract<Counter016Contract>>
    >();
  });

  // Both post-fork types, not just ledger 9: the two post-fork pipelines share one `Contract`
  // shape, so the artifact's declared on-chain runtime line -- a run-time fact -- is what picks
  // between them. The caller narrows the answer on `era`.
  it('resolves a post-fork deployContract to both post-fork deployed-contract types', () => {
    expectTypeOf(
      deployContract(providers018, { compiledContract: compiledContract018, privateStateId: 'counter', initialPrivateState: { round: 0n } })
    ).toEqualTypeOf<Promise<Ledger9DeployedContract<Twin018> | Ledger10DeployedContract<Twin018>>>();
  });

  it('resolves a ledger 8 findDeployedContract to the ledger 8 found-contract type', () => {
    const findOptions: Ledger8FindDeployedContractOptions<Counter016Contract> = {
      compiledContract: contract016,
      contractAddress
    };

    expectTypeOf(findDeployedContract(providers016, findOptions)).toEqualTypeOf<
      Promise<Ledger8FoundContract<Counter016Contract>>
    >();
  });

  it('resolves a post-fork findDeployedContract to both post-fork found-contract types', () => {
    expectTypeOf(
      findDeployedContract(providers018, {
        compiledContract: compiledContract018,
        contractAddress,
        privateStateId: 'counter',
        initialPrivateState: { round: 0n }
      })
    ).toEqualTypeOf<Promise<Ledger9FoundContract<Twin018> | Ledger10FoundContract<Twin018>>>();
  });
});

describe('an object belonging to neither era is refused by both eras', () => {
  // No overload names a "neither era" type, deliberately. An overload that is not LAST never
  // renders a diagnostic, and putting one last made every mistyped CURRENT-era call report that
  // the caller's ordinary contract belonged to neither era. The guidance belongs in the thrown,
  // typed error era resolution raises, which can carry full remediation text where a compiler
  // diagnostic cannot.
  //
  // What remains here are the facts the overloads actually rely on: that a neither-era object is
  // refused by BOTH eras' options types, and that the message the future error will carry is the
  // wording that was reviewed.
  it('carries the migration-guide message verbatim, so a reword cannot pass unnoticed', () => {
    expectTypeOf<NeitherContractShape['__error']>().toEqualTypeOf<'Object is neither a ledger 8 nor a ledger 9 generated contract.'>();
  });

  it('keeps the message and the named shape in step', () => {
    expectTypeOf<NeitherEraContractOptions['compiledContract']>().toEqualTypeOf<NeitherContractShape>();
    expectTypeOf<NeitherContractShape['__error']>().toEqualTypeOf<typeof NEITHER_ERA_CONTRACT_MESSAGE>();
  });

  it('does not match the named neither-era shape', () => {
    // @ts-expect-error - neither a ledger 8 nor a current-era contract
    const neither: NeitherEraContractOptions = { compiledContract: neitherShapeContract };
    expectTypeOf(neither).toMatchTypeOf<NeitherEraContractOptions>();
  });

  it('is refused by the ledger 8 era and by the current era alike', () => {
    expectTypeOf<{ readonly nonsense: true }>().not.toMatchTypeOf<Ledger8Contract>();
    expectTypeOf<{ readonly nonsense: true }>().not.toMatchTypeOf<CompiledContract.CompiledContract<Twin018, Twin018PrivateState>>();
  });

  it('refuses a neither-era call outright', () => {
    // A GUARD, not a driver: this call fails against the current-era overloads whatever the ledger 8
    // overload does, so the directive stays "used" either way. The two assertions above are what
    // actually discriminate.
    // @ts-expect-error - neither a ledger 8 nor a current-era contract
    submitCallTx(providers016, { compiledContract: neitherShapeContract, contractAddress, circuitId: 'increment' });
  });
});

describe('adding era overloads leaves the pre-existing entry points public surface untouched', () => {
  // THE LOAD-BEARING GUARD ON THE OVERLOAD ORDER — not belt-and-braces. Read this before touching an
  // overload list in `../../submit-call-tx.ts`, `../../deploy-contract.ts` or
  // `../../find-deployed-contract.ts`.
  //
  // THREE things resolve from an overloaded function's LAST signature: `ReturnType<typeof f>`,
  // `Parameters<typeof f>`, and the error TypeScript prints when no overload matches. So the era overloads
  // are declared FIRST and the overload that was already last is left exactly where it was. Both
  // families of pin below exist because both `ReturnType` and `Parameters` read that last
  // signature, so neither can be moved silently -- and because they do, the third moves only when
  // they do. Its exact wording is TypeScript's to choose, and is not pinned anywhere.
  //
  // Every expected type below was DERIVED from the state of these entry points BEFORE the era
  // overloads were added (the tip of the parent PR in this stack) rather than hand-written: each was
  // stated as a candidate and verified there by a strict type-identity assertion before being
  // written down here. No commit SHA is cited, because the parent branch is squash-merged and the
  // SHA would not survive it.
  //
  // `Parameters` in particular had already regressed once, reporting
  // `[providers: unknown, options: ...]` off a trailing catch-all overload that instantiated
  // `providers` to `unknown`, with nothing watching. That overload is gone; these pins are why its
  // return could not come back unnoticed.
  it('leaves ReturnType<typeof submitCallTx> reporting the current-era Ledger9CallResult', () => {
    expectTypeOf<ReturnType<typeof submitCallTx>>().toEqualTypeOf<Promise<Ledger9CallResult<Contract<undefined>, string>>>();
  });

  it('leaves Parameters<typeof submitCallTx> reporting the scoped current-era call', () => {
    expectTypeOf<Parameters<typeof submitCallTx>>().toEqualTypeOf<
      [
        providers: Ledger9SubmitTxProviders<Contract<undefined>, string> | Ledger10SubmitTxProviders<Contract<undefined>, string>,
        options: Ledger9CallTxOptionsBase<Contract<undefined>, string>,
        transactionContext: Ledger9TransactionContext<Contract<undefined>, string>
      ]
    >();
  });

  it('lets generic code call without a private state provider', () => {
    const call = <C extends Contract<undefined>, PCK extends Contract.ProvableCircuitId<C>>(
      providers: Ledger9SubmitTxProviders<C, PCK>,
      options: Ledger9CallTxOptionsBase<C, PCK>
    ) => submitCallTx(providers, options);
    const callAsync = <C extends Contract<undefined>, PCK extends Contract.ProvableCircuitId<C>>(
      providers: Ledger9SubmitTxProviders<C, PCK>,
      options: Ledger9CallTxOptionsBase<C, PCK>
    ) => submitCallTxAsync(providers, options);

    expectTypeOf(call).toBeFunction();
    expectTypeOf(callAsync).toBeFunction();
  });

  it('includes both container eras in ReturnType<typeof submitCallTxAsync>', () => {
    expectTypeOf<ReturnType<typeof submitCallTxAsync>>().toEqualTypeOf<
      Promise<Ledger9SubmittedCallTx<Contract.Any, string> | Ledger10SubmittedCallTx<Contract.Any, string>>
    >();
  });

  it('leaves Parameters<typeof submitCallTxAsync> reporting the current-era call', () => {
    expectTypeOf<Parameters<typeof submitCallTxAsync>>().toEqualTypeOf<
      [
        providers: Ledger9SubmitCallTxProviders<Contract.Any, string> | Ledger10SubmitCallTxProviders<Contract.Any, string>,
        options: Ledger9CallTxOptions<Contract.Any, string>
      ]
    >();
  });

  it('leaves ReturnType<typeof deployContract> reporting both post-fork deployed-contract types', () => {
    expectTypeOf<ReturnType<typeof deployContract>>().toEqualTypeOf<
      Promise<Ledger9DeployedContract<Contract.Any> | Ledger10DeployedContract<Contract.Any>>
    >();
  });

  it('leaves Parameters<typeof deployContract> reporting the current-era private-state deploy', () => {
    expectTypeOf<Parameters<typeof deployContract>>().toEqualTypeOf<
      [providers: Ledger9ContractProviders | Ledger10ContractProviders, options: Ledger9DeployContractOptionsWithPrivateState<Contract.Any>]
    >();
  });

  it('leaves ReturnType<typeof findDeployedContract> reporting both post-fork found-contract types', () => {
    expectTypeOf<ReturnType<typeof findDeployedContract>>().toEqualTypeOf<
      Promise<Ledger9FoundContract<Contract.Any> | Ledger10FoundContract<Contract.Any>>
    >();
  });

  it('leaves Parameters<typeof findDeployedContract> reporting the current-era store-private-state find', () => {
    expectTypeOf<Parameters<typeof findDeployedContract>>().toEqualTypeOf<
      [providers: Ledger9ContractProviders | Ledger10ContractProviders, options: Ledger9FindDeployedContractOptionsStorePrivateState<Contract.Any>]
    >();
  });
});

describe('the ledger 8 private state flows through the family', () => {
  it('reports the fixture private state on the ledger 8 result', () => {
    expectTypeOf<
      Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>['private']['nextPrivateState']
    >().toEqualTypeOf<Counter016PrivateState>();
  });

  it('refuses a witness declared over the WRONG private state', () => {
    // `Ledger8Witness` threads `PS` through its first tuple member, so a witness that returns some
    // other private state is not assignable. Before that, the member was `unknown` and this type
    // refused nothing at all.
    expectTypeOf<Ledger8Witness<Counter016PrivateState>>().not.toEqualTypeOf<Ledger8Witness<{ readonly other: bigint }>>();
    expectTypeOf<() => readonly [{ readonly other: bigint }, unknown]>().not.toMatchTypeOf<
      Ledger8Witness<Counter016PrivateState>
    >();
  });

  it('still lets a concrete witness satisfy the era TOP type, because PS sits in a result position', () => {
    // The variance check that makes the threading safe: `PS` is covariant here, so narrowing it on
    // a concrete contract does not push that contract out of `Ledger8Contract`.
    expectTypeOf<Ledger8Witness<Counter016PrivateState>>().toMatchTypeOf<Ledger8Witness>();
  });

  it('accepts a REAL generated witness, which neither other fixture can show', () => {
    // Every assertion above is written against a HAND-WRITTEN witness type, because both other
    // fixtures emit `Witnesses<PS> = {}` -- so `Ledger8Witness` was a claim about generated code
    // that no generated code ever met. That is #1312's shape one member over.
    //
    // `private-counter-016` declares `localIncrement(context: WitnessContext<Ledger, PS>):
    // [PS, bigint]` and carries a real private state, so the claim is checkable.
    expectTypeOf<PrivateCounter016Witness>().toMatchTypeOf<Ledger8Witness<PrivateCounter016PrivateState>>();
    expectTypeOf<PrivateCounter016Contract>().toMatchTypeOf<Ledger8Contract<PrivateCounter016PrivateState>>();

    // And the threading is real on a real artifact, not just on the hand-written type above: the
    // same witness is NOT assignable when the private state is someone else's.
    expectTypeOf<PrivateCounter016Witness>().not.toMatchTypeOf<Ledger8Witness<{ readonly other: bigint }>>();

    // Guards against the whole block going vacuous if `compact-runtime-ledger8` stops resolving.
    expectTypeOf<Parameters<PrivateCounter016Witness>[0]>().not.toBeAny();
  });
});

describe('a found contract may have been deployed in either ledger era', () => {
  type Found = Ledger9FoundContract<Twin018>;
  type FoundPublic = Found['deployTxData']['public'];

  it('tags the deploy record with the ledger era that recorded it', () => {
    expectTypeOf<FoundPublic>().toEqualTypeOf<FoundDeployTxPublicData>();
    // Every era that can have RECORDED the deploy, which widens with the vocabulary: the record
    // is written by whichever ledger the head was on, not by the one that compiled the artifact.
    expectTypeOf<FoundPublic['era']>().toEqualTypeOf<'v8' | 'v9' | 'v10'>();
  });

  it('exposes the contract address on both variants without narrowing', () => {
    expectTypeOf<FoundPublic['contractAddress']>().toEqualTypeOf<ContractAddress>();
  });

  it('carries the deploy-time state as a serialized contract state on both variants', () => {
    expectTypeOf<FoundPublic['initialContractState']>().toExtend<SerializedContractState>();
    // A FOUND deploy's state is read back from chain, so its era follows the HEAD rather than the
    // record: a contract deployed on v9 is served translated to v10 once the head crosses (#1872).
    // That is why this is its own type and not the FINALIZED one, which is built here and is v9.
    expectTypeOf<Extract<FoundPublic, { era: 'v9' }>>().toEqualTypeOf<Ledger9FoundDeployTxPublicData>();
    expectTypeOf<Extract<FoundPublic, { era: 'v9' }>['initialContractState']>().toEqualTypeOf<
      SerializedContractState<'v9' | 'v10'>
    >();
    expectTypeOf<Extract<FoundPublic, { era: 'v8' }>>().toEqualTypeOf<Ledger8FoundDeployTxPublicData>();
    expectTypeOf<Ledger8FoundDeployTxPublicData['initialContractState']>().toEqualTypeOf<SerializedContractState>();
  });

  it('keeps a deployed contract usable wherever a found contract is expected', () => {
    expectTypeOf<Ledger9DeployedContract<Twin018>>().toMatchTypeOf<Ledger9FoundContract<Twin018>>();
    expectTypeOf<Ledger9DeployedContract<Twin018>['deployTxData']['public']>().toEqualTypeOf<Ledger9FinalizedDeployTxPublicData>();
  });
});

declare const verifierKey: VerifierKey;
declare const providersAny: Ledger9ContractProviders;
declare const eitherEraMaintenance: FinalizedMaintenanceTxData;

describe('the maintenance functions select their era by the artifact, and answer in that era', () => {
  it('answers a ledger 8 artifact with the ledger 8 record', () => {
    expectTypeOf(
      submitInsertVerifierKeyTx(providers016, contract016, contractAddress, 'increment', verifierKey)
    ).resolves.toEqualTypeOf<Ledger8FinalizedMaintenanceTxData>();
    expectTypeOf(
      submitRemoveVerifierKeyTx(providers016, contract016, contractAddress, 'increment')
    ).resolves.toEqualTypeOf<Ledger8FinalizedMaintenanceTxData>();
    expectTypeOf(
      submitReplaceAuthorityTx(providers016, contract016, contractAddress)(currentSigningKey)
    ).resolves.toEqualTypeOf<Ledger8FinalizedMaintenanceTxData>();
    expectTypeOf<Ledger8FinalizedMaintenanceTxData['public']['era']>().toEqualTypeOf<'v8'>();
  });

  it('returns either maintenance result until the compiled artifact era is known', async () => {
    type Result = Ledger9FinalizedMaintenanceTxData | Ledger10FinalizedMaintenanceTxData;
    expectTypeOf(
      submitInsertVerifierKeyTx(providersAny, compiledContract018, contractAddress, 'increment', verifierKey)
    ).resolves.toEqualTypeOf<Result>();
    expectTypeOf(
      submitRemoveVerifierKeyTx(providersAny, compiledContract018, contractAddress, 'increment')
    ).resolves.toEqualTypeOf<Result>();
    expectTypeOf(
      submitReplaceAuthorityTx(providersAny, compiledContract018, contractAddress)(currentSigningKey)
    ).resolves.toEqualTypeOf<Result>();
    const circuit = createCircuitMaintenanceTxInterface(providers018, 'increment', compiledContract018, contractAddress);
    const circuits = createCircuitMaintenanceTxInterfaces(providers018, compiledContract018, contractAddress);
    const contract = createContractMaintenanceTxInterface(providers018, compiledContract018, contractAddress);
    expectTypeOf(await circuit.insertVerifierKey(verifierKey)).toEqualTypeOf<Result>();
    expectTypeOf(await circuits.increment.removeVerifierKey()).toEqualTypeOf<Result>();
    expectTypeOf(await contract.replaceAuthority(currentSigningKey)).toEqualTypeOf<Result>();
  });

  it('pins maintenance to the era of a found or deployed handle', () => {
    type V10 = Ledger10FoundContract<Twin018> | Ledger10DeployedContract<Twin018>;
    type V9 = Ledger9FoundContract<Twin018> | Ledger9DeployedContract<Twin018>;
    type V10Circuit = V10['circuitMaintenanceTx']['increment'];
    type V9Circuit = V9['circuitMaintenanceTx']['increment'];
    expectTypeOf<V10Circuit['insertVerifierKey']>().returns.resolves.toEqualTypeOf<
      Ledger10FinalizedMaintenanceTxData
    >();
    expectTypeOf<V10Circuit['removeVerifierKey']>().returns.resolves.toEqualTypeOf<
      Ledger10FinalizedMaintenanceTxData
    >();
    expectTypeOf<V10['contractMaintenanceTx']['replaceAuthority']>().returns.resolves.toEqualTypeOf<
      Ledger10FinalizedMaintenanceTxData
    >();
    expectTypeOf<V9Circuit['insertVerifierKey']>().returns.resolves.toEqualTypeOf<
      Ledger9FinalizedMaintenanceTxData
    >();
    expectTypeOf<V9Circuit['removeVerifierKey']>().returns.resolves.toEqualTypeOf<
      Ledger9FinalizedMaintenanceTxData
    >();
    expectTypeOf<V9['contractMaintenanceTx']['replaceAuthority']>().returns.resolves.toEqualTypeOf<
      Ledger9FinalizedMaintenanceTxData
    >();
  });

  it('refuses a circuit the ledger 8 artifact does not declare', () => {
    // @ts-expect-error - 'decrement' is not a circuit of the ledger 8 counter
    void submitRemoveVerifierKeyTx(providers016, contract016, contractAddress, 'decrement');
  });

  it('takes the shared `{ tag, value }` key for a ledger 8 replacement, never the bare string', () => {
    // @ts-expect-error - the bare ledger 8 runtime string is internal; the public key is `{ tag, value }`
    void submitReplaceAuthorityTx(providers016, contract016, contractAddress)(ledger8SigningKey);
  });

  it('builds the ledger 8 interfaces keyed by the declared circuits', () => {
    expectTypeOf(createCircuitMaintenanceTxInterfaces(providers016, contract016, contractAddress)).toEqualTypeOf<
      Ledger8CircuitMaintenanceTxInterfaces<Counter016Contract>
    >();
    expectTypeOf(
      createContractMaintenanceTxInterface(providers016, contract016, contractAddress).replaceAuthority
    ).returns.resolves.toEqualTypeOf<Ledger8FinalizedMaintenanceTxData>();
  });

  it('narrows the record by narrowing the era', () => {
    const result = eitherEraMaintenance;
    // Every era's record: `FinalizedMaintenanceTxData` names all three, so narrowing it is what a
    // caller must do rather than assume one.
    expectTypeOf(result.public).toEqualTypeOf<FinalizedTxRead>();
    if (result.era === 'v8') {
      expectTypeOf(result.public.era).toEqualTypeOf<'v8'>();
    } else {
      // Still a union after ruling out v8: the post-fork eras are told apart at runtime.
      expectTypeOf(result.public.era).toEqualTypeOf<'v9' | 'v10'>();
    }
  });
});

describe('createCircuitCallTxInterface selects its era by the artifact, and answers in that era', () => {
  it('builds the ledger 8 interface for a ledger 8 artifact', () => {
    const callTx = createCircuitCallTxInterface(providers016, contract016, contractAddress, undefined);

    expectTypeOf(callTx).toEqualTypeOf<Ledger8CircuitCallTxInterface<Counter016Contract>>();
    expectTypeOf(callTx.increment()).resolves.toEqualTypeOf<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>>();
  });

  it('builds the current interface for a current-era artifact', () => {
    expectTypeOf(
      createCircuitCallTxInterface(providers018, compiledContract018, contractAddress, undefined)
    ).toEqualTypeOf<Ledger9CircuitCallTxInterface<Twin018>>();
  });

  it('keeps a single explicit contract type argument with concrete private state', () => {
    const calls = createCircuitCallTxInterface<Twin018>(providers018, compiledContract018, contractAddress, 'counter');
    expectTypeOf(calls).toEqualTypeOf<Ledger9CircuitCallTxInterface<Twin018>>();
    const containerCalls = createCircuitCallTxInterface<Twin018>(containerProviders, compiledContract018, contractAddress, 'counter');
    expectTypeOf(containerCalls.increment()).resolves.toHaveProperty('era').toEqualTypeOf<'v9' | 'v10'>();
  });

  it('refuses a neither-era contract', () => {
    // @ts-expect-error - neither a ledger 8 nor a current-era contract
    createCircuitCallTxInterface(providers016, neitherShapeContract, contractAddress, undefined);
  });

  it('takes the same argument count in both eras, so a short call is not reported in the other era', () => {
    // @ts-expect-error - the private state id is required, `undefined` included, as in the current era
    createCircuitCallTxInterface(providers016, contract016, contractAddress);
  });
});

describe('withContractScopedTransaction picks its overload from the type of the scope function', () => {
  it('accepts the flat provider alias for a ledger 9 scope', () => {
    const inferred = withContractScopedTransaction(containerProviders, async (txCtx) => {
      expectTypeOf(txCtx[ScopeEra]).toEqualTypeOf<'v9'>();
    });
    expectTypeOf(inferred).resolves.toHaveProperty('era').toEqualTypeOf<'v9'>();

    const scoped = withContractScopedTransaction<Twin018>(containerProviders, async (txCtx) => {
      expectTypeOf(txCtx).toEqualTypeOf<Ledger9TransactionContext<Twin018, 'increment'>>();
    });
    expectTypeOf(scoped).resolves.toEqualTypeOf<Ledger9FinalizedCallTxData<Twin018, 'increment'>>();
  });

  // The two provider types are the same structure, so only the scope function's parameter tells the
  // overloads apart. The ledger 9 overload is first, so existing untyped ledger 9 code keeps compiling.
  it('gives an untyped scope function the ledger 9 context, even with ledger 8 providers', () => {
    const scoped = withContractScopedTransaction(providers016, async (txCtx) => {
      expectTypeOf(txCtx[ScopeEra]).toEqualTypeOf<'v9'>();
    });

    expectTypeOf(scoped).resolves.toHaveProperty('era').toEqualTypeOf<'v9'>();
  });

  it('runs the ledger 8 overload for a scope function typed with the ledger 8 context', () => {
    expectTypeOf(
      withContractScopedTransaction(providers016, async (_txCtx: Ledger8TransactionContext<Counter016Contract, 'increment'>) => undefined)
    ).toEqualTypeOf<Promise<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>>>();
  });

  it('infers the ledger 8 context in withLedger8ContractScopedTransaction', () => {
    const scoped = withLedger8ContractScopedTransaction(providers016, async (txCtx) => {
      expectTypeOf(txCtx).toEqualTypeOf<Ledger8TransactionContext<Counter016Contract, 'increment'>>();
    });

    expectTypeOf(scoped).toEqualTypeOf<Promise<Ledger8FinalizedCallTxData<Counter016Contract, 'increment'>>>();
  });

  it('answers a ledger 8 call joining a scope with its unsubmitted execution data', () => {
    expectTypeOf(
      submitCallTx(
        providers016,
        { compiledContract: contract016, contractAddress, circuitId: 'increment' },
        ledger8Scope
      )
    ).toEqualTypeOf<Promise<Ledger8UnsubmittedCallTxData<Counter016Contract, 'increment'>>>();
  });
});
