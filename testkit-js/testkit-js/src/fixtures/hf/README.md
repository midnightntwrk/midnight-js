# Hard-fork fixtures

Fixtures for the ledger v8/v9 hard-fork migration work. Every fixture is a
well-formed `ContractState`-shaped byte blob, committed as lower-case hex
text, for the **`counter` contract** — the smallest contract in the
upstream hard-fork prototype (a single `round: Counter` ledger cell, one
nullary circuit `increment()`), chosen for minimal size (repo precedent:
WASM-fixture coverage timeouts on large fixtures). Every fixture deserializes
as a `ContractState` on at least one ledger version — none of them fail at
the envelope-tag check by design; where a fixture exists to probe a failure,
that failure is pushed as deep as the fixture's construction allows (a
version-tag mismatch, a corrupted payload, or — for the mis-dispatch
negative — a foreign key inside an otherwise-valid operation slot, deferring
the failure to execution).

Source of truth for every claim below is `generators/*.mjs` (mint scripts,
runnable) plus throwaway, not-committed `generators/.probe*.mjs` scripts used
while authoring this fixture set to verify every deserialize outcome quoted
here against the real `@midnightntwrk/ledger-v8@8.1.2` /
`@midnightntwrk/ledger-v9@1.0.0-rc.3` packages — nothing below is guessed.

> **On provenance paths.** Where a fixture is described as ported from
> `spike-dapp-hf/…`, that is an internal hard-fork prototype repository, not a
> public one: the paths record *where the bytes came from* so the port can be
> audited internally, and are not resolvable from outside the project. Every
> behavioural claim in this file is reproducible from the committed bytes and
> the two ledger packages named above, without access to that repository.

## Consuming these fixtures

The whole tree below `src/fixtures/hf/` is **published** with
`@midnightntwrk/testkit-js`. The build copies it verbatim into
`dist/fixtures/hf/`, and `src/fixtures-hf.ts` resolves it relative to its own
module URL, so the same accessors work from source inside this repo and from
the installed package outside it:

```ts
import {
  HF_FIXTURE_NAMES,
  hfFixturePath,
  hfFixturesManifest,
  readHfFixture
} from '@midnightntwrk/testkit-js/fixtures-hf';

const bytes = readHfFixture('state-v8.hex');                    // Uint8Array
const era = hfFixturesManifest['state-v8.hex'].protocolVersion; // 1000000
const source = hfFixturePath('twin-contract/counter.compact');  // absolute path
```

`readHfFixture` covers the ten `.hex` states. Everything else in this tree —
every compiled contract and its source, the transcripts, the frozen
private-state store, `fixtures.json`, this README — is reached by path through
`hfFixturePath`. The sections below are the enumeration; this sentence is
deliberately not a second one. Both accessors throw rather than
returning a placeholder: an unknown fixture name, a path that climbs out of the
fixture directory, a missing file and a hex file that is not whole hex are all
errors. `hfFixturesManifest` is validated against `HF_FIXTURE_NAMES` at import,
so a manifest that has drifted fails immediately instead of at first lookup.

Two things to know about what ships:

