---
title: EraBoundary
---

# The era boundary

`@midnightntwrk/midnight-js-protocol` puts one boundary between a caller and
the two ledger eras it supports. On one side a caller holds a `LedgerEraFacade`
object, or — for the operations only ledger 8 can perform — a
`Ledger8Engine`. On the other side sit two WASM toolchains that must never be
mixed. This document records why that boundary is shaped the way it is: how the
surface is split between the two objects, and how each side is acquired.

## What may cross the boundary

What is allowed across the era boundary is decided in
`docs/adr/0010-publish-era-handles-alongside-their-plain-data.md`. The half that
governs THIS boundary is the strict one: the era-agnostic facade trades plain data
only, encoded at the crossing point. The `structuredClone` gate in
`src/test/era-parity.test.ts` records that rule but does not enforce it — a
`wasm-bindgen` handle clones without throwing, so the gate would pass one
through, and the ADR says so. What that ADR relaxes is one
layer up — the framework's era-SPECIFIC result types publish handles
alongside their plain-data members. It also
records why the rule is a transport guarantee and not an immutability one; where
this package does need immutability it freezes the object itself, see
[SharedTableDiscipline](./shared-table-discipline.md). This document does not
restate the rule; it records how the surface is split and acquired given it.

## One surface, the same on both eras

Both eras expose the SAME methods with the same signatures. Which era a
`LedgerEraFacade` object is bound to is readable from `LedgerEraFacade.version` and nowhere
else — a caller that has resolved the era for a record (see
`protocolVersionToLedger` in `packages/protocol/src/version.ts`) hands that
value to `loadLedgerEra` once and then writes era-agnostic code.

The four operations on `LedgerEraFacade` are the era-symmetric ones:

| Operation | Why it is era-symmetric |
|---|---|
| `extractState` | Both eras read a state envelope they wrote. |
| `decodeContractState` | Both eras decode to the same plain-data shape. |
| `composeCallTx` | Both eras compose a call, with the same inputs. |
| `composeDeployTx` | Both eras compose a deploy, with the same result shape. |

Reading a contract state and composing a call or a deploy are era-symmetric
operations: both eras do them, with the same inputs and the same result shape,
so they belong on the era facade (`packages/protocol/src/lib/era/era.ts`) where
a caller can reach them without knowing which era it holds.

## What sits on `Ledger8Engine` instead

`Ledger8Engine` is scoped to what only ledger 8 can do. What is left
there after the era-symmetric operations have moved to the facade is the
fork-crossing work:

| Operation | Why it cannot sit on the era facade |
|---|---|
| `executeCircuit` | Runs a pre-fork circuit, on a state either era's reader may have decoded. Asynchronous. |
| `executeConstructor` | Runs a pre-fork constructor. Asynchronous. |
| `composeMaintenanceTx` | Composes an unproven v8 maintenance update, built and signed by compact-js's ledger 8 executable. Asynchronous. |
| `wrapKeepStateCall` | Binds a pre-fork transcript natively onto v9. |

`reexpressOperationsForLedger9` and `reexpressOperationsForLedger10` were engine
methods once and are not any more: both take era-neutral entry points and are
named by the era they WRITE, so neither belongs to ledger 8. They sit on the
package barrel beside the facade, and a ledger 9 artifact calling onto a ledger
10 head reaches one without loading ledger 8 to do it.

`Ledger8Engine` is the public surface `createLedger8Engine` builds: the
ledger 8 EXECUTION capabilities. No method there takes a runtime or
module parameter — the ledger 8 toolchain is reached by the execution layer
itself rather than captured in closure when the engine is built.

## Why the engine does not acquire the v8 ledger module

`createLedger8Engine` deliberately does NOT acquire the v8 ledger module.
Nothing on its surface needs it — call and deploy composition live on the era
facade (`packages/protocol/src/lib/era/era.ts`), which acquires the module
itself when a caller asks for the v8 era.

A consumer that only executes circuits and binds them onto v9 therefore never
instantiates the multi-megabyte v8 WASM, and never hard-depends on ledger-v8
resolving. That property is gated by `v8-load-engine-laziness.test.ts`.

## One memo slot per era

`loadLedgerEra` is memoised per era, so the ledger 8 WASM is
instantiated at most once per process. `loadLedger8Protocol` and `loadLedger8Engine`
memoise their own imports for the same reason, one slot each.

