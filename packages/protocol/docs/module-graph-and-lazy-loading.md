---
title: ModuleGraphAndLazyLoading
---

# The module graph and lazy loading

`@midnightntwrk/midnight-js-protocol` co-installs two ledger runtimes and a
ledger 8 toolchain, each carrying its own WASM artifact. Which of
them a consumer actually pays for is decided by the shape of the module graph:
which modules are build entries, which direction the imports run, and which
dependencies are reachable only through a dynamic import. This document
records those decisions, the tests that hold them in place, and the rule that
follows from them for how a function names a vendor's classes without importing
them.

The mechanism that exposes the v8 era — the `./v8` subpath, the relative
dynamic import, and the three ways the single sanctioned path is enforced — is
decided in `docs/adr/0004-lazy-v8-era-access-via-protocol-subpath.md`. This
document does not restate it; it records the parts of the graph that grew
around it.

## Every module directly under `src/` is a build entry

Every module directly under `src/` is a build entry paired with an `exports`
subpath. `export-surface.test.ts` is the gate: it reads the `exports` map out
of `package.json` and requires one subpath per top-level module under `src/`.

That is why the accessors do not sit at the top of `src/`. `loadLedger8Protocol` lives
in `lib/v8/load.ts` and `loadLedger8Engine` in `lib/v8/load-engine.ts`: both
are published through the root barrel instead of through a subpath of their
own, so neither may be a top-level module. It is also why the dynamic
specifiers read `../../v8.js` and `../../engine.js` rather than `./v8.js` and
`./engine.js`.

The same split applies to the engine. The implementation lives in
`lib/v8/engine.ts`, so it is not an entry of its own; `src/engine.ts`
re-exports it and is what rollup emits as `dist/engine.js`, the chunk
`loadLedger8Engine` reaches by dynamic import. Keeping it a separate entry is
what holds the ledger 8 `compact-runtime@0.16` glue and the
`@midnight-ntwrk/onchain-runtime-v3` WASM out of the package root.

The root also re-exports the option, parameter and result types of the era
facade's compose methods, and `INITIAL_LEDGER_PARAMETERS`, from
`lib/era/load-era.ts`. Without them a caller could not name what the facade
takes or returns, and could reach the constant only as a hand-written literal.
The constant is a plain string in a module that imports nothing at run time, so
the re-export adds nothing to the eager graph; `dist-laziness.test.ts` holds it.

`./prove`, `./transaction`, `./errors` and `./version` are leaf subpaths and are
deliberately not on the root barrel: the root links far more, and a consumer that
needs one of them should not link the rest. `./prove` keeps the ledger 8 runtime
behind the dynamic import in `loadLedger8Protocol`, so importing it does not load
the v8 WASM. `dist-laziness.test.ts` checks that `./transaction` does not link the ledger 8
runtime statically (it does link ledger 9); `./prove` has no such check.

## Where `LEDGER_ERAS` lives, and the cycle it avoids

`LEDGER_ERAS` is declared in `lib/shared/ledger-version.ts`, a leaf module
that imports nothing, and is re-exported unchanged by `version.ts`. Consumers import both
`LEDGER_ERAS` and `LedgerEra` from `version.ts` and from the root barrel.

Two modules need that set, and the dependency between them runs one way:
`version.ts` imports `errors.ts` for the error it throws, while `errors.ts`
imports only `lib/shared/cause-chain.ts` (itself a leaf) and types from this
file and `lib/shared/ledger-transaction.ts`. `errors.ts` needs `LedgerEra` to type the
era its composition failures name. Declaring the constant in `version.ts`
would therefore close a cycle.

Declaring it in `errors.ts` would not close a cycle, but it would put the era
vocabulary in the error module and make every reader of that vocabulary an
importer of errors. A leaf both modules can reach keeps the direction and the
ownership straight.

## `./v8` and `./v8/engine` are separate chunks

Two heavy dependency sets are reachable only through a dynamic import, and
each has its own entry chunk, because each pulls a different set of
ledger 8 dependencies:

- `./v8` — the multi-megabyte v8 ledger WASM (`@midnightntwrk/ledger-v8`,
  re-exported by `src/v8.ts`). The relative specifier in `lib/v8/load.ts`
  names this build entry, which rollup emits as its own chunk and links only
  through that dynamic import, so the v8 WASM loads on the first call to
  `loadLedger8Protocol` and not before.
- `./v8/engine` — the ledger 8 `compact-runtime@0.16` glue (installed under the
  `compact-runtime-ledger8` alias) and the
  `@midnight-ntwrk/onchain-runtime-v3` WASM. The relative specifier in
  `lib/v8/load-engine.ts` names the `./v8/engine` build entry the same way, so
  those two load only on the first call to `loadLedger8Engine` — never as a
  side effect of importing the package root. Evaluating `lib/v8/engine.ts` is
  what pulls them in, and that happens only on that import.

A consumer that only executes circuits and binds them onto v9 therefore never
instantiates the v8 ledger WASM at all: `createLedger8Engine` deliberately
does not acquire the v8 ledger module, so such a consumer never hard-depends
on ledger-v8 resolving either. The reason that surface does not need it is
recorded in [EraBoundary](./era-boundary.md).