- **`generators/` is deliberately excluded.** The mint scripts import the
  `ledger-v8`/`ledger-v9` devDependencies, which a consumer of the published
  package does not get. They stay a repo-only tool; see
  [Regenerating](#regenerating).
- **The compiled contract `index.js` files are data, not modules.** In
  particular `counter-016/compiled/contract/index.js` expects
  `@midnight-ntwrk/compact-runtime@0.16`, which nothing in this repo installs
  under that name
  (see [Version pin note](#version-pin-note-deviation-from-the-brief-with-evidence)).
  Read these files, do not `import` them.
- **Their `index.d.ts` siblings are imported, but only in-repo.** They name
  `compact-runtime-ledger8`, an alias that exists in THIS workspace and not in
  an installed consumer's, so they will not resolve for you — the same caveat as
  the `index.js` above, one level up. `packages/contracts` imports them
  type-only to type its ledger 8 fixtures; see [`counter-016/`](#counter-016).

## Fixtures

| File | protocolVersion | Mint path | What it is |
|---|---|---|---|
| `state-v8.hex` | 1000000 | mint (npm, cheap) | `state-v8-v6-envelope.hex` bridged through `ledger-v8`'s `ContractState` (`Ledger8ContractState.deserialize(bytes).serialize()`), the same bridge the upstream `spike-dapp-hf/island-3/driver/src/assemble.ts:59-60` uses (not in this repo). **Finding:** byte-identical to its input — ledger-v8's codec accepts the v6-tagged envelope unchanged. |
| `state-v8-v6-envelope.hex` | 1000000 | golden (ported) | Raw `compact-runtime-0.16` `ContractState.serialize()` output. Tag `contract-state[v6]`. Ported verbatim from `spike-dapp-hf/island-3/driver/tests/builder/fixtures/downcast-v8.hex` (byte-identical across islands 1/2/3 and `ts-downcast/`). |
| `state-migrated-v9.hex` | 2000000 | golden (ported) | A real ledger-8→9 migrated contract state. Tag `contract-state[v8]`. Ported verbatim from `spike-dapp-hf/island-3/driver/tests/builder/fixtures/migrated-v9.hex`. Produced upstream by the prototype's Rust simulator's `migrate-8-to-9` state translation. |
| `state-migrated-v9-merkle.hex` | 2000000 | mint (npm, cheap) | Synthetic (not a real migration): a hand-built, rehashed `StateBoundedMerkleTree` wrapped in a `ContractState`, built only from `@midnightntwrk/ledger-v9`'s public API. Deserializes cleanly with `ledger-v9`. |
| `state-tampered-keyset-v8to9.hex` | 2000000 (claimed) / 1000000 (actual payload) | derive | `state-v8-v6-envelope.hex` with only the tag's version digit flipped `'6'→'8'`. |
| `state-tampered-keyset-v9to8.hex` | 1000000 (claimed) / 2000000 (actual payload) | derive | `state-migrated-v9.hex` with only the tag's version digit flipped `'8'→'6'`. |
| `state-tampered-bytes.hex` | 2000000 | derive | `state-migrated-v9.hex` with one payload byte bit-flipped past the header. |
| `state-both-keys.hex` | null (ambiguous by design) | derive | `state-v8-v6-envelope.hex` ++ `state-migrated-v9.hex` concatenated — both envelope tags in one blob. |
| `state-reexpressed-v10.hex` | 3000000 | mint (npm, cheap) | **Not a migration, and not a ledger 10 golden** — see below. The operation registry of `state-v8-v6-envelope.hex` re-expressed as a ledger 10 `ContractState`, carrying the golden's own `takeDown` and `post` verifier keys byte for byte. Tag `contract-state[v9]`. This is what `reexpressOperationsForLedger10` builds when a pre-fork contract is called on a ledger 10 head. |
| `state-co-v2-only-foreign.hex` | 2000000 | mint (npm, cheap) | Mis-dispatch negative: a full, well-formed `ContractState` (deserializes cleanly on `ledger-v9`) whose `increment` operation slot carries a FOREIGN verifier key — borrowed from the golden `state-migrated-v9.hex`'s real `post` operation (a different, real migrated circuit, not built from the ledger 8 counter artifacts). Fails later, at execution, not at decode. |

`fixtures.json` repeats this table machine-readably, plus the exact envelope
tag / claimed-vs-actual era for each, plus `status` (`valid` / `synthetic` /
`tampered` / `foreign-key`).

### protocolVersion scheme

Scheme: `node-major * 1_000_000 + node-minor * 1_000`. v8-era fixtures use
`1_000_000` (node 1.x, pre-fork); v9-era fixtures use `2_000_000` (node 2.x,
post-fork); v10-era fixtures use `3_000_000` (node 3.x, post-second-fork).
`state-both-keys.hex` has no single valid value by construction (it wears both
tags) and is recorded as `null`.

### Why there is no ledger 10 golden

`state-migrated-v9.hex` is a REAL ledger-8→9 migration, ported from the
prototype's Rust simulator. **Nothing in this repository can produce its ledger
10 counterpart**, and `state-reexpressed-v10.hex` does not claim to be one:

- `@midnightntwrk/ledger-v10` exposes no state-migration entry point — there is
  no API here that takes a ledger 9 state and returns the ledger 10 state the
  chain would have written.
- No contract in this tree is compiled against the ledger 10 on-chain runtime.
  Every compiled artifact declares `onchain-runtime-version 4.0`, which is
  ledger 9, so a real ledger 10 constructor run is not reproducible either.

So the v10 fixture is `synthetic`, in the same category as
`state-migrated-v9-merkle.hex`, and carries real data for the one thing it is
for: the verifier keys that cross the fork. It holds **no ledger data** — a
real migration would carry both — and the fixture suite asserts that, so the
distinction cannot quietly erode. If a simulator ever produces a real
ledger-9→10 migration, add it as a new golden; do not relabel these bytes.

## Verified decode matrix

Every fixture was actually fed to both `@midnightntwrk/ledger-v8`'s and
`@midnightntwrk/ledger-v9`'s `ContractState.deserialize` while authoring this
set. All ten outcomes:

| Fixture | `ledger-v8.ContractState.deserialize` | `ledger-v9.ContractState.deserialize` |
|---|---|---|
| `state-v8.hex` | ACCEPT | THROW (tag `v6` != `v8`) |
| `state-v8-v6-envelope.hex` | ACCEPT | THROW (tag `v6` != `v8`) |
| `state-migrated-v9.hex` | THROW (tag `v8` != `v6`) | ACCEPT |
| `state-migrated-v9-merkle.hex` | THROW (tag `v8` != `v6`) | ACCEPT |
| `state-tampered-keyset-v8to9.hex` | THROW (tag `v8` != `v6`) | THROW ("failed to fill whole buffer" — the v6 payload is not a valid v8 payload) |
| `state-tampered-keyset-v9to8.hex` | THROW ("deserialized storage graph not in normal form") | THROW (tag `v6` != `v8`) |
| `state-tampered-bytes.hex` | THROW (tag `v8` != `v6`) | THROW ("out of range for u64") |
| `state-both-keys.hex` | THROW ("Not all bytes read...4692 bytes remaining") | THROW (tag mismatch at offset 0) |
| `state-co-v2-only-foreign.hex` | THROW (tag `v8` != `v6` — this fixture is v9-era only) | **ACCEPT** (shape-positive — see "The mis-dispatch fixture" below) |
| `state-reexpressed-v10.hex` | THROW (tag `v9` != `v6`) | THROW (tag `v9` != `v8`) |

`state-reexpressed-v10.hex` was added after ledger 10 was bound and is the one
row with a third column: it ACCEPTS on `@midnightntwrk/ledger-v10`, and is
refused by both older decoders above. Ledger 10 gave the contract state its own
tag (`contract-state[v9]`), unlike the ledger parameters and the zswap chain
state, which it shares — see issue #1865.

**Every fixture that is meant to fail at decode does fail closed, on both
decoders — no silent-accept was found among them.** `state-both-keys.hex` in
particular shows `ledger-v8`'s deserializer validates full-buffer consumption
(it does not silently stop after the first complete message and ignore
trailing bytes). `state-co-v2-only-foreign.hex` is the one fixture in this
table that is SUPPOSED to accept on `ledger-v9` — see below for why, and
where its failure actually lives. This is the strongest empirical
evidence this fixture set provides about how the two deserializers behave
across the fork boundary.

### The mis-dispatch fixture (`state-co-v2-only-foreign.hex`)

Minted (`generators/mint-co-v2-foreign.mjs`) as: a fresh, blank
`ContractState` (`StateValue.newNull()` data — the ledger payload doesn't
matter for this fixture's purpose) with one operation registered under the
counter's own circuit name, `increment` — but the `ContractOperation`
object registered there is not built from anything in `twin-contract/`. It
is the REAL `post` operation `ContractState.deserialize('state-migrated-v9.hex').operation('post')`
returns: bboard's own, genuinely migrated, pre-fork-compiled verifier key
(the single-slot `op.v2` shape, migrated via
`source.v2 -> op.v2`; `ContractOperation`'s plain `verifierKey` getter is
documented as exposing "only the latest available version"). Verified
(`generators/mint-co-v2-foreign.mjs`'s own self-check, run at mint time, plus
the smoke test): the result deserializes cleanly with `ledger-v9`
(`operations()` returns `['increment']`), and its `verifierKey` bytes are
confirmed to differ from `twin-contract/compiled/keys/increment.verifier` —
genuinely foreign, not just relabeled.

This is deliberate: `downcastV9StateForExecution` (`downcast.ts`) reads
*only* `.data` (the `StateValue`), never `.operations()` — so this fixture
cannot and does not fail at down-convert. Nor does the mere presence check
upstream `assemble.ts` (not in this repo) uses (`state.operation(circuitId) === undefined ? throw :
...`) catch it — the slot IS populated. The mismatch is only observable at
the next step: attempting to actually prove/verify a real `increment` call
against this state's `increment` slot, which is keyed for a completely
different circuit. That later, deterministic, typed failure (a verifier-key
mismatch at proof-verification time) is the engine-level test this fixture
feeds; minting it is out of scope here (it needs a real proof-server round
trip), so this fixture supplies only the well-formed-but-booby-trapped STATE
input for that test to consume.

## Tampered fixtures

The byte-level offsets `generators/mint-tampered-and-derived.mjs` uses,
spelled out (all four are reproducible, documented byte surgery on a real
golden — see the file itself for the exact code):

- **`state-tampered-keyset-v8to9.hex`**: `state-v8-v6-envelope.hex` with only
  the tag's single ASCII version digit flipped, `'6' -> '8'`, at the offset
  found by `indexOf('[v') + 2` (offset 25 for this golden). Everything else
  is untouched.
- **`state-tampered-keyset-v9to8.hex`**: `state-migrated-v9.hex`, same
  technique, digit flipped `'8' -> '6'` (offset 25).
- **`state-tampered-bytes.hex`**: `state-migrated-v9.hex` with one payload
  byte XORed with `0xff` at `headerLen + 32` (offset 57), tag left intact.
- **`state-both-keys.hex`**: `state-v8-v6-envelope.hex` bytes followed
  immediately by `state-migrated-v9.hex` bytes, concatenated — no offset
  math, just `Buffer.concat`.

None of these four are states a real chain could ever produce; each probes
exactly one failure mode (schema-tag lie, payload corruption, or envelope
over-read). See "Verified decode matrix" above for what actually happens
when each is fed to both ledgers' `ContractState.deserialize`.

## Mint-path decisions (per the brief's (a)/(b)/(c) order)

For the two "hard" fixtures (`state-migrated-v9.hex`,
`state-migrated-v9-merkle.hex`), the brief mandated checking, in order:

- **(a) Does `ledger-v9` expose a migration entry point?** Checked
  `node_modules/@midnightntwrk/ledger-v9/ledger-v9.d.ts` for
  `migrate`/`from_v8`/`upgrade`. Only hit: `upgradeFromTransient(transient:
  Value): Value` — an unrelated Zswap-value helper, not a state migration.
  **(a) FAILED** for both fixtures.
- **(b) Does the spike already have committed golden migrated-state hex?**
  `find . -iname '*.hex'` across `spike-dapp-hf` found exactly two hex
  fixtures, present identically in all of islands 1/2/3 and `ts-downcast/`:
  `downcast-v8.hex` (tag `v6`) and `migrated-v9.hex` (tag `v8`) — see
  `island-3/driver/tests/builder/downcast.test.ts`, which uses them exactly as
  this task needs (a real migrated state, and a v6-envelope negative).
  **(b) SUCCEEDED for `state-migrated-v9.hex`** (and, as a bonus, for
  `state-v8-v6-envelope.hex`, which the brief also needed). **(b) FAILED for
  `state-migrated-v9-merkle.hex`** — no small tree-bearing golden exists (only
  the large `bboard`/`shielded-hf` fixtures carry a Merkle tree, and copying
  one would violate the minimal-size mandate).
- **(c) Build the spike's Rust simulator.** Not attempted: (b) already
  supplied `state-migrated-v9.hex`, and `state-migrated-v9-merkle.hex`'s actual
  requirement — a `ContractState` whose `StateValue` contains a
  `BoundedMerkleTree` that deserializes cleanly with `ledger-v9` — turned out
  to be mintable directly from `ledger-v9`'s public `StateBoundedMerkleTree`/
  `StateValue` API (see `generators/mint-migrated-v9-merkle.mjs`), with no
  dependency on any specific contract's compiled ledger schema (the
  down-convert's rehash step is contract-agnostic — it recurses the generic
  `StateValue` algebra). (c) was therefore never time-boxed or attempted.

## `twin-contract/`

`twin-contract/counter.compact` is the spike's counter contract, copied
verbatim from
`spike-dapp-hf/island-3/tests/tester/fixtures/counter/counter.compact`.

`twin-contract/compiled/` is that same source **recompiled with a v9-era
toolchain** — a one-off snapshot taken with `compactc 0.33.0-rc.2` (fetched via
`yarn fetch-compactc` per `packages/compact`), reporting
`compiler-version: 0.33.0`, `language-version: 0.25.0`,
`runtime-version: 0.18.0-rc.1`, `ledger-version: ledger-9.1.0.0-rc.3`. It is
not regenerated by `yarn turbo compact`, so it stays pinned to those versions
while the repo's own toolchain moves on (`.envrc` now pins
`COMPACTC_VERSION=0.37.0`, and root `resolutions` pins
`@midnight-ntwrk/compact-runtime` to `0.22.0` — see "Version pin note"
below). Its `checkRuntimeVersion('0.18.0-rc.1')` guard therefore rejects the
repo's current runtime: tests read only its paths and `keys/`, never the module
itself. Contrast the spike's own artifacts (compiler `0.31.1`, runtime
`0.16.0`, pre-fork).

**PS-schema identity confirmed**: `twin-contract/compiled/compiler/
contract-info.json`'s `ledger`/`circuits` sections are structurally identical
to the spike's own compiled counter (`island-3/tests/tester/fixtures/counter/
out/compiler/contract-info.json`) — same single ledger field
(`round`, index `0`, exported, storage `Counter`), same single circuit
(`increment`, impure, proof, no arguments, empty tuple result). Only the
compiler/language/runtime version numbers differ, as expected for a "compiled
under the current toolchain" twin.

> **That identity does NOT extend to private state, because there is none.**
> Both sides declare `"witnesses": []`, and witnesses are the only members that
> read or write private state — so this pair pins the *public* schema and says
> nothing about a private one. It also cannot execute under this repo's runtime
> (see the version pin note below). Anything needing real private state, or a
> current-toolchain build that actually runs, wants
> [`private-counter-016/` and `private-counter-twin/`](#private-counter-016-and-private-counter-twin)
> instead.

`twin-contract/compiled/keys/increment.verifier` is used as the KNOWN-GOOD
key in the smoke test, to confirm `state-co-v2-only-foreign.hex`'s embedded
key is genuinely foreign (see "The mis-dispatch fixture" above) — that
fixture is NOT keyed with it.

## `counter-016/`

`counter-016/compiled/contract/index.js` is the spike's own `counter.compact` recompiled
with the spike's **original, pre-fork toolchain** (`compiler-version: 0.31.1`,
`language-version: 0.23.0`, `runtime-version: 0.16.0` — from the spike's own
`island-3/tests/tester/fixtures/counter/out/compiler/contract-info.json`), as
opposed to `twin-contract/compiled/`, which is the SAME source recompiled with
a v9-era toolchain (`compactc 0.33.0-rc.2`, `runtime-version:
0.18.0-rc.1`). The two are not interchangeable: `twin-contract/compiled/` emits
0.18-era (async) codegen and cannot run against a `compact-runtime@0.16`
instance; `counter-016/` emits the sync codegen the ledger 8 pre-fork engine
(`packages/protocol/src/lib/v8/executable.ts`) actually exercises, and is the
fixture `v8-executable.test.ts` runs `increment` against.

Ported verbatim (byte-for-byte, only source-map generation trimmed — same
"drop the map, keep the module minimal" precedent as `twin-contract/`) from
`spike-dapp-hf/island-3/tests/tester/fixtures/counter/out/contract/index.js`
(git blob `405a68179e4cfb3fb6307486461df7879ab508f3`). The contract source
itself is unchanged from `../twin-contract/counter.compact` — a single
`round: Counter` ledger cell with one nullary circuit `increment()` — so it is
not duplicated here.

Originally only the compiled contract module was ported. The rest of the
artifact set — `contract/index.d.ts`, `compiler/contract-info.json`, `keys/`
and `zkir/` — is now generated here rather than ported, because nothing can be
proved or deployed on a pre-fork chain without the keys, which left the FR8
end-to-end positive and the AC0 scenario gated at unit tier.

**The declaration file IS committed, with one line changed.** `compactc 0.31.1`
emits `contract/index.d.ts` beside the module; it was left uncommitted until
#1312, which is the defect that decided the question. `contracts`'s ledger 8
type family is hand-written, and its compile-time tests used a hand-written
stand-in for this artifact -- a stand-in written in terms of the family, so it
agreed with the family whatever the family said and could not fail when the two
drifted. They drifted: `Ledger8CircuitContext` was missing `costModel`, a
required member of `compact-runtime@0.16`'s `CircuitContext`, and no real
artifact satisfied `Ledger8Contract` at all. `packages/contracts/src/test/ledger8-fixture-types.ts`
now imports these declarations instead. The same applies to
`private-counter-016/`, the only fixture that declares a witness, for the same
reason one member over.

The one change is the import specifier: `@midnight-ntwrk/compact-runtime` ->
`compact-runtime-ledger8`. It is not cosmetic and it is not optional. The root
`resolutions` pin the bare name to the CURRENT era (`0.20.0`), so left as
emitted the declarations would resolve to the wrong runtime's `CircuitContext`.
That is loud rather than silent -- the conformance assertions in
`packages/contracts/src/test/typecheck/overloads.test-d.ts` go red -- but it
fails somewhere that says nothing about a specifier, which is why the rewrite is
pinned directly. The alias is this
repo's own install of the same ledger 8 `@midnight-ntwrk/compact-runtime@0.16.0`
(see `packages/protocol/package.json`), which is the only way to name 0.16 here.
`ledger8-contract.test.ts` asserts both halves of that rewrite on the committed
bytes.

Regenerate with the same toolchain that produced the ported module:

```bash
cd testkit-js/testkit-js-e2e
COMPACT_TAG_PREFIX=compactc-v COMPACT_ASSET_PREFIX=compactc_v \
  COMPACT_REPO=LFDT-Minokawa/compact yarn fetch-compactc --version=0.31.1
COMPACTC_VERSION=0.31.1 yarn run-compactc \
  ../../testkit-js/testkit-js/src/fixtures/hf/twin-contract/counter.compact <out>
```

**Provenance is corroborated, not asserted.** The `contract/index.js` that
command emits is byte-identical to the module ported from the spike (the only
difference is the trailing `//# sourceMappingURL` comment, which the port
retains and a fresh compile without map generation does not). So the committed
artifacts demonstrably belong to the committed module.

The keys are 20 KB and the zkir 8 KB, within the minimal-size mandate.
`coin-receiver-016/` is deliberately left without keys: its ZKIR-v2 prover key
is **5 MB**, nothing needs it yet, and committing it would blow that mandate for
no current caller. Regenerate it on demand with the same command against
`coin-receiver-016/coin-receiver.compact`.

**A finding worth carrying (verified 2026-09-07).** Every `compactc` this repo
can fetch — 0.31.1, 0.33.0 and 0.34.0-rc.0 — emits a **byte-identical** prover
key, verifier key and zkir for `increment()`: all ZKIR `"version": {"major": 2}`
under a `midnight:verifier-key[v6]:` envelope. Two consequences. Keep-state is
helped: key material does not change across the toolchains, so a pre-fork
contract's preserved key is what a current build would produce anyway. AC3's
negative is blocked: "a V3 proof fails against a preserved `co.v2` key" cannot
be built from `twin-contract/` as committed, because its keys are v2 as well.
Producing a genuine V3 key means running the bundled `zkir-v3 compile` against
the emitted zkir deliberately; `compactc` alone will not do it.
`counter-016-artifacts.ut.test.ts` carries this as a canary that goes red if a
toolchain ever starts emitting V3 by default.

None of the generated files are read at import time; the module's only own-time dependency is a bare
`@midnight-ntwrk/compact-runtime` import, satisfied in tests by redirecting
that specifier (module-registry-scoped to the one test file that imports this
fixture) to this repo's own `compact-runtime-ledger8` — the same ledger 8
`@midnight-ntwrk/compact-runtime@0.16.0`, installed under an alias so it can
coexist with the root's `0.20.0` pin (see
`packages/protocol/package.json`).

