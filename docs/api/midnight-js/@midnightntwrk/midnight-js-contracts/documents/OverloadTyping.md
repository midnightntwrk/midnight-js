[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../README.md) / OverloadTyping

# Typing the ledger 8 contract overloads

The four entry points of this package — `deployContract`,
`findDeployedContract`, `submitCallTx` and the call-transaction builder — accept
contracts from two Compact toolchains. The current one
(`compact-runtime@0.20`) hands over a `CompiledContract` container; the ledger 8
one (`compact-runtime@0.16`) hands over a raw contract instance. Both are
accepted through an ADDITIVE overload: a ledger 8 overload is declared alongside
the current-era overloads rather than replacing them.

This document records why the ledger 8 declarations are hand-written, what
discriminates the two eras at the type level, how the family expresses openness
without `any`, and why the ORDER of the overloads is load-bearing. The
declarations themselves live in `packages/contracts/src/ledger8-contract.ts`.

## Why the ledger 8 types are hand-written

They are not imported from the ledger 8 toolchain's output, even though it does
emit a `contract/index.d.ts`. That file describes ONE contract; this family is a
top type over every ledger 8 contract, and it has to be written in terms a
published package can carry — the generated declarations name
`@midnight-ntwrk/compact-runtime@0.16`, which this package does not depend on
and consumers are not required to install. So every ledger 8 declaration is
written from the real generated output, and is only as true as that reading.

That is why the family is pinned from both sides, and the two halves are one
unit:

- the compile assertions in
  `packages/contracts/src/test/typecheck/overloads.test-d.ts` prove the overloads
  discriminate the two eras, and that a real artifact's own generated
  declarations satisfy the family. They are typed from the `index.d.ts` shipped
  beside the fixture modules, so the family is checked against the compiler's
  view of real generated code rather than against a restatement of it;
- the runtime test, `packages/contracts/src/test/ledger8-contract.test.ts`,
  loads the real generated artifact and asserts what a declaration file cannot
  state: which members the constructor installs, and that none of them is async.

Neither half is optional. Without the runtime half the family is an unverified
guess about the emitted JavaScript. Without the compile half typed from the real
declarations, the family can drift from the runtime it describes and nothing
notices — which is exactly what #1312 was.

## What separates the two eras at the type level

Three things do, and they are listed in the order the COMPILER reaches them —
which is not the order of importance, and was measured rather than assumed:

1. **The circuit context**, and this is the one that actually fires for a real
   contract. `Ledger8Circuit` takes a `Ledger8CircuitContextArgument`, which
   names the four members the ledger 8 runtime's `CircuitContext` requires. The
   current runtime's much larger one requires seven — `callContext`,
   `queryContexts`, `gasCosts`, `zswapLocalStates`, `costModel`,
   `callProofDataTrace`, `events` — of which only `costModel` is shared, so six
   are absent and a current-era circuit is not assignable to it on a
   CONTRAVARIANT PARAMETER mismatch. The reverse fails the same way. That
   `costModel` is common to both eras is why it alone cannot discriminate them.
   This position is also where #1312 was: it used to take the descriptive
   `Ledger8CircuitContext`, whose `unknown` members are assignable in the wrong
   direction, so it rejected every ledger 8 contract too.
2. **Sync versus async.** Ledger 8 circuit members and `initialState`
   return plain objects; the current era's return `Promise`s. A
   `Promise<CircuitResults<...>>` has none of the four members
   `Ledger8CircuitResult` declares. This is the discriminator the declarations
   are DESIGNED around and the one the runtime predicate uses, but at the type
   level it is second in queue — it only gets a chance once the contexts agree.
   `overloads.test-d.ts` anchors it separately, in both directions, so
   relaxing either context type cannot quietly leave nothing holding the
   line.
3. **`impureCircuits` against the vendor top type.** The vendor's `Contract`
   interface declares only `witnesses`, `circuits`, `provableCircuits` and
   `initialState` — no `impureCircuits` — so `Contract.Any` fails
   `Ledger8Contract` on a missing member alone. Note this is a fact about the
   vendor INTERFACE, not about generated code: a real generated current-era
   contract does install `impureCircuits`, which is why it cannot be used as a
   runtime discriminator.