The memoisation is one slot per era, not one shared slot. A shared slot would
hand the second caller whichever era happened to be asked for first, silently
reading one era's bytes with the other era's runtime — the exact confusion this
facade exists to remove.

## A failed acquisition is deliberately not memoised

A FAILED v8 acquisition is not memoised. In `loadLedgerEra` the rejection
propagates unchanged — already a `Ledger8RuntimeMissingError` carrying the
underlying cause — and the next call retries, so a repaired install does not
stay broken for the life of the process.

The same rule holds one level down, at each accessor:

- In `loadLedger8Protocol`, a failed load is not memoised: the rejection propagates as
  `Ledger8RuntimeMissingError` and the next call retries the import.
- In `loadLedger8Engine`, a failed load is not memoised either: the next call
  retries the import.

The shared reason is that a module-resolution or instantiation failure is
usually a property of the install, not of the call. Caching the rejection would
convert a repairable environment problem into a process-lifetime one.

## Acquisition is hoisted, so the era methods stay synchronous

`createLedger8Era` acquires ledger 8 through `loadLedger8Protocol` — the
only sanctioned runtime path to it — and binds it into closure, so the era's
own methods stay synchronous. `createLedger9Era` does exactly the same through
`loadLedger9Protocol`.

Hoisting the acquisition there, rather than deferring it into each method, is
what makes the eras symmetrical. It costs a consumer of one era nothing:
asking for an era IS the observation of that era, and nothing reaches these
functions until someone does.

`Ledger8Engine` is not built this way. `createLedger8Engine` does not acquire
the v8 ledger module (see above), and the members that run compact-js — `executeCircuit`,
`executeConstructor` and `composeMaintenanceTx` — are asynchronous, because
compact-js builds them on `Effect.tryPromise`, which `runSync` cannot discharge.
No `Effect` reaches a caller: every value crossing the surface is plain data or
an era handle. `wrapKeepStateCall` stays synchronous: the engine acquires
ledger 9 up front and binds it in, for the same reason the era facades do.

`reexpressOperationsForLedger9` and `rebuildLedger9ExecutableState` are the two
that could NOT stay synchronous. They are reached from the package barrel
rather than from an already-acquired facade, so each acquires ledger 9 itself.
`reexpressOperationsForLedger10` stays synchronous, because ledger 10 is the
current era and is linked eagerly — which is the whole distinction.

Ledger 10 is the only era that needs no hoisting: `createLedger10Era` is wholly
synchronous, because `@midnightntwrk/ledger-v10` is this package's CURRENT era
and is already linked by the package root, so there is nothing to acquire and
nothing that can fail there.

The result is that every era facade hands back an object whose methods are
synchronous, for eras whose acquisition costs are not remotely alike.

## `loadLedgerEra` is the entry point

`loadLedgerEra` is the only sanctioned way to reach either era's operations.
Pass the version resolved from a record or from the network head (see
`protocolVersionToLedger` in `packages/protocol/src/version.ts`) rather than a
string chosen by hand.

## The v8 era composes exactly one call

The two eras are not equivalent in `composeCallTx`, and the difference is
deliberate rather than hidden: ledger 8 composes exactly one
call. One shape the facade allows is not expressible on that era and is refused
rather than silently narrowed — a call tree with more than one entry.

The limit is not a missing feature of this package. A cross-contract call is a
ledger-9-only feature that a pre-fork contract cannot emit at all, so the
ledger 8 has no call tree to compose, and composing only the first entry
would drop the rest without a word. The refusal is raised
(`ComposeOptionError` on `'calls'`), never worked around.

## Unproven output only

`composeCallTx` answers with the bytes `Transaction.serialize()` produces before
`.prove()` is ever called, alongside the guaranteed/fallible split each call was
built from. Proving needs a proving provider and a running proof server, neither
of which this boundary has.

The split is on the answer because it is also on the way in: a call's Zswap
offer arrives as a factory the composer calls back with that split, never as
ready-made bytes. A coin has to be routed into the segment its movement belongs
to, and until the transcripts are split there is no segment to route by — so
there is deliberately no shape of this call that builds an offer before one
exists. Being handed the split is what the boundary guarantees; using it remains the
factory's own responsibility.