The `compiled/` path segment (mirroring `twin-contract/compiled/`) is not
cosmetic: `.licenserc.yaml`'s `paths-ignore` excludes `**/compiled/**` from
the Apache-2.0 license-header check, which this ported-verbatim upstream
artifact — same as `twin-contract/compiled/contract/index.js` — must not
carry.

`counter-016/increment-transcript.golden.json` is a golden regression
reference for the transcript `executeCircuit` (`lib/v8/executable.ts`) produces
when running `increment()` against this contract's freshly-constructed
initial state (`round: 0`). The spike carries no recorded transcript fixture
of its own to port, so this one was minted once, directly from
the retired `v8-execute.test.ts`'s own real execution against this ported artifact
(no proving involved — circuit execution through `compact-runtime@0.16` is
fully deterministic), and is committed as JSON with bigints written as
`` `${n}n` ``-suffixed strings and byte arrays as lower-case hex (the two
value kinds an `AlignedValue`/`Op` tree carries that JSON has no native
encoding for). `preContractState`/`postContractState`/`privateStateAfter` are
excluded from the golden — they carry live `ChargedState` WASM objects, not
plain data — the transcript's post-state is instead asserted directly in the
same test via the contract's own `ledger()` projector (`round` goes `0n` →
`1n`).

## `private-counter-016/` and `private-counter-twin/`