## The only sanctioned runtime access

`loadLedger8Protocol()` is the only sanctioned runtime path to the v8 ledger era, and
`loadLedger8Engine()` is the only sanctioned runtime path to the engine's
public surface. Every other module in the package reaches ledger 8
through one of those two accessors, which is what keeps the number of physical
WASM copies at one and keeps the laziness a property of a single call site
rather than of a convention spread across files.

`lib/v8/load-engine.ts` re-exports engine option and result types type-only —
`ConstructorResultPojo`, `EncodedStateValue`, `Ledger8Engine`,
`Ledger8SigningKey`, `Ledger8EngineContract`, `Ledger8CircuitOptions`,
`Ledger8ConstructorOptions`, `TranscriptPojo`, `VerifierKeyReader` and
`WrapKeepStateCallOptions` — so a consumer holding a `Ledger8Engine` can
annotate a variable or write a helper without a second, subpath-gated import,
and without linking the engine chunk.

The list covers the execution methods: `executeConstructor(options:
Ledger8ConstructorOptions): Promise<ConstructorResultPojo>`
(`lib/v8/engine.ts`) has both its argument and its result type on the list
above. It does not cover `composeMaintenanceTx`: its input types
`Ledger8MaintenanceRequest` and `Ledger8MaintenanceUpdateRequest` are not
re-exported from the root. Import them with `import type` from `./v8/engine`,
which the ESLint gate allows.

## The tests that enforce each property

Each property above is pinned by a named suite rather than by convention:

- `export-surface.test.ts` — every top-level module under `src/` has an
  `exports` subpath, which is what makes "not an entry" the reason the
  accessors live under `lib/`.
- `v8-surface.test.ts` — no module under `src/` other than `lib/v8/load.ts`
  may import the v8 module at runtime. It reads past comments and type-only
  imports and re-exports, and resolves each relative specifier against the
  file naming it, so the `./v8/engine` build entry is never confused with the
  `lib/v8/engine.ts` sibling that shares its name.
- `dist-laziness.test.ts` — the index bundle must never link the v8 entry
  statically, and must never link the `./v8/engine` subpath,
  `@midnight-ntwrk/onchain-runtime-v3`, or the `compact-runtime-ledger8` glue
  alias statically either. It inspects the built rollup output, so it is the
  suite that proves erasure and chunking rather than assuming them, and the
  eager closure it scans is the set of modules a consumer pays for on
  `import`.
- `v8-load-engine-laziness.test.ts` — constructing the engine, and calling any
  of its methods, never acquires the v8 ledger module.

## Vendor types are imported with `import type`

Where a module names a vendor's types but must not link the vendor's module,
the import is type-only. `import type * as` is erased with the rest of the
type layer and links nothing; that is the same idiom `Ledger8Protocol` uses in
`lib/v8/load.ts`.

The rule is about values, not names. A value import of either era's module
would statically link that era's WASM into whatever bundle reaches the
importing module — which for ledger-v8 is exactly what
`dist-laziness.test.ts` forbids, and which for the other era would make a
consumer pay for a runtime it never calls. Naming a type does not: type-only
imports are erased. This is why the functions that need a vendor's classes at
runtime take them by injection instead of importing them, and why a module that
cannot name a single vendor type — `lib/shared/unshielded.ts`, which runs on
both eras — declares a structural slice rather than reaching for a value
import.

`lib/v8/executable.ts` is the counter-example that proves the rule's limit: it
needs `StateValue`, `ChargedState` and `ContractState` as VALUES, not as types,
so it takes a plain namespace import of the ledger 8 glue. That import is what
makes the module non-lazy, which is why it sits behind the subpath gate rather
than on the package's own graph.

## Naming a type versus importing a value at the envelope

`Ledger8ContractState` in `lib/era/envelope.ts` is the clearest case of the
distinction, because the module it names is one the package must not link
eagerly. Injection is still what gets the runtime into that module — that is
about not importing a value. The `import type * as` the declaration reads
through is erased and links nothing, which leaves the lazy acquisition path
the caller owns untouched. `lib/era/envelope.ts` sits inside the eager closure
`dist-laziness.test.ts` scans, and that suite is what proves the erasure.

`Ledger9ContractState` beside it is the same case, arrived at later: ledger 9
stopped being the current era when ledger 10 was bound, so its runtime is
lazily loaded too and the envelope must not import it as a value either. The
two injections are collected as `RetainedContractStates` — one member per
RETAINED era, which is exactly the set of eras that are not linked eagerly.

Each era's injection is now guarded by that era's own decoder rather than by
the dispatcher, so a decode never depends on another era's runtime being
usable: a v10 read does not require ledger 8's `ContractState` to be present,
which it did when ledger 8 was the only injected runtime.

## Injected vendor slices

A function that takes a vendor class by injection still has to name the shape it
expects, and this package makes that choice three ways — derived from the
vendor's own class, declared structurally, or narrowed. That whole topic,
including what each choice buys and how each slice is held to its vendor, is in
[InjectedVendorSlices](./injected-vendor-slices.md).