**The container** is what the current-era overloads take, and it is what keeps a raw
current-era instance from reaching them: a `CompiledContract` carries a `tag`
and a branded property that a plain object does not have.

`provableCircuits` deliberately does NOT discriminate. The real ledger 8
artifact sets BOTH `impureCircuits` and `provableCircuits`, so its presence says
nothing about which toolchain produced the contract.

## Openness without `any`

The vendor family reaches for `any` to get a "top" contract type that every
concrete contract satisfies. That is not available here, so the openness is
expressed by variance instead:

- parameter positions widen to `never`, which is assignable to anything, so
  contravariance always holds;
- every result position the private state does not flow through widens to
  `unknown`, to which everything is assignable, so covariance always holds.

The result is a genuine top type for ledger 8 that still excludes the
current era's shape, because a `Promise` has none of the members the ledger 8
results declare.

`Ledger8Circuit` and `Ledger8Witness` both widen their arguments to `never`.
What `Ledger8Circuit` does differently is declare its leading context
EXPLICITLY instead of folding it into the rest parameter, and two independent
decisions are at work in that signature:

1. **The explicit leading context** is what keeps `Parameters<T>` tuple-shaped,
   which is what lets `Ledger8CircuitParameters` destructure it as
   `[Head, ...infer Tail]`. A bare `(...args: never[])` makes `Parameters<T>`
   just `never[]`, which matches no such pattern — the era top type's `args`
   collapses to `never` and `AnyLedger8CallTxOptions` becomes uninhabitable.
2. **The argument TAIL is `never[]`, not `unknown[]`.** The circuit collections
   are function-typed `Record`s, so under `strictFunctionTypes` their parameters
   are checked CONTRAVARIANTLY. An `unknown[]` tail would require `unknown` to
   be assignable to the concrete argument type, so a real circuit such as
   `(context, coin: ShieldedCoinInfo)` would fail the `Ledger8Contract`
   constraint outright and its contract could not select the ledger 8
   overload at all. `never` is assignable to every type, so every real circuit
   satisfies it.

The two are independent: the tuple shape comes from (1), NOT from widening the
tail. Widening the tail to `unknown[]` for readability costs the feature its
argument-taking contracts. `overloads.test-d.ts` pins both directions against a
real zero-argument fixture and a real argument-taking one.

**Declare your ledger 8 collections as type ALIASES, not interfaces.**
`Readonly<Record<string, Ledger8Circuit>>` requires an implicit index
signature, and TypeScript gives one to an object type alias but not to an
interface. A consumer who writes `interface MyCircuits { ... }` gets
`Index signature for type 'string' is missing`, which mentions nothing about
eras — and because the failure is on the CONSTRAINT, the call then falls
through to the current-era overloads and reports something about `CompiledContract`
instead. Generated Compact declarations are written as aliases already, so this
matches real generated code, and the fixtures in
`packages/contracts/src/test/ledger8-fixture-types.ts` are now typed from the
generated declarations themselves rather than restating them.

**The context has TWO types, and the split is the same contravariance
argument.** `Ledger8CircuitContext` is the descriptive shape: its era-internal
members are `unknown`, so every real ledger 8 context is assignable TO it,
which is what `Ledger8CircuitParameters` needs in order to strip the leading
context off `Parameters<...>`. `Ledger8CircuitContextArgument` is what stands in
the circuit's PARAMETER position, where the assignability runs the other way:
the declared parameter must be assignable INTO the runtime's real
`CircuitContext`. `unknown` goes one way only, so reusing the descriptive shape
there meant no real artifact ever satisfied `Ledger8Contract` and every
ledger 8 overload was unreachable — the defect reported as #1312, which the
member list made visible (`costModel` was missing) but did not cause. Every
member of the argument type is `never`, which is assignable to whatever the
runtime declares, so the family does not have to restate the runtime's member
TYPES to accept a real circuit.

It is derived from `Ledger8CircuitContext` by a mapped type, so the two cannot
drift on a member — and it still gives the family its second, independent reason
to reject a current-era contract: it names only the ledger 8 runtime's four
required members, so six of the current runtime's seven are absent (see the list
above; `costModel` is the one they share).