The **witness-bearing** pair, and the only fixtures here that carry genuine
private state. `twin-contract/counter.compact` declares **no witness at all**
(`contract-info.json`'s `witnesses` is `[]`, and so is
`coin-receiver-016`'s) — witnesses are the only members of a compiled Compact
contract that read or write private state, so a dApp built on either of them
holds nothing a private-state continuity test could carry. A round trip driven
off that pair would be `{}` in, `{}` out.

`private-counter-twin/private-counter.compact` is `twin-contract/counter.compact`
plus one witness:

```compact
export ledger round: Counter;

witness localIncrement(): Uint<16>;

export circuit increment(): [] {
  round.increment(disclose(localIncrement()));
}
```

`localIncrement()` reads the step out of the dApp's own private state, so
executing `increment()` calls the witness, threads the private state through the
runtime, and lets the witness hand a **new** private state back — which is what
makes the state a test persists something the ledger 8 toolchain really
produced, rather than the caller's own object passed through by reference (which
is all `counter-016` can offer, since nothing there ever touches private state).

**One source, two builds — this is the point of the pair.** Both were compiled
from the single committed `.compact` file, with `--skip-zk` (nothing here proves;
see below):

| Directory | Compiler | Language | Runtime | Codegen |
|---|---|---|---|---|
| `private-counter-016/compiled/` | 0.31.1 | 0.23.0 | **0.16.0** | sync (ledger 8, pre-fork) |
| `private-counter-twin/compiled/` | 0.37.0 | 0.29.0 | **0.22.0** | async (current) |

The two `contract-info.json` files are **identical apart from those three
version fields** (plus `compiler-commit`, which compilers from 0.35.0 on add) — same single circuit, same single ledger cell, same single
witness — which is the machine-checkable form of the "PS-schema-identical twin"
claim, and is asserted rather than assumed (see below).

**Both builds EXECUTE**, and that is the difference from `twin-contract/`. The
ledger 8 build runs against the ledger 8 engine
(`packages/protocol/src/lib/v8/executable.ts`, reached through `loadLedger8Engine()`),
exactly as `counter-016` does. The twin's declared runtime is **the one this
repo resolves** (root `resolutions` pins `@midnight-ntwrk/compact-runtime` to
`0.22.0`), so unlike `twin-contract/` — pinned to `0.18.0-rc.1` and
therefore refused by its own `checkRuntimeVersion` guard — this twin's module
can be imported and driven. A cross-window test can consequently hand the
post-fork build the very private state the pre-fork build wrote and watch it
read the same meaning out of it.

That coupling is committed **as a gate, not as decoration**: the consuming test
asserts `private-counter-twin`'s declared `runtime-version` equals the runtime
the repo actually resolves, so bumping `compact-runtime` without recompiling
this fixture fails with a named assertion instead of a version-mismatch throw
from deep inside the twin's own module body. The ledger 8 side is pinned to the
literal `0.16.0` for the same reason.

Consumed by `testkit-js/testkit-js/test/cross-window.ut.test.ts`, which drives
one `increment()` on each side of the fork and carries the private state between
them through a real `LevelPrivateStateProvider`. It lives here rather than beside
that provider because it needs both compact runtimes in hand at once, and
`eslint.config.mjs`'s version-identity gate exempts testkit-js for exactly that
reason while `packages/**` — test files included — is gated.

**Deliberately NOT a regeneration of `twin-contract/`.** That fixture's
`increment.verifier` bytes and its `contract/index.js` / `index.d.ts` are
consumed as typecheck and known-good-key fixtures across `packages/contracts`
and `packages/protocol` — `grep -rl twin-contract packages/` answers *how many*
at the time of asking, and the answer has only ever grown. None of them executes it,
so its inability to run under 0.20 costs them nothing, while recompiling it
would change the key bytes and the codegen shape underneath all of them. It is
left exactly as it is.

**What is committed, and what is not.** `contract/index.js` and
`compiler/contract-info.json` on both sides, plus `contract/index.d.ts` on the
LEDGER 8 side only — the same set `counter-016/` and `coin-receiver-016/` carry,
and for the same reason: `packages/contracts` types its ledger 8 fixtures
from it, and this is the only fixture that declares a WITNESS. It carries the
same one-line specifier rewrite as the other two. The current-toolchain side
needs none, since nothing types a fixture from it. No `keys/`, no `zkir/`, no
`contract-manifest.json`: nothing here
proves, so proving keys would be dead weight, and only the newer compiler emits
a manifest, so committing one would break the pair's symmetry for a file nothing
reads.