`Ledger8CircuitContextArgument` is deliberately not on the package surface (it is
not re-exported from the index): it is uninhabited, so no caller can obtain one,
and a type nobody can hold has no place there.

Both directions are load-bearing, and each catches drift the other cannot. The
descriptive shape requires the real context to HAVE its members, so a member
removed upstream breaks the argument-stripping assertions; the argument shape
requires the real context to have NO MORE required members than those, so a
member added upstream breaks the conformance assertions. Because the member list
is the descriptive type's, it must be exactly the runtime's REQUIRED set: naming
a runtime-optional member (`gasLimit`) without `?` would silently collapse
`Ledger8CircuitParameters` to `never[]` for every ledger 8 contract.

The era-internal members of `Ledger8CircuitContext` — `currentQueryContext`,
`currentZswapLocalState` and `costModel` — are `unknown` because they are live
values of the previous runtime, and nothing outside that runtime may inspect
them. Unchanged by
ADR-0010, which publishes handles a caller RECEIVES: these are values the
framework builds and hands the runtime, and a caller has no way to construct one.
The same reasoning is
why `Ledger8CircuitParameters` strips the leading context: handing the caller
the raw `Parameters<...>` would oblige it to construct a live value of the
previous runtime. The current era's `Contract.CircuitParameters` strips its own
leading `CircuitContext` for the matching reason — the context is built by the
framework from provider data, never passed in by the caller.

## Overload order is load-bearing, and the last overload is left alone

Three separate things resolve from an overloaded function's LAST signature, and
all three were measured against this code rather than assumed:

1. `ReturnType<typeof f>`;
2. `Parameters<typeof f>`;
3. the error TypeScript prints when NO overload matches a call.

So every entry point declares its ledger 8 overload FIRST — where it cannot be
shadowed by a current-era overload — and leaves the overload that was already last exactly
where it was. Nothing is appended. `ReturnType` and `Parameters` therefore
report what they reported before the ledger 8 family existed, and a call
that matches nothing is still reported against a real current-era overload, which
names a real cause: a typo'd circuit id, a private state of the wrong type.

That last point is the one worth protecting, because a mistyped CURRENT-era call
is the common case and a ledger 8 call is the rare one.

`overloads.test-d.ts` pins it: that each ledger 8 overload is REACHABLE (a
ledger 8 call resolves to the ledger 8 result type, not merely
compiles), and that `ReturnType` AND `Parameters` on all four entry points still
report exactly what they reported at the base commit. Those two are what read
from the LAST signature, so an overload appended to the end of any of these lists
fails them. The diagnostic a failed call prints resolves from that same last
signature, and so moves only when they do; its exact wording is TypeScript's to
choose and is deliberately not pinned.

## Every overload carries its own TSDoc

TypeDoc gives a signature without a comment the comment of the first commented
sibling. One uncommented overload therefore publishes another overload's
caveat — for example the ledger 8 overload's — on the current-era overloads. So
every declared overload has its own comment, even a one-line one.

The function-level summary sits on the IMPLEMENTATION signature, because that is
where TypeDoc reads a function's summary from. Per-era detail belongs on each
declared overload, not there.

## Deploy option variants are siblings

The deploy options come in two variants: one with no private state, one that
names `privateStateId` and `initialPrivateState` together (see
[PrivateStatePairing](PrivateStatePairing.md)). Neither variant extends the other.

- **Why siblings.** Written as an intersection, a variant declaring
  `privateStateId: PrivateStateId` over a base declaring `privateStateId?: never`
  collapses that member to `never`, and the private-state variant can no longer
  be built. For ledger 8 the variants are interfaces, and an interface that
  redeclares the member is rejected as an incompatible extension. Either way,
  the pairing rule can only be stated with two siblings over a shared base.
- **Why the ledger 9 base is a type alias.** `args` reaches both ledger 9
  variants through the `Ledger9ContractConstructorOptionsWithArguments`
  conditional, and an interface cannot extend a conditional type.