`index.js` is committed verbatim **except for its trailing
`//# sourceMappingURL=index.js.map` line, which is deleted** — the one departure
from the older fixtures, and a deliberate one. Those keep the line with no
`.js.map` beside it, which makes Vitest print a red `ENOENT ... index.js.map`
block on every run that imports them; two more of those, in a suite whose output
is otherwise clean, reads like a failure in a CI log. Deleting exactly that one
line is the same trim `twin-contract/`'s recipe already applies to the `.js.map`
file itself, and it costs nothing: a recompile still diffs against the committed
artifact with that single line as the only difference, which is the property the
"byte-verbatim" rule was protecting.

**A consumer who wants to RUN these needs the runtime.** The fixture tree ships
with `@midnightntwrk/testkit-js`, but `@midnight-ntwrk/compact-runtime` is a
devDependency of that package, not a dependency — so importing either
`contract/index.js` from an installed copy fails to resolve its own
`@midnight-ntwrk/compact-runtime` import unless the consumer has one in their own
tree. That is true of every compiled contract here; it matters for this pair
first, because it is the only one a consumer would plausibly want to execute
rather than read. The ledger 8 side additionally needs a real 0.16 instance,
which no consumer resolves from that specifier by default — see the redirect the
consuming test uses.

The `compiled/` path segment matters for the same reason it does elsewhere:
`.licenserc.yaml`'s `paths-ignore` excludes `**/compiled/**` from the Apache-2.0
header check, which generated code must not carry. The `.compact` source carries
no header either — `.licenserc.yaml`'s `paths` does not list `**/*.compact`, and
neither `counter.compact` nor `coin-receiver.compact` carries one.

**Not in `fixtures.json`, on purpose.** The manifest covers the ten `.hex`
state fixtures and nothing else, and `fixtures-hf.ts` validates its key set
against `HF_FIXTURE_NAMES` at import — so adding a contract directory to it
would fail every consumer at load. Compiled contract fixtures are documented
here and reached by path through `hfFixturePath`, exactly as `counter-016/`,
`twin-contract/` and `coin-receiver-016/` are.

**Keep the source file's name.** The generated code bakes `private-counter.compact`
into the witness's own type-error messages, with line numbers; renaming or
reflowing the source without recompiling both builds would leave those messages
pointing at the wrong place. The consuming test pins the source's SHA-256, so
editing it without recompiling fails there with the regeneration recipe named in
the failure message — the version gates only compare the two builds to each
other and cannot see a source that has moved out from under both of them.

`private-counter-016/` carries a short `README.md` of its own pointing back at
that shared source, since nothing else in that directory says where its contents
came from.

## `pre-fork-private-state-store/`

A small LevelDB database written by this repo's own private-state provider and
then **frozen** — the one fixture here that is not about the ledger's schema at
all, but about the envelope private state is stored IN.

Why it exists: every other private-state round trip in this repo writes and
reads with the same build, in the same process. A change to the persistence
envelope — superjson's encoding, the AES framing, the PBKDF2 parameters, the
salt record — moves both halves of such a round trip together, so the suite
stays green while every store an earlier release wrote becomes unreadable. This
is measured, not asserted: with the KDF iteration count changed by one, the
provider's own unit suite passes clean and only the test that reads these
frozen bytes fails.

| File | What it is |
|---|---|
| `store/` | The database. As committed: `CURRENT`, `MANIFEST-000004`, `000005.ldb`, `000006.log`, about 1.3 KB — but LevelDB picks its own file names and count, so a re-mint will differ. `LOCK`/`LOG`/`LOG.old` are runtime files, are `.gitignore`d, and are not committed. |
| `ENVELOPE.md` | The generation log, and the rules for changing it. Read it before touching anything here. |

One private state, under one contract address and state id, holding a bigint, a
`Uint8Array` and a `Map` — the three kinds JSON cannot carry, which is what makes
a decode regression visible. Nothing more: this is a fixture, not a corpus.

**Everything in it is synthetic and it is safe to publish.** The password is the
consuming suite's own fixed test constant, committed in plain sight next to the
ciphertext; `secretKey` is the bytes `0x00..0x1f` in order; the nullifiers are
two made-up strings; the salt was minted for this fixture alone. There is no key
material here that means anything outside this suite. It is not a captured
artifact from any wallet, and its password must not be copied anywhere.

**Regenerating it is how you ACCEPT a break, not how you fix a red test.** If
the consuming test fails against these bytes, the finding is that this checkout
can no longer read private state an earlier release wrote — a dApp user's own
state, unreadable after an upgrade. Re-minting makes the failure disappear along
with the evidence. `ENVELOPE.md` sets out what accepting the break requires, and
the suite enforces the part that can be enforced: it compares the digest recorded
in that note with the bytes on disk, so a regeneration that does not record a new
generation fails. `generators/mint-pre-fork-store.mjs` is deliberately **not**
wired into `generate-all.mjs`, so nothing re-mints it as a side effect of
regenerating something else.

Read by `testkit-js/testkit-js/test/cross-window.ut.test.ts`, which copies
`store/` to a temporary directory first — LevelDB writes `LOCK` and `LOG` into
any directory it opens, and the fixture has to stay untouched.

## `coin-receiver-016/`

The one thing `counter-016/` cannot exercise: a circuit that **receives a
shielded coin in-contract**. Twelve lines of Compact
(`coin-receiver.compact`) — `receiveShielded(coin)` followed by
`pot.writeCoin(coin, kernel.self())` into a `QualifiedShieldedCoinInfo` cell.

That shape is the point, not the contract. Receiving registers the coin's
commitment with the runtime; writing it back has to *qualify* the coin, which
needs the INDEX that commitment was recorded at. So a transcript from this
circuit **cannot be partitioned** unless the commitment indices the runtime
recorded travel with the call — which is what
`packages/protocol/src/test/era-partition-received-coin.test.ts` asserts, in
both directions, on both eras. `counter-016` moves no coins and reaches none
of it.

Deliberately NOT the spike's `micro-dao` (`island-3/driver/src/contracts/micro-dao/`),
which has the same receive path inside a 239 KB, 11-circuit artifact with
witnesses, a Merkle tree, minting and voting phases — none of which this
tests. This fixture is 26 KB and its source is readable in one screen.

**Compiled in this repo, not ported** — the one provenance difference from
`counter-016/`. The `compact` toolchain manager offers the same compiler the
spike used, so there was nothing to port:

```
compact compile --skip-zk \
  testkit-js/testkit-js/src/fixtures/hf/coin-receiver-016/coin-receiver.compact \
  <tmpdir>
```

with `compact` on version **0.31.1**, which reports `language-version 0.23.0`
and `runtime-version 0.16.0` — the same toolchain triple as `counter-016/`
(and as the spike's own DAO artifact). `contract/index.js`,
`contract/index.d.ts` and `compiler/contract-info.json` are committed: no
`keys/`, no `zkir/` (nothing here proves, and the call's key location hashes
whichever registered key the test supplies — `twin-contract`'s
`increment.verifier`). The declaration carries the same one-line specifier
rewrite as `counter-016/`'s, for the same reason.

`compiler/contract-info.json` is committed **as a gate, not as decoration**:
the test asserts `runtime-version: 0.16.0` and `compiler-version: 0.31.1` on
it, so a recompile with the repo's own pinned `compactc` (0.35.x → runtime
0.20, async codegen) fails loudly instead of silently producing an artifact
that never reaches the code under test.

The artifact is committed byte-verbatim, including its trailing
`//# sourceMappingURL=index.js.map` line with no `.js.map` beside it — same as
`counter-016/`, so a recompile can be diffed against it directly. That line
makes Vitest print a "could not read map file" block on any run that imports the
artifact; nothing imports it in this package's own unit suite, so testkit's
output is clean, and it shows up wherever the artifact is actually driven. No
list of those places is given here on purpose — the claim this paragraph
replaced named a count, went stale, and its replacement named one package and
went stale again. `grep -rl 'counter-016' packages/` answers it at the time of
asking. The `private-counter` pair deletes that line instead — see its section
above for why the two differ.

The `compiled/` path segment matters for the same reason it does under
`counter-016/`: `.licenserc.yaml`'s `paths-ignore` excludes `**/compiled/**`
from the Apache-2.0 header check, which generated code must not carry.

### The three recorded `coin-receiver-016` fixtures

Three fixtures were added beside the compiled artifact so that a **coin-moving
call can be driven without a ledger 8 runtime**. They are minted, and on every
run re-verified against a live execution, by
`packages/protocol/src/test/era-record-coin-receiver.test.ts` — the same
provenance pattern as `counter-016/increment-transcript.golden.json`, which was
itself minted from the retired `v8-execute.test.ts`'s own real execution.

| File | What it is |
|---|---|
| `coin-receiver-016/receive-coin-transcript.recording.json` | The `TranscriptPojo` the real `compact-runtime@0.16` runtime produces for `receive_coin`, with the state it ran against. Values are TAGGED — `{"__bigint"}`, `{"__bytes"}` (lower-case hex), `{"__map"}` — because unlike the counter golden this recording is *decoded* and fed back to a real ledger, and `partitionContext.block.parentBlockHash` is a genuine hex string sitting beside genuine byte arrays. |
| `coin-receiver-016/state-v6-envelope.hex` | A real ledger 8 `ContractState` (`contract-state[v6]`) whose `.data` is the state that same constructor built, with `receive_coin` registered. The state a pre-fork call is dispatched against. |
| `coin-receiver-016/state-v9.hex` | The same primary state as a current-era `ContractState` (`contract-state[v8]`), with `receive_coin` registered. The state a post-fork keep-state call is dispatched against. |

Neither `.hex` is reachable through `readHfFixture` — that accessor covers the
ten top-level state fixtures. Reach these by path, through `hfFixturePath`.

> **The recording substitutes NO members.** It used to freeze
> `partitionContext.block.secondsSinceEpoch` and `.lastBlockTime`, because the
> glue stamped the wall clock when a circuit context was built and the engine
> took no clock — so a recording that kept them would have been a different file
> on every run. `executeCircuit` now takes the execution clock as an input
> (`Ledger8CircuitOptions.nowSeconds`), so the recording is the runtime's own
> output end to end. The minting suite asserts that it matches a live execution,
> and that it still composes on **both** eras.

> **THE VERIFIER KEY IN BOTH ENVELOPES IS A STAND-IN, AND IT IS NOT THE COIN
> RECEIVER'S KEY.** `coin-receiver-016` ships no `keys/` — nothing in this repo
> proves against it — so both envelopes register
> `twin-contract/compiled/keys/increment.verifier` under `receive_coin`. That
> key belongs to a **different circuit**. It is used only because a
> `ContractOperation`'s setter validates a real, tagged verifier-key blob and
> rejects arbitrary bytes, so the slot cannot be filled with a placeholder. Any
> pre-proving key check driven off these fixtures therefore passes **only
> because both sides of the comparison use the same stand-in**: it exercises the
> check as wiring and says nothing about this circuit's real key. Do not read
> these envelopes as carrying a genuine `receive_coin` key, and do not use them
> to argue anything about key provenance. Contrast
> `state-co-v2-only-foreign.hex`, which wears a foreign key deliberately in
> order to FAIL.

## Regenerating

```
node testkit-js/testkit-js/src/fixtures/hf/generators/generate-all.mjs
```

To regenerate the three recorded `coin-receiver-016` fixtures (they are minted
from a real execution inside a test, not by a generator script — see their
section above):

```
MINT_HF_FIXTURES=1 yarn --cwd packages/protocol vitest run src/test/era-record-coin-receiver.test.ts
```

runs every mint/derive script and overwrites the eight non-golden `.hex`
files in place. `state-v8-v6-envelope.hex` and `state-migrated-v9.hex` have no
generator (there is nothing to regenerate — they are golden ports); to update
them, re-copy from a newer spike checkout and re-run
`generate-all.mjs` (the tamper/derive scripts read the goldens back in, so
they stay consistent automatically).