- **Why `Ledger9DeployContractOptionsShared` is published.** TypeDoc inlines
  the members an interface inherits, but renders an unexported alias as bare
  text. Unpublished, it would drop `signingKey` and
  `additionalCoinEncPublicKeyMappings` from the reference of both variants.
- **Why the no-state variant declares the pair as `undefined`.** Left off the
  variant, `{ compiledContract, privateStateId: 'x' }` compiled: union
  excess-property checking admits a member declared on the sibling as long as
  one variant is satisfied, and `compiledContract` alone satisfies the no-state
  one. The constructor then ran against `undefined`, `undefined` was stored
  under the caller's id, and `initialPrivateState` was typed non-optional while
  actually undefined.
- **Why `args` is conditional on the whole union.** A constructor or circuit
  with no arguments has no `args` member at all, so the two eras agree about a
  zero-argument constructor. The conditional covers the whole union, so a
  constructor with parameters demands `args` on both variants. Written inside
  one branch only, the private-state variant would be the one shape a caller
  could not pass arguments on. A ledger 8 constructor can take arguments;
  denying them made a zero-argument constructor the only deployable one.

## A result's `circuitId` is the whole union, not `PCK`

`Ledger9FinalizedCallTxData.circuitId` is typed as the contract's whole
circuit-id union, not as the call's `PCK`. The type is reachable through
`Ledger9TransactionContext[Submit]`, so naming `PCK` in a property position
makes the context invariant in `PCK`. A scope is legitimately typed with the
union (`withContractScopedTransaction<C>` defaults it that way) while each call
made inside it names one circuit, and invariance refuses exactly that pairing.
`Ledger9SubmittedCallTx` has no scope on its path and names `PCK` precisely.

What catches a regression is the scoped-transaction test in `testkit-js-e2e`,
through the repo-wide `typecheck:tests`. An assertion in this package would not:
it needs a contract whose circuits differ in arity, and every ledger 9 fixture
here declares one no-argument circuit, so it would pass either way.

## There is no catch-all overload

Adding a last overload carrying `NEITHER_ERA_CONTRACT_MESSAGE` would have made every
mistyped current-era call report that the caller's perfectly ordinary contract
"is neither a ledger 8 nor a current-era generated contract" — a false
statement on the common path. An overload that is NOT last never renders at all, so placing one
earlier would only distort `ReturnType` and `Parameters`.

`NEITHER_ERA_CONTRACT_MESSAGE` is consumed by `EraMismatchError`, which
`resolveArtifactEra` raises when it is handed an object belonging to neither era. A
thrown error can carry full remediation text where a compiler diagnostic cannot,
which is why the text is not wired into an overload.

`NeitherContractShape` and `NeitherEraContractOptions` are the named shapes that
error reports against. Neither is constructed by anything; they exist so a
refusal has a name whose own definition says what went wrong.

The message is a runtime `const` rather than a bare literal inside
`NeitherContractShape` so the text is written ONCE and can be read by a runtime
consumer — the error above, and any test asserting on one — while `typeof` still
gives the type a string LITERAL member. It is not re-exported from the package
index: the error that carries it, `EraMismatchError`, is the consumer
surface, and that error IS exported — so a consumer narrows on the error rather
than comparing against the message. `overloads.test-d.ts` pins the wording
verbatim, and pins that a neither-era object really is refused by
`NeitherEraContractOptions` — the assignability fact the overloads rely on,
whether or not any overload spells it out.

## The runtime decision lives elsewhere

This file declares no era predicate. Telling the two eras apart at runtime is
`resolveArtifactEra` in `packages/contracts/src/internal/era.ts`, and it is the only
one — see [EraDispatch](../../midnight-js/documents/EraDispatch.md) for which answer each era carries, why
the era may not be inferred from generated code at all, why the check that
remains must not be "improved" to test the vendor's `CompiledContract` brand,
and what it refuses.

An earlier, provisional check tested for `impureCircuits` alone. It lived here,
answered `true` for a raw current-era contract instance, and could not close that
blind spot; `resolveArtifactEra` replaced it.

## Why a ledger 8 result is era-tagged

`Ledger8FinalizedCallTxData.txData` is a `FinalizedTxRead` rather than
a single-era record: the same ledger 8 contract is called as a v8
transaction before the fork and as a v9 keep-state transaction after it, so the
record it finalizes as carries the era that produced it. Providers take the
same transaction handle in both eras, which is why
`Ledger8ContractProviders` is the ordinary provider set keyed by a ledger 8
circuit id, and why there is no separate ledger 8 provider surface. Both
follow from `docs/adr/0006-version-tagged-payloads-at-provider-seams.md`,
`docs/adr/0014-build-provider-seams-from-per-era-handlers.md` and
`docs/adr/0024-hold-transactions-as-bytes-decoded-by-the-callers-ledger.md`.

## The weak-type trap in the shared options reader

The private-state half of a find's configuration is read through a STRUCTURAL
type, `FindContractPrivateStateConfig`, not through either era's own options
type. The rule it feeds is one rule, and the ledger 8 path reaches it holding a
`Ledger8FindDeployedContractOptions`.

Both of its members are optional, because the current era's three option
interfaces differ in which of them they declare and ledger 8's declares
both as optional. That makes it a WEAK type, and TypeScript refuses a source that
shares no property with a weak type — which is exactly
`Ledger9FindDeployedContractOptionsBase`, the commonest find of all.

Hence the `& object` on every use. It adds no member and disables no check other
than that one. Removing it does not loosen the type; it breaks the ordinary
current-era find.

## Two type-level tricks in the shared result unions

### `any` is restated as `unknown`, and that is not a restriction

`Contract.Any` is `Contract<any>`, so `Contract.PrivateState<Contract.Any>` and
`Contract.CircuitReturnType<Contract.Any, string>` both resolve to `any`.
Published unnarrowed, that hands a shared handler two members with checking
switched off — and a shared handler is precisely what these unions exist for.

`WithOpaqueCircuitValues` restates both as `unknown`. The ledger 8 variant answers
`unknown` for them already, so this puts the two variants on the same footing rather
than restricting one. A concrete result stays assignable, since every `Result`
and `PrivateState` is assignable to `unknown`. Narrow to one era, or to a
concrete instantiation, to get the precise types back.

### Why the ledger 8 narrowing falls back to an intersection

`Extract` is the right answer for a UNION, and the only answer that removes the
other era's variant. It is the wrong answer for a value whose `era` is the whole
`LedgerEra` union rather than one literal: there is no member to pick, so it
collapses to `never` and rejects every property access in the true branch.
`LedgerEra` is published, so that is a parameter callers write —
`NarrowedToLedger8` falls back to an intersection in exactly that case.

The tuple wrapper around the `extends` is what stops the conditional
distributing. Without it the conditional evaluates once per union member and
takes the fallback for all of them.

## The call entry point's provider set has two variants

`Ledger9SubmitCallTxProviders` names two variants because a call does not always need
private state. `Ledger9SubmitTxProviders` is `Ledger9ContractProviders` without
`privateStateProvider`, so a contract that declares no private state can be
called with a set that has none. Naming only `Ledger9ContractProviders` would demand a
provider such a caller has no reason to build.

The variant without the provider is valid only for options that name no
`privateStateId`. That pairing cannot be stated in the type, so it is enforced at
run time: naming an id without a `privateStateProvider` is refused with
`IncompleteCallTxPrivateStateConfig` before any provider is touched. That refusal
is what makes the narrowing inside these functions sound — remove it and the
narrowing becomes an unchecked assumption.

## Why the scope-context guard is type-parameterised

The internal `isTransactionContext` and `isLedger9ScopeContext` take type parameters so a caller
can narrow to ITS OWN context type instead of the widest one. `isTransactionContext` checks only
the scope brand, so it matches a context of either era; a caller that must tell the eras apart
reads `readScopeEra` first. Both default to the widest, so a caller
that supplies none behaves exactly as it did before the parameters existed.

The internal call sites do supply them. Their parameter union already names one
concrete context type, and narrowing to the widest there hands the widest onward
— which stopped type-checking as soon as `FinalizedCallTxData` named its circuit.