To recompile `coin-receiver-016/` (needs the ledger 8 compiler — see its
section above for why the version is not negotiable):

```
compact list                      # 0.31.1 must be installed
compact compile --skip-zk testkit-js/testkit-js/src/fixtures/hf/coin-receiver-016/coin-receiver.compact /tmp/coin-receiver-out
cp /tmp/coin-receiver-out/contract/index.js            testkit-js/testkit-js/src/fixtures/hf/coin-receiver-016/compiled/contract/
cp /tmp/coin-receiver-out/compiler/contract-info.json  testkit-js/testkit-js/src/fixtures/hf/coin-receiver-016/compiled/compiler/
```

To recompile `twin-contract/`:

```
yarn fetch-compactc   # from packages/contracts/, once, if packages/compact isn't built yet — run `yarn turbo run build --filter=@midnightntwrk/midnight-js-compact` first
node packages/compact/dist/run-compactc.cjs testkit-js/testkit-js/src/fixtures/hf/twin-contract/counter.compact testkit-js/testkit-js/src/fixtures/hf/twin-contract/compiled
rm testkit-js/testkit-js/src/fixtures/hf/twin-contract/compiled/contract/index.js.map   # trim: not needed, keeps the fixture minimal
```

To recompile the `private-counter` pair — **both sides, from the one source,
always together**, or the pair stops being a pair:

```
compact list          # 0.31.1 must be installed, for the ledger 8 side
# The ledger 8 side comes from a `compact`-installed toolchain; the current side
# comes from the one THIS REPO pins (`.envrc`'s COMPACTC_VERSION), because that
# is the version whose `runtime-version` the consuming test gates on. Fetch it
# once, from packages/contracts/, if packages/compact/managed/ has no such
# directory yet:
#   yarn fetch-compactc
# The `*` is the platform triple `compact` installs under.
SRC=testkit-js/testkit-js/src/fixtures/hf/private-counter-twin/private-counter.compact
DST=testkit-js/testkit-js/src/fixtures/hf
~/.compact/versions/0.31.1/*/compactc          --skip-zk $SRC /tmp/private-counter-016
packages/compact/managed/0.37.0/compactc   --skip-zk $SRC /tmp/private-counter-cur
cp /tmp/private-counter-016/contract/index.js           $DST/private-counter-016/compiled/contract/
cp /tmp/private-counter-016/compiler/contract-info.json $DST/private-counter-016/compiled/compiler/
cp /tmp/private-counter-cur/contract/index.js           $DST/private-counter-twin/compiled/contract/
cp /tmp/private-counter-cur/compiler/contract-info.json $DST/private-counter-twin/compiled/compiler/
# Drop the trailing map comment from both -- see "What is committed" above.
perl -0pi -e 's{\n?//\# sourceMappingURL=index\.js\.map\n?\z}{\n}' \
  $DST/private-counter-016/compiled/contract/index.js \
  $DST/private-counter-twin/compiled/contract/index.js
```

The current-side compiler is whichever one emits the `runtime-version` the repo
resolves; the repo-pinned `0.37.0` is the one that emits `0.22.0` today, and the
consuming test asserts that coupling, so a mismatch is caught rather than
discovered at import. Beware the near-miss: `compact`'s own `0.34.0` install
directory carries an `-rc.0` suffix and emits `0.19.0-rc.0`, which the gate
rejects -- take the current side from `packages/compact/managed/` rather than
from `~/.compact/versions/`. Do not copy `index.js.map` or `zkir/` across: neither
is committed.

To re-mint `pre-fork-private-state-store/` — **read
`pre-fork-private-state-store/ENVELOPE.md` first.** Doing this is a decision to
let private state written by earlier releases stop being readable, not a way to
clear a red test, which is why it is not part of `generate-all.mjs`:

```
cd testkit-js/testkit-js
# Without the flag the script refuses and changes nothing. It verifies it can
# read the state back before the bytes become a fixture, removes LevelDB's
# runtime files (LOCK/LOG/LOG.old -- but NOT the numbered NNNNNN.log, which is
# the write-ahead log and holds the state), and prints the digest to record.
node src/fixtures/hf/generators/mint-pre-fork-store.mjs --accept-envelope-break
# then add a generation section to ENVELOPE.md -- at the TOP, above the existing
# ones -- recording that digest and what the break means for a user holding an
# older store. The suite reads the FIRST recorded digest and compares it with
# the bytes, so this step cannot be skipped and the section cannot go at the end.
```

## Version pin note (deviation from the brief, with evidence)

The brief asked for `@midnightntwrk/ledger-v8` **and**
`@midnight-ntwrk/onchain-runtime-v3`/`compact-runtime@0.16.0` as
`testkit-js/testkit-js` devDependencies, to mint the v6/v8-envelope fixtures
directly on the 0.16 stack. This repo's root `package.json` `resolutions`
already pins `@midnight-ntwrk/compact-runtime` to `0.22.0` repo-wide —
installing `0.16.0` alongside it would be silently overridden by Yarn's
resolution, not actually give a 0.16 runtime. Since mint-path (b) already
supplied both fixtures that would have needed the 0.16 stack (as goldens),
`compact-runtime@0.16.0` / `onchain-runtime-v3` were never added as
dependencies here — only `@midnightntwrk/ledger-v8@8.1.2` and
`@midnightntwrk/ledger-v9@1.0.0-rc.3` (the latter already pinned by the root
`resolutions`) were added, and both are the only packages any generator here
actually imports.

## npm/registry note

The user's global `~/.npmrc` routes `@midnight-ntwrk` and `@midnightntwrk` to
GitHub Packages with tokens that may not resolve public npm packages. This
repo uses **Yarn Berry** (`nodeLinker: node-modules`), which ignores
`~/.npmrc` entirely and uses `.yarnrc.yml` instead. `.yarnrc.yml` declares
no scope registry, so both `@midnight-ntwrk/*` and `@midnightntwrk/*`
packages resolve from the default public registry (npmjs) without any
`.npmrc`/`.yarnrc.yml` change.
