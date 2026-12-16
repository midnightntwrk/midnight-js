# Ledger 10 adoption — work analysis and phase plan

Status: **draft for review**. Written 2026-12-15 against `main` at `17ba88cfd`.

This is the sizing and sequencing document for bringing ledger 10 into midnight-js. It does not
replace [era-lifecycle.md](./era-lifecycle.md), which is the authoritative *mechanical* checklist
("Add an era", 27 steps, each marked compiler / lint / manual). This document adds what that
checklist cannot know:

- which upstream artifacts actually exist today, and which do not;
- what ledger 10 changes in its own API, measured against ledger 9;
- the hazards that are **not** caught by the compiler, found while reading the current code;
- the one design decision that has to be made before any code is written;
- an ordering of the work into phases with real gates between them.

Read [era-lifecycle.md](./era-lifecycle.md) first. Everything below assumes it.

---

## 1. Where the repository already is

| Fact | Evidence |
|---|---|
| `@midnightntwrk/ledger-v10` is already a dependency, pinned at `1.0.0-rc.0` | `packages/protocol/package.json:113` (devDependency) |
| That pin is the **newest ledger 10 build that exists** | npm has only `0.0.0-tp.0`, `1.0.0-alpha.1`, `1.0.0-rc.0`; upstream's newest is `ledger-10.1.0.0-rc.0` (2026-11-30), the same artifact. The npm `latest` tag is stale and points at the older alpha — read the `rc` tag, not `latest`. |
| No era of this build binds ledger 10 | `LEDGER_ERAS` is `['v8', 'v9']` — `packages/protocol/src/lib/shared/ledger-version.ts:29` |
| Ledger 10 is used only to pin behaviour ahead of the era | `packages/protocol/src/test/ledger10-pins.test.ts` — "ledger 10, which no era of this build binds yet" |
| A full dry run has already been done | Issue [#1539](https://github.com/midnightntwrk/midnight-js/issues/1539) (closed): **140 type errors, 66 in production source across 29 files**, on `main` at `a5f75da2b` |
| The branch `feat/update-ledgerv10` is empty | zero commits, zero diff vs `main` |

**There is no version bump to do.** The dependency is current. All remaining work is binding the
era.

### 1.1 Existing tickets

The fork is already tracked as an epic. This plan maps onto it rather than replacing it.

| Issue | Title | Maps to |
|---|---|---|
| [#1691](https://github.com/midnightntwrk/midnight-js/issues/1691) | `[HF v9→v10]` midnight-js release candidate that supports Ledger 10 | parent epic |
| [#1693](https://github.com/midnightntwrk/midnight-js/issues/1693) | `[HF v9→v10]` Protocol package: v9/v10 dispatch | Phase 3 |
| [#1694](https://github.com/midnightntwrk/midnight-js/issues/1694) | `[HF v9→v10]` Contracts package: orchestration by protocol version | Phases 3–4 |
| [#1695](https://github.com/midnightntwrk/midnight-js/issues/1695) | `[HF v9→v10]` Provider and proof-provider updates across the fork | Phase 3 |
| [#1692](https://github.com/midnightntwrk/midnight-js/issues/1692) | `[HF v9→v10]` midnight-js: recursive proof verification support | §3 items 2–4 (`inner_proofs`) |
| [#1696](https://github.com/midnightntwrk/midnight-js/issues/1696) | `[HF v9→v10]` Fork-crossing CI test run for 9 to 10, and integrating compact-js v10 | Phase 6 |
| [#1832](https://github.com/midnightntwrk/midnight-js/issues/1832) | Pin the v9 compact-js and compact-runtime facades to ledger 9 | **Phase 2 — do first, see §2.1** |
| [#1836](https://github.com/midnightntwrk/midnight-js/issues/1836) | ADR: how ledger 9 artifacts run under a ledger 10 head, and whether ledger 8 stays | **Phase 0 — §5** |
| [#1834](https://github.com/midnightntwrk/midnight-js/issues/1834) | Diagnose a rejected ledger 9 submission against a re-read head | Phase 3 |
| [#1835](https://github.com/midnightntwrk/midnight-js/issues/1835) | Compare the local verifier key with the deployed one before proving a ledger 9 call | Phase 3 |
| [#1865](https://github.com/midnightntwrk/midnight-js/issues/1865) | Ledger 10 shares the ledger 9 `LedgerParameters` tag, so era resolution misreads it | **§4.1 — filed from this analysis** |

#1865 was opened for §4.1; nothing covered it before (the nearest, #1534, is closed and answers a
different question). It is typed `Bug` and assigned, but its **Priority native field is still
unset** — it needs triage.

---

## 2. The ledger 10 dependency stack

This is the part the existing checklist (step 2) leaves as "manual" and which was not knowable when
the dry run was recorded. Every row below was read from the published package metadata.

| Layer | Ledger 9 today | Ledger 10 | Status |
|---|---|---|---|
| Ledger | `@midnightntwrk/ledger-v9@1.0.2` | `@midnightntwrk/ledger-v10@1.0.0-rc.0` | **already pinned** |
| On-chain runtime | `@midnightntwrk/onchain-runtime-v4@4.0.2` | `@midnightntwrk/onchain-runtime-v5@5.0.0-rc.0` | available (rc) |
| Compact runtime | `@midnight-ntwrk/compact-runtime@0.22.0` → `@midnightntwrk/compact-runtime-v1@0.23.0` | `@midnightntwrk/compact-runtime-v2@0.23.0` | available — **see the rename below** |
| compact-js | `@midnightntwrk/compact-js@6.1.0` | `@midnightntwrk/compact-js@6.2.0-rc.0` | available (rc) |
| compactc | `0.37.0` | `0.38.0-rc.0` / `-rc.1`, with `--feature-ledger-10` | available (rc) — **see §2.4** |
| ZKIR | `zkir-3.2.1` (via compactc) | `zkir-4.0.0-rc.2` | both ship inside the compactc 0.38 archive |
| Proof server | `midnightntwrk/n:9.0.2` | `10.0.0-rc.1` (2026-12-07) | available (rc) |
| Node | `2.1.101` | `3.0.0-beta.1` (2026-12-14) | **beta only** |
| Indexer | `4.4.101` | — | **does not exist yet** |

Note the ledger 9 column moves too: the compactc 0.38 bump takes ledger 9 from runtime line `0.22`
to `0.23`, under a new package name. That is not optional — see §2.4.

### 2.1 The compact-runtime package is renamed and split

`compact-js@6.2.0-rc.0` drops `@midnight-ntwrk/compact-runtime` and takes two packages in its place:

```
@midnightntwrk/compact-runtime-v1@0.23.0  → depends on onchain-runtime-v4   (the ledger 9 runtime)
@midnightntwrk/compact-runtime-v2@0.23.0  → depends on onchain-runtime-v5 + zkir-v4  (the ledger 10 runtime)
```

Two consequences, neither of which is in the current checklist:

1. The scope changes from `@midnight-ntwrk` (hyphenated) to `@midnightntwrk`. Three manifests pin
   the old name: root `package.json:102` (in `resolutions`),
   `packages/protocol/package.json:101`, `testkit-js/testkit-js/package.json:63`.
   **The ledger 8 alias is not affected** — `compact-runtime-ledger8`
   (`npm:@midnight-ntwrk/compact-runtime@0.16.0`, at `packages/protocol/package.json:108` and
   `testkit-js/testkit-js/package.json:71`) is still a dependency of `compact-js@6.2.0-rc.0` under
   the old scope and must stay as it is. This is a targeted move of the ledger 9 pin, not a
   repo-wide rename.
2. **The ledger 9 subpath has to move too.** `packages/protocol/src/v9-compact-runtime.ts`
   re-exports `@midnight-ntwrk/compact-runtime`; under the new split it must re-export
   `compact-runtime-v1`. So `./v9/compact-runtime` changes even though ledger 9 itself does not.
   That ripples to `packages/utils/src/deserialization/typed-wrappers.ts:24`, the only production
   consumer.

This makes ledger 10 adoption a change to the **ledger 9** dependency surface as well, which the
"keep the previous era's packages" wording of step 2 does not anticipate. Upstream has already made
the same move: compact-js PR
[#166](https://github.com/midnightntwrk/compact-js/pull/166) ("adding compact-runtime-v1 for l9")
merged 2026-12-14.

This is the subject of **[#1832](https://github.com/midnightntwrk/midnight-js/issues/1832)**, which
predates the split and assumes we would need an npm *alias* (mirroring `compact-runtime-ledger8`).
The actual upstream shape is simpler: point `./v9/compact-runtime` straight at
`@midnightntwrk/compact-runtime-v1@0.23.0`. The issue should be updated to say so.

**#1832 splits into two halves that must be done separately.** Measured against the installed
packages, not the ticket text:

| #1832 scope item | Verdict |
|---|---|
| `./v9/compact-js/effect` → `compact-js/v9/effect` | **Clean, and already done** — see §9 |
| `./v9/compact-runtime` → `compact-runtime-v1` | **Needs the compactc 0.38 bump** — see §2.4 |
| `./v9/compact-js` → `compact-js/v9` | **Breaks the build** — see below |
| `./v9/compact-js/effect/Contract` | **Not a gap — nothing to do.** See below |

On the effect facade, the defect is real and confirmed. `./effect` and `/v9/effect` export the
**same 19 names**, but three of them — `Ledger`, `CompactRuntime`, `ContractExecutable` — are
different objects. Today both report `Ledger.era.ledger === 9`; after compact-js swaps its
current-era binding, the unsuffixed one becomes ledger 10 and the `/v9` one stays 9. Only object
identity tells them apart, which is what the guard in §9 asserts.

6.1.0 already era-pins `/v9/effect` (it binds `internal/era/v9Ledger.js`, not the shared
`internal/ledger/current.js`), so this half needs **no version bump**. The doc comment in
compact-js's `internal/ledger/current.d.ts` claiming every entry "`/v9` included" resolves through
`current.ts` is **stale in both 6.1.0 and 6.2.0-rc.0** — do not trust it; read the entry files.

**`effect/Contract` needs no era entry.** compact-js splits its surface into
`internal/eraFreeSurface.js` and the three era-bound namespaces layered over it:

```
eraFreeSurface   → Contract, CompactContext, CompiledContract, ContractKeyLocation,
                   ZKConfiguration, ZKManifest, …          (era-free by construction)
eraNeutralSurface → eraFreeSurface + Ledger + CompactRuntime + ContractExecutable
v9/effect         → eraFreeSurface + v9Ledger + v9Runtime + v9Executable
```

`Contract` is in the **era-free** half, so `./effect` and `/v9/effect` resolve it to the *same
module object* — verified: `eff.Contract === v9.Contract` is `true`, and the only members that
differ are `Ledger`, `CompactRuntime`, `ContractExecutable`. There is no `/v9/effect/Contract`
entry because one would be redundant, not because it is missing. Our
`./v9/compact-js/effect/Contract` facade is already correct, and #1832's acceptance criterion
"`./v9/compact-js/effect/Contract` is era-pinned" should be struck rather than satisfied.

On `./v9/compact-js`, the entries are not interchangeable: `.` exports 11 runtime names and `/v9`
exports 19, and it is a restructure rather than a superset. Our code imports `Contract`,
`CompiledContract` and `ContractExecutable` from that subpath; all three exist in both, but
`Contract` is a flattened type star-export in `.` and a **namespace** in `/v9`, which changes ~16
call sites. This also contradicts #1832's own acceptance criterion, "No change in the public
surface of the four subpaths". Leave it on the default entry and record the gap.

### 2.2 Ledger 10 is opt-in behind two different flags

Confirmed from the compact-js repository (`compact-js-command/README.md`, "Ledger eras"). An
invocation's era is chosen **twice**, and the two must agree or the command fails up front:

1. **`--ledger-era 10`** on the command line picks the era of the invocation — the intents built,
   the state conversions applied, and the encoding of every `--input*` / `--output*` state file.
   Valid values are `8`, `9` or `10`; it **defaults to `9`**, the era that build binds. Added in
   compact-js PR [#168](https://github.com/midnightntwrk/compact-js/pull/168), merged 2026-12-14.
2. **The import in `contract.config.ts`** picks the era of the executable:
   `@midnightntwrk/compact-js/effect` is the build's bound era (ledger 9 today),
   `/v9/effect` pins ledger 9 explicitly, `/v10/effect` pins ledger 10.

Separately, **a ledger 10 executable must be compiled with `compactc --feature-ledger-10`** (0.38 or
later). Without the flag, compactc 0.38 still targets ledger 9, and a `/v10/effect` configuration
over such an artifact fails at deployment. This is a second, independent flag from `--ledger-era`,
verified directly against the toolchain in §2.4.

Two further notes from that README that bear on this repo:

- A ledger 10 artifact imports `@midnightntwrk/compact-runtime-v2` **by name**, so it needs no
  resolution recipe of the kind ledger 8 requires — but the package must still resolve from where
  the artifact lives. Under Yarn's `node-modules` linker (this repo's `nodeLinker`) it is hoisted
  there transitively via compact-js.
- Ledger 10 changes the zswap state file format: **the runtime no longer records tree positions**,
  so the file has no `currentIndex` and its inputs carry no `mt_index`. This is the same change as
  §3 items 7–8, and confirms it is a data-model change, not just a signature change.

### 2.3 compact-js has not yet swapped its default era

compact-js [#58](https://github.com/midnightntwrk/compact-js/issues/58) (ledger 10 release
candidate) and [#60](https://github.com/midnightntwrk/compact-js/issues/60) (ledger 10 bindings,
facades and entries) are both still **open**, and `6.2.0-rc.0`'s README still says
`@midnightntwrk/compact-js/effect` is "ledger 9 today". So the #1832 defect — our `./v9/*` facades
silently serving ledger 10 — **is not live yet**. The window to land #1832 is now, before that swap.

Note `6.2.0-rc.0` was published 2026-12-15, so it is very fresh.

**Taking `6.2.0-rc.0` is not free for ledger 9.** It adds a **required** `innerProofs` member to
`ContractCallPrivate`, which produces **26 type errors in `packages/contracts`** on an otherwise
unchanged tree — in `test-mocks.ts`, `non-regression-golden.test.ts` and `utils/ledger-utils.test.ts`.
That is the ledger 10 recursive-proof work ([#1692](https://github.com/midnightntwrk/midnight-js/issues/1692),
compact-js PR [#165](https://github.com/midnightntwrk/compact-js/pull/165)) reaching the shared type
surface. Budget for it: the compact-js bump is a code change in `contracts`, not a version bump.

All 26 are fixture constructions missing the new member; `innerProofs: []` is the correct neutral
value (compact-js documents an empty array as equivalent to omitting it, and an instruction whose
guard was false still takes an entry). One real assertion moves with it:
`typecheck/overloads.test-d.ts`'s `CurrentEraOnlyCallPrivateMembers` gains `'innerProofs'`, because
ledger 8 cannot verify proofs in-circuit at all.

Two *further* errors appeared alongside these and are **not** caused by compact-js — see the
diagnosis in §2.4. They were initially mistaken for compact-js regressions; they are the
unresolvable bare specifier.

This is the argument for sequencing the effect-facade fix (§9) *before* any bump: it needs neither
`6.2.0-rc.0` nor the `innerProofs` work, and it is the half that is actually urgent.

### 2.4 The compactc 0.38 bump is the hinge of the whole dependency move

**compactc releases live in `LFDT-Minokawa/compact`, not `midnightntwrk/compact`.** `.envrc`
already sets `COMPACT_REPO=LFDT-Minokawa/compact`; `packages/compact/src/fetch-compact.mts`
defaults to `midnightntwrk/compact`, which has nothing past `0.37.0`. Looking in the default repo
gives a false "0.38 does not exist". Available there: `compactc-v0.38.0-rc.0` (2026-12-10) and
`compactc-v0.38.0-rc.1` (2026-12-11).

Read off `compactc 0.38.0-rc.0` directly:

| Mode | `--ledger-version` | `--runtime-version` | Contract code imports |
|---|---|---|---|
| default (ledger 9) | `zkir-3.2.1` | `0.23.0-rc.0` | `@midnightntwrk/compact-runtime-v1` |
| `--feature-ledger-10` | `zkir-4.0.0-rc.2` | `0.23.0-rc.0` | `@midnightntwrk/compact-runtime-v2` |

The archive ships both `zkir-v3` and `zkir-v4` binaries. Per `--help`: the flag makes circuits
ZKIR v4 rather than v3, and proving keys are produced by `zkir-v4`.

Three consequences:

1. **It unblocks the ledger 9 runtime rename — but only for artifacts that get recompiled.**
   compactc 0.37.0 emits the bare `@midnight-ntwrk/compact-runtime` specifier, which the root
   `resolutions` pin is what resolves — for **14 compiled contracts** in this repo. compactc 0.38
   emits the scoped `compact-runtime-v1` name instead, so recompiling moves those artifacts off the
   bare specifier. The rename and the toolchain bump are therefore **one change, not two**.

   **The bare name is not ledger 9's to take, and this is the trap.**
   `rewrite-ledger8-runtime.mjs` states what the pin actually did: *"`compactc` emits the bare
   `@midnight-ntwrk/compact-runtime` specifier, which the root `resolutions` pin to the CURRENT
   runtime, so an untouched twin throws on import."* The bare name meant **"the current era's
   runtime"**, and ledger 8 artifacts — which emit the same specifier — were deliberately
   *redirected away from it*:

   - `testkit-js/testkit-js-e2e/scripts/rewrite-ledger8-runtime.mjs` rewrites it in the e2e twins;
   - `packages/protocol/src/test/v8-executable.test.ts:81` and four sites in
     `testkit-js/testkit-js/test/cross-window.ut.test.ts` redirect it with `vi.mock` / `vi.doMock`.

   Every one of those mechanisms assumes the bare name **exists and resolves**. The ledger 8
   fixtures under `testkit-js/testkit-js/src/fixtures/hf/` are pinned to an old toolchain and are
   *never* recompiled (step 24; `yarn turbo compact` skips them), so six of them keep emitting it
   forever. Simply deleting the pin makes the specifier `UNRESOLVABLE` and **fails 38 tests in
   `v8-executable.test.ts`** — with no ledger 8 file edited.

   So the rename forces a question the checklist does not raise: **what does
   `@midnight-ntwrk/compact-runtime` mean once ledger 9 has left it?**

   **Answer: nothing. It is retired, and no alias is needed.** Two earlier guesses in this plan —
   "alias it to ledger 8's `0.16.0`" and "keep it pointing at the ledger 9 line" — were both wrong.
   What actually depends on the bare name is far smaller than it first appears:

   - The fixtures' **`.js` files are data, not modules** ("Read these files, do not `import` them",
     hf `README.md`), so their bare import never resolves at all.
   - The fixtures' **`.d.ts` files are imported**, and three of the four were *already* era-pinned
     to `compact-runtime-ledger8`. Exactly one was not: `twin-contract`. Pinning that one line to
     `compact-runtime-v1` is the whole fix.
   - `vi.mock` **does not require its specifier to resolve** — the factory supplies the module.
     Verified: `v8-executable.test.ts` passes 93/93 with the bare name uninstalled, its ledger 8
     redirect untouched.

   The five hf fixtures declare *three* runtime lines while all emitting the same bare specifier:

   | fixture | declared `runtime-version` |
   |---|---|
   | `counter-016`, `coin-receiver-016`, `private-counter-016` | `0.16.0` |
   | `twin-contract` | `0.18.0-rc.1` |
   | `private-counter-twin` | `0.22.0` |

   One name cannot serve three lines, so the redirect machinery is what makes them coexist. The
   right shape is **redirect-per-era**: each era's runtime is imported by its own package name, and
   the shared specifier the pinned fixtures emit is redirected to whichever era is being loaded.
   `cross-window.ut.test.ts` previously expressed this as mock-then-*unmock*, which only encodes
   two eras — one mocked, one "whatever the bare name resolves to". **That cannot express three
   eras**, so it is redesigned to redirect per era rather than lift the redirect.

   **Verified end state.** No alias, bare name uninstalled, ledger 8 untouched: `yarn build` 16/16,
   `yarn turbo test` 31/31, lint and `yarn constraints` clean.

   The work it took, beyond the manifest edits:

   - era-pin `twin-contract`'s `.d.ts`; the `CurrentRuntime` type alias in `cross-window`; the
     current-era type import in `v8-executable.test.ts` (its ledger 8 `vi.mock` left alone);
     the `v9` branch of `test/resources/decode-in-own-runtime.mjs`;
   - `ledger8-contract.test.ts` stubbed **both** specifiers off one `vi.hoisted` factory — the
     fixtures still emit the bare name while production reaches `compact-runtime-v1`, and the
     current-era assertion depends on both landing on the same stub;
   - regenerate the `private-counter` pair with compactc **0.38.0-rc.1** (README procedure, both
     sides together). The ledger 8 side recompiled **byte-identical**, confirming the pair move
     does not disturb ledger 8; only the twin's declared runtime moved `0.22.0` → `0.23.0`;
   - update the ledger 9 runtime version in five `contracts` test mocks (`'0.22.0'` → `'0.23.0'`),
     without which `RUNTIME_VERSION_TO_ERA`'s replaced row refuses them with
     `unknown-artifact-runtime-version` — **203 failures** until done;
   - rewrite `single-instance.test.ts` to count each era line under its own package name;
   - one golden input hash moved, as the `compactc-bump` skill predicts.

   **Do not resolve this by editing ledger 8 tests.** The `vi.mock` specifiers name the ledger 8
   import on purpose; rewriting them to `compact-runtime-v1` silences the symptom, breaks the
   redirect, and touches an era this work is supposed to leave alone.

2. **It fixes a pairing mismatch.** compact-js locks era↔runtime in a type: `6.1.0` declares
   `{ 8: '0.16', 9: '0.22' }`, `6.2.0-rc.0` declares `{ 8: '0.16', 9: '0.23', 10: '0.23' }`. Moving
   ledger 9 to the `0.23` line therefore requires compact-js `6.2.0-rc.0` as well. compactc 0.38
   reporting `0.23.0-rc.0` for ledger 9 is what makes the three agree.
3. **It breaks `RUNTIME_VERSION_TO_ERA` for ledger 10.** That table
   (`packages/contracts/src/internal/era.ts:487`) keys an era off the runtime's `major.minor`.
   Ledger 9 and ledger 10 are **both line `0.23`**, so the key stops identifying an era — exactly
   what compact-js records in its own `EraRuntimePackage` note. For a ledger-9-only bump, replacing
   `'0.22': 'v9'` with `'0.23': 'v9'` is correct and sufficient. For ledger 10 the table has to be
   re-keyed on something that still discriminates, most plausibly the package name the artifact
   imports. **This is new work not in the era-lifecycle checklist**, whose step 12 assumes a
   version→era map keeps working.

Dropping `'0.22'` also means artifacts compiled by 0.37.0 and earlier stop resolving, with
`EraMismatchError` reason `'unknown-artifact-runtime-version'`. The `compactc-bump` skill says to
replace the row rather than keep both; whether consumers' existing artifacts need a grace period is
a release decision, not a mechanical one.

#### Recompile hazards

- `yarn turbo compact` **deletes every `compiled/` directory before regenerating**. If it fails
  part-way the tree is left with the artifacts gone — 273 files in `testkit-js-e2e` alone. Rebuild
  `packages/protocol` *first*: the compact tasks import `protocol/dist`, so a stale dist referencing
  the old package name fails the task immediately, after the delete.
- Run `yarn fetch-compactc` once in `packages/contracts` before `yarn turbo compact`; the three
  parallel tasks otherwise race on the same zip and corrupt it.
- `GITHUB_TOKEN` must be set for the download (`export GITHUB_TOKEN=$(gh auth token)`).
- Prover keys are Git LFS. **If `git-lfs` is not installed locally the working copies are pointer
  stubs, not binaries** — recompiling replaces stubs with real multi-MB keys, which is a very
  different diff. Check `git lfs status` before and after.
- Hard-fork fixtures under `testkit-js/testkit-js/src/fixtures/hf/` are deliberately pinned to older
  toolchains and are *not* regenerated by `yarn turbo compact`.

### 2.5 End-to-end testing is blocked upstream

The indexer 4.4 line, per its own release notes, "indexes ledger 8 and the ledger 8 to 9 hard
fork", supports node versions up to `2.1.101`, and knows ledger v8 `8.1.3` and v9 `9.1.0.1`. There
is no indexer release that indexes ledger 10, and node 3.x is a beta.

**Nothing end-to-end against a ledger 10 chain can be run until an indexer ships for it.** Phases
are ordered below so that everything not requiring a live chain lands first.

---

## 3. What ledger 10 actually changes

Diffing the published type declarations (`ledger-v9.d.ts` 3436 lines vs `ledger-v10.d.ts` 3440)
gives **nine** API changes. The surface is far closer to ledger 9 than ledger 9 was to ledger 8 —
the upstream history shows ledger 9 being repeatedly merged into ledger 10.

| # | Change | Impact here |
|---|---|---|
| 1 | `createProvingTransactionPayload` removed (was `@deprecated` in v9) | None — unused in this repo except as a pinned assertion |
| 2 | `proofDataIntoSerializedPreimage` gains `inner_proofs?: Uint8Array[]` | Additive, optional |
| 3 | `PreTranscript` constructor gains `inner_proofs?` | Additive, optional |
| 4 | `ContractCallPrototype` constructor gains `inner_proofs?` | Additive, optional; `assemble-call.ts` is already generic over the ledger shape |
| 5 | `ContractOperationVersion` accepts `'v5'` | Pairs with `onchain-runtime-v5` |
| 6 | `ContractOperationVersionedVerifierKey` accepts `'v5'` | As above |
| 7 | `ZswapInput.newContractOwned` takes `ShieldedCoinInfo` (was `QualifiedShieldedCoinInfo`) and gains `mtIndex?: bigint` | **Breaking.** Used at `packages/contracts/src/internal/utils/zswap-utils.ts:537,549` |
| 8 | `ZswapTransient.newFromContractOwnedOutput` takes `ShieldedCoinInfo` (was `QualifiedShieldedCoinInfo`) | **Breaking.** Used at `zswap-utils.ts:508` |
| 9 | Transaction tags gain versioned proof markers | **See §4.1** |

Items 7 and 8 are upstream PR #833, "Remove `QualifiedCoinInfo` from contract-owned half of ledger
10 WASM API". `QualifiedShieldedCoinInfo` is structurally a `ShieldedCoinInfo` plus `mt_index`, so
the existing call sites may still *type-check* while silently dropping the index that is now passed
separately as `mtIndex`. This needs reading, not just compiling — it is a correctness risk the
compiler will not raise.

Supporting context from the ledger 10 release notes: storage 4.0.0 is a hard fork with a canonical
MPT builder (#914), the proof kind marker tags were versioned (#877), ledger 9 verifier keys got
their own `ContractOperation` field (#883, #896), a `ProtocolMint` system transaction was added
(#921), and built-in circuits are now built as ZKIR v4 (#927).

---

## 4. Hazards the compiler will not catch

These were found by reading the current code against the tags already pinned in
`ledger10-pins.test.ts`. They are **not** in the era-lifecycle checklist, and the recorded dry run
would not have surfaced them — a fake era name produces no tag collisions.

### 4.1 The v9/v10 `LedgerParameters` tag collision — highest risk item

`ledger10-pins.test.ts:61-65` records what ledger 10 writes:

| Kind | v8 | v9 | v10 |
|---|---|---|---|
| `ContractState` | `contract-state[v6]` | `contract-state[v8]` | `contract-state[v9]` — distinct |
| `LedgerParameters` | `ledger-parameters[v5]` | `ledger-parameters[v8]` | `ledger-parameters[v8]` — **identical to v9** |
| `ZswapChainState` | `zswap-ledger-state[v5]` | `zswap-ledger-state[v5]` | `zswap-ledger-state[v5]` — **identical to both** |

The pins test already asserts this deliberately ("cannot be told apart from ledger 9 by the tag of
ledger parameters or of a zswap chain state"). Three things follow:

**(a) A compile-time assert breaks.** `packages/protocol/src/lib/shared/state-tags.ts:51`:

```ts
type _LedgerParametersTagsAreDistinct = Assert<[ErasSharingATag<'LedgerParameters'>] extends [never] ? true : false>;
```

With v9 and v10 sharing a tag, `ErasSharingATag<'LedgerParameters'>` resolves to `'v9'`, not
`never`, and the assert fails to compile. It must be relaxed to a per-kind allowance, and the
decision recorded — not simply deleted.

**(b) Era resolution silently returns the wrong era.**
`packages/utils/src/ledger-parameters-version.ts:41`:

```ts
const ledgerVersion = LEDGER_ERAS.find((era) => LEDGER_STATE_TAGS.LedgerParameters[era] === tag);
```

`LEDGER_ERAS` is ordered oldest-first, so `.find` returns the **first** match. A ledger 10 parameter
set resolves to `'v9'`. No error, no warning.

**(c) That misread breaks every contract-state read on a ledger 10 network.**
`packages/indexer-public-data-provider/src/codec.ts:382`:

```ts
if (ledgerParameters.era !== contractState.era) {
  throw IndexerDataError.mixedEraPublicStates(contractState.era, ledgerParameters.era);
}
```

The contract state resolves correctly to `'v10'` (its tag *is* distinct); the ledger parameters
resolve to `'v9'`. Every `queryContractState` against a ledger 10 chain then throws
`mixed-era-public-states`. The same misread feeds `zswapChainState(hexZswapState,
ledgerParameters.era)` on the next line.

This has to be designed, not patched: the tag is genuinely not sufficient to identify the era for
two of the three state kinds, so era attribution for those kinds must come from somewhere else
(the record's `protocolVersion`, which the caller already has) or the mixed-era check must be
narrowed to the kinds whose tags discriminate. This interacts with ADR 0028 and
[era-tagged-payload-decoders.md](./era-tagged-payload-decoders.md).

### 4.2 The transaction stage marker table

`packages/protocol/src/lib/shared/ledger-transaction.ts:201`:

```ts
const STAGE_OF_MARKERS = Object.freeze({
  'proof-preimage,embedded-fr': 'Unproven',
  'proof,embedded-fr': 'Unbound',
  'proof,pedersen-schnorr': 'Finalized'
});
```

Ledger 10 writes `proof-preimage-marker[v1]` and `proof-marker[v1]` (upstream #877). The
`TAG_MARKERS` regex strips the `[v1]` suffix but keeps the `-marker` stem, so all three ledger 10
stages miss the table and `transactionStageOf` returns `undefined` — which `ledger10-pins.test.ts:115`
already pins as current behaviour. Three entries must be added, and the pins test updated to expect
recognition instead of `undefined`.

### 4.3 The pins test inverts

`ledger10-pins.test.ts` exists to assert that this build does **not** bind ledger 10: it checks that
v10 transactions are refused as v9, that no stage is recognised, and that v10 shares no transaction
header with a known era. Once v10 is an era, most of these assertions become false by design. The
file needs rewriting as a ledger 10 *conformance* test, not deleting — the tag and export pins
inside it are still worth keeping.

---

## 5. The decision that must be made first

Finding 3 of the recorded dry run is the central point, and it is still open:

> Flipping the current era adds no production type errors. The whole current pipeline is bound to
> ledger 9 by name (`Ledger9*`, the eager `./v9` subpath, guards such as `requireLedger9Contract`
> and `resolveScopeEra`). The compiler does not see that, after the flip, e.g.
> `withLedger9ContractScopedTransaction` refuses every scope under a `v10` head.

Per [era-lifecycle.md](./era-lifecycle.md) §"Add an era", a new era **can only be added as the
current era** — the guard beside `RETAINED_LEDGER_ERAS` treats every non-current era as older, so
adding `'v10'` without promoting it does not compile. There is no "bind v10 but keep v9 current"
option without changing that model.

So the question is: **what does the ledger 9 pipeline become under a ledger 10 head?**

Three shapes, in increasing cost:

| Option | What it means | Cost |
|---|---|---|
| **A. Ledger 9 becomes a retained pipeline** | Mirror what `contracts/src/internal/ledger8-*.ts` does today: ledger 9 artifacts run keep-state calls against a ledger 10 head, deploys refused | Largest. A third pipeline, and a 3×3 `ERA_PAIRING` |
| **B. Ledger 9 is promoted in place** | `Ledger9*` names keep working but now mean "the current era", contradicting ADR 0018 | Cheapest, but breaks the naming invariant the repo tests for |
| **C. Full `Ledger10*` surface, ledger 9 retained, ledger 8 dropped** | Do the fork properly and remove the oldest era in the same major | Large, but bounded — and era-lifecycle.md explicitly says to decide "at the same time whether the oldest era stays" |

This also sets the size of the public API work: there are **109 distinct `Ledger9*`-prefixed
exported symbols** across `contracts`, `types`, `protocol` and the barrel. ADR 0018 requires names
to follow the ledger, so options A and C mean a parallel `Ledger10*` surface and a major release
with a migration guide.

`ERA_PAIRING` (`packages/contracts/src/internal/era.ts:799`) is an N×N matrix of artifact era ×
head era. Two eras is 4 cells; three is 9. Each new cell is a real decision about what runs.

**This decision is a prerequisite for Phase 2 and should be an ADR.**

---

## 6. Phases

Gates are what must be true to start the next phase. Sizes are relative, not calendar estimates.

### Phase 0 — Decide and record · size S · no code

- Write the ADR answering §5: the fate of the ledger 9 pipeline, whether ledger 8 stays, and the
  `ERA_PAIRING` shape that follows.
- Write a second ADR (or extend ADR 0028 / era-tagged-payload-decoders.md) for §4.1: how era is
  attributed for `LedgerParameters` and `ZswapChainState` now that their tags do not discriminate.
- Confirm with upstream when an indexer indexing ledger 10 is expected, and whether node 3.x will
  reach rc. This sets whether Phase 6 is reachable at all this cycle.

**Gate:** both ADRs accepted. Without them Phase 2 has no target.

### Phase 1 — Refresh the dry run on current `main` · size S

The recorded run is against `a5f75da2b`; `main` has moved. Reproduce it per
[era-lifecycle.md §Dry run](./era-lifecycle.md#dry-run) to get a current error list.

1. `yarn install`, then `yarn turbo run build` (testkit included).
2. Make the three `ledger-version.ts` edits with the real `'v10'` name.
3. `yarn turbo run build --force --filter='./packages/*'`.
4. `tsc --noEmit --composite false -p <dir>/tsconfig.json` for every `packages/*` and `testkit-js/*`.

Do not trust `yarn build`'s exit code — rollup reports type errors as warnings and exits 0.

**Gate:** a current, file-by-file error list. Everything after this is driven by it.

### Phase 2 — The ledger 9 toolchain move · size L

Checklist step 2 and step 23, plus §2.1 and §2.4 which it does not cover. **Still ledger 9 only —
nothing here binds ledger 10.** Three PRs, in order; do not merge them into one.

#### 2a — Pin the effect facade · size S · *done, see §9*

Needs no dependency change at all. Land it first: it is the only part that is urgent, because it
stops being possible to do cleanly once compact-js swaps its default era (§2.3).

#### 2b — compactc 0.38 + the ledger 9 runtime rename · size L

These are **one atomic change**, for the reason in §2.4: compactc 0.37 emits the bare
`@midnight-ntwrk/compact-runtime` specifier that 14 compiled contracts resolve through the root
`resolutions` pin, and only compactc 0.38 emits the scoped `compact-runtime-v1` name instead.

- `.envrc`: `COMPACTC_VERSION=0.38.0-rc.0` (decide rc.0 vs rc.1 first). `COMPACT_REPO`,
  `COMPACT_TAG_PREFIX` and `COMPACT_ASSET_PREFIX` are already correct.
- Migrate `@midnight-ntwrk/compact-runtime@0.22.0` → `@midnightntwrk/compact-runtime-v1@0.23.0`
  across root `resolutions`, `packages/protocol`, `testkit-js/testkit-js`. Leave
  `compact-runtime-ledger8` alone.
- Bump `compact-js` to `6.2.0-rc.0` — forced by its `EraPairing` (§2.4 consequence 2) — and absorb
  the `innerProofs` breakage in `contracts` (§2.3).
- Repoint `packages/protocol/src/v9-compact-runtime.ts` at `compact-runtime-v1`, and the handful of
  test files still importing the old name (`protocol/src/test/export-surface.test.ts`,
  `protocol/src/test/v8-executable.test.ts`, `testkit-js/testkit-js/test/cross-window.ut.test.ts` —
  the last two also carry prose comments naming `0.22.0` that go stale).
- `RUNTIME_VERSION_TO_ERA`: `'0.22': 'v9'` → `'0.23': 'v9'`.
- **Rebuild `packages/protocol` before** `yarn fetch-compactc` then `yarn turbo compact`; see the
  recompile hazards in §2.4.
- `UPDATE_GOLDEN=1 yarn test src/test/non-regression-golden.test.ts` in `packages/contracts`; check
  only input hashes moved.
- `yarn constraints`.

The `.npmrc` `min-release-age=7` cooldown does **not** gate any of this: it applies to `npm`/`npx`
calls (and is re-applied in CI by `.github/actions/setup-npm`), while Yarn 4 does not read `.npmrc`
and `.yarnrc.yml` sets no equivalent. Dependabot has its own cooldown in `.github/dependabot.yml`,
which affects bot PRs only.

#### 2c — Ledger 10 packages, unbound · size S

- Move `ledger-v10` from devDependency to dependency in `packages/protocol`; add
  `onchain-runtime-v5` and `compact-runtime-v2`.
- No era binding yet, so nothing consumes them. This exists to separate "the packages are present
  and resolve" from "the era is bound", which is Phase 3.

**Gate for the whole phase:** `yarn build`, `yarn test` and the e2e suite green with ledger 9 still
current. 2b changes compiled artifacts and golden fixtures, so it is **not** behaviour-neutral and
needs the e2e lane, not just unit tests.

### Phase 3 — Bind the era, compiler-driven · size L

The bulk of the 66 production-source errors. Checklist steps 1, 3–8, 10, 12–14, 20.

- Era constants; `./v10` + five `./v10/*` subpaths mirroring `./v9/*`; `lib/v10/`.
- Ledger 9 becomes lazily loaded, with a slot in `load-era.ts` and a row in `dist-laziness.test.ts`.
- `NODE_MAJOR_TO_LEDGER`: add `3: 'v10'`.
- State tags, transaction tags, per-stage decoders, envelope decoders — **and the §4.1 and §4.2
  fixes, which are the real work in this phase, not the table rows**.
- Era-keyed records in `types`; `ERA_PAIRING`; every `assertNever` switch.
- **Re-key `RUNTIME_VERSION_TO_ERA`.** Phase 2b leaves it `{ '0.16': 'v8', '0.23': 'v9' }`, but
  ledger 10 is *also* line `0.23`, so `major.minor` stops identifying an era (§2.4 consequence 3).
  It must be re-keyed on something that still discriminates — most plausibly the compact-runtime
  package name the artifact imports (`compact-runtime-v1` vs `-v2`), which is what compactc now
  emits. Checklist step 12 assumes a version→era map keeps working; it does not.
- Provider handlers per era across `types`, both proof providers, the indexer codec, the testkit
  wallet.

**Gate:** `tsc --noEmit` clean across every package. Unit tests are expected to be red here.

### Phase 4 — Public surface and naming · size L

Checklist steps 15–19, 21–22. Driven entirely by the Phase 0 decision.

- `Ledger10*` functions and types; router overloads; a branch per era-picking alias in
  `contracts/src/era-aliases.ts`.
- `build-tools/published-names.mjs`: the spelling rule and `unprefixedLedger9Types` regexes.
- The 25 lint-flagged era-literal guards in 13 files — each reviewed for what it should do once
  ledger 9 is no longer current:
  ```sh
  rg -n --glob '!**/test/**' --glob '!**/*.test*.ts' "eslint-disable.*no-restricted-syntax" packages/*/src testkit-js/*/src
  ```
- ESLint import gate on `./v9`, matching what `./v8` has today.
- `midnight-js` barrel: `./protocol/v10` and a `ledger10Protocol` namespace.

**Gate:** published-name checks pass; export-surface and `published-names` tests updated and green.

### Phase 5 — Tests, fixtures, toolchain · size L

Checklist steps 23–24. ~190 test files touch era-sensitive code; `contracts` (70) and `protocol`
(48) carry most of it.

- Rewrite `ledger10-pins.test.ts` as a conformance test (§4.3).
- Compile the ledger 10 contracts with `compactc --feature-ledger-10`. The toolchain itself is
  already bumped in Phase 2b, so this is a **per-artifact flag**, not another version move: the same
  compactc emits ledger 9 by default and ledger 10 with the flag. How the `compact` turbo task
  selects per contract is an open design point — today it compiles one way for everything.
- Ledger 9 fixtures and twins alongside the existing `*-016` ledger 8 ones.
- Golden baselines and `docs/architecture/contracts-non-regression-golden-baselines.md`.

**Gate:** full unit suite green. **This is the last phase reachable without upstream infrastructure.**

### Phase 6 — Environments and end-to-end · size M · BLOCKED

Checklist steps 25–26. Cannot start until an indexer indexes ledger 10 (§2.5).

- A `v9era.env` mirroring `v8era.env`; `PROOF_SERVER_VERSION` to the 10.x line; node and indexer
  images.
- `compose-fork.yml` and `ci-hardfork.yml` for the 9 → 10 crossing; `fork-matrix-smoke.mjs`,
  `fork-crossing-entry.mjs`, and [fork-e2e-environment.md](./fork-e2e-environment.md).
- Decide whether the 8 → 9 fork lane is kept, dropped, or becomes a three-era matrix — this follows
  from the Phase 0 "does ledger 8 stay" answer.

**Gate:** fork lane green against a real ledger 10 chain.

### Phase 7 — Documentation and release · size M

Checklist step 27.

- README glossary, provider and dependency tables; `llms.txt` "Ledger Eras and the Fork Window";
  the ADRs and package docs that name ledger 9 as current; `CLAUDE.md`'s architecture section.
- `breaking-changes.md`, a migration guide, and release notes under `docs/releases/`.
- Update [era-lifecycle.md](./era-lifecycle.md) itself with what this fork taught — in particular
  the §2.1 rename and the §4.1 tag collision, neither of which the checklist currently predicts.

**Gate:** major version released.

---

## 7. Risk register

| Risk | Severity | Where | Mitigation |
|---|---|---|---|
| v9/v10 `LedgerParameters` tag collision breaks all contract-state reads | **High** | §4.1 | ADR in Phase 0; fix in Phase 3; needs a test that a v10 state + v10 parameters pair resolves without `mixed-era-public-states` |
| `QualifiedShieldedCoinInfo` → `ShieldedCoinInfo` may type-check while dropping `mt_index` | **High** | §3 items 7–8; `zswap-utils.ts:508,537,549` | Read the call sites by hand; do not rely on `tsc` |
| No indexer for ledger 10; node 3.x is beta | **High** | §2.5 | Phases ordered so 0–5 complete without it; Phase 6 explicitly blocked |
| `yarn turbo compact` deletes 273 compiled artifacts before regenerating, and leaves them deleted if it fails | **High** | §2.4 | Rebuild `protocol` first; `git restore` the `compiled/` tree on failure. Hit during this analysis |
| compact-runtime rename also moves the ledger 9 subpath, and is coupled to compactc + compact-js | **High** | §2.1, §2.4 | Must land as one PR (2b). It is *not* independently revertable, contrary to the earlier draft of this plan |
| Dropping the bare `@midnight-ntwrk/compact-runtime` pin breaks **ledger 8** — never-recompiled fixtures still emit it | **High** | §2.4 | Decide what the bare name means post-rename (likely ledger 8's, aliased to `0.16.0`). Hit during this analysis: 38 failures in `v8-executable.test.ts` with no v8 file touched |
| Blanket renaming the old package name rewrites ledger 8 `vi.mock` redirects that name it deliberately | Medium | §2.4 | Never sed the specifier repo-wide; the ledger 8 sites are intentional. Hit during this analysis and reverted |
| compact-js `6.2.0-rc.0` adds required `innerProofs`: 28 type errors in `contracts` | Medium | §2.3 | Real code work in 2b, not a version bump |
| `RUNTIME_VERSION_TO_ERA` stops discriminating once v9 and v10 are both line `0.23` | Medium | §2.4 | Re-key on the runtime package name in Phase 3 |
| Prover keys are Git LFS; without `git-lfs` installed the working copies are pointer stubs | Medium | §2.4 | `git lfs status` before and after any recompile; a stub→binary diff is not a real change |
| Every pinned dependency is an RC | Medium | §2 | Re-pin at GA before release. The `.npmrc` cooldown does **not** gate Yarn-resolved deps |
| 109 `Ledger9*` symbols imply a large parallel surface | Medium | §5 | Settle in Phase 0; it drives Phase 4's size |
| Three-era `ERA_PAIRING` has 9 cells, each a real decision | Medium | §5 | Enumerate in the Phase 0 ADR, not during implementation |
| Era-literal guards are invisible to the compiler | Medium | Phase 4 | The lint-disable sweep above; 25 sites in 13 files |

## 8. Open questions for the team

1. What does the ledger 9 pipeline become under a ledger 10 head — retained like ledger 8, or
   promoted in place? (§5)
2. Does ledger 8 stay, or is it removed in the same major release?
3. How is era attributed for `LedgerParameters` and `ZswapChainState` once their tags no longer
   discriminate? (§4.1)
4. When does an indexer for ledger 10 ship, and will node 3.x reach rc?
5. Do we ship against RCs, or wait for the ledger 10 GA?
6. Is the 8 → 9 fork lane kept alongside a 9 → 10 lane, or replaced?
7. ~~compactc `0.38.0-rc.0` or `-rc.1`?~~ **Answered: rc.1.** rc.0 emits `runtime-version
   0.23.0-rc.0`, which pairs only with the rc runtime packages; rc.1 emits `0.23.0`, matching the
   published `compact-runtime-v1`/`-v2@0.23.0` finals. Compiling with rc.0 against the final
   runtime fails the artifact's own `checkRuntimeVersion`.
7a. ~~What does `@midnight-ntwrk/compact-runtime` mean once ledger 9 leaves it?~~ **Answered:
    nothing — it is retired.** No alias is needed. See §2.4.
8. Does dropping `'0.22'` from `RUNTIME_VERSION_TO_ERA` need a grace period for consumers holding
   artifacts compiled by compactc 0.37 and earlier? (§2.4)
9. Does `./v9/compact-js` stay on compact-js's default entry, or do we take the `Contract`
   namespace change across ~16 call sites? Or is it an upstream ask? (§2.1)

---

## 9. Work in flight

Uncommitted, on branch `fix/1832-pin-v9-compact-js-effect-facade` (HEAD `17ba88cfd`).

### Phase 2a — done and verified

| File | Change |
|---|---|
| `packages/protocol/src/v9-compact-js-effect.ts` | re-exports `@midnightntwrk/compact-js/v9/effect` instead of the unsuffixed `/effect` |
| `packages/protocol/src/test/export-surface.test.ts` | the subpath's upstream updated, plus a guard asserting `Ledger.era.ledger === 9` *and* that `Ledger` / `CompactRuntime` / `ContractExecutable` are not the unsuffixed entry's objects |

Verified: `tsc --noEmit` clean; `protocol` 774 passed; all 28 `turbo test` tasks green across every
package; eslint and `yarn constraints` clean. The guard fails by mutation — pointing the facade back
at `/effect` breaks both it and the pre-existing surface test, which is #1832's stated acceptance
criterion. No dependency change.

### Phase 2b — done and verified

compactc `0.37.0` → **`0.38.0-rc.1`**, ledger 9 onto `@midnightntwrk/compact-runtime-v1@0.23.0`,
compact-js `6.1.0` → `6.2.0-rc.0`, all contracts recompiled, the `private-counter` hf pair
regenerated. The bare `@midnight-ntwrk/compact-runtime` is gone, with no alias replacing it.

`yarn build` 16/16 · `yarn turbo test --force` 31/31 · lint clean · `yarn constraints` clean ·
every package type-checks.

**Ledger 8 is untouched**: no v8 implementation, test or fixture is in the diff, and the ledger 8
half of the regenerated pair recompiled byte-identical.

Still open on this change before it ships:

- **`git-lfs` is not installed on the machine this was prepared on.** The recompile replaced LFS
  pointer stubs with ~399 MB of real prover keys across 52 files (largest 96 MB, under GitHub's
  100 MB limit but not by much). Install `git-lfs` and check `git lfs status` before committing, or
  the binaries go into git directly.
- `single-instance.test.ts`'s surrounding prose and the hf `README.md` still describe the old
  `0.22`/bare-name world in places.
- Phase 2c (ledger 10 packages, unbound) is not started.

---

## Appendix — how the upstream facts here were obtained

```sh
npm view @midnightntwrk/ledger-v10 dist-tags          # read `rc`, not `latest`
npm view @midnightntwrk/compact-js@6.2.0-rc.0 dependencies
npm view @midnightntwrk/compact-runtime-v2@0.23.0 dependencies
gh release list --repo midnightntwrk/midnight-ledger
gh release list --repo midnightntwrk/midnight-node
gh release view v4.4.200-rc.1 --repo midnightntwrk/midnight-indexer --json body

# compactc lives in LFDT-Minokawa, NOT midnightntwrk/compact (which stops at 0.37.0)
gh api repos/LFDT-Minokawa/compact/releases --paginate \
  --jq '.[] | select(.tag_name|startswith("compactc-v")) | "\(.tag_name)\t\(.published_at)"'

# what a toolchain actually targets — run from packages/compact/managed/<version>/
export COMPACT_HOME=$(pwd)
./compactc --ledger-version;  ./compactc --runtime-version
./compactc --feature-ledger-10 --ledger-version
./compactc --feature-ledger-10 --runtime-version
./compactc --help | grep -A6 feature-ledger-10   # names the runtime package each mode imports

# compact-js entry surfaces: `.` and `/v9` differ; `./effect` and `/v9/effect` share names
# but not object identity. Run from the repo root so resolution works.
node --input-type=module -e "
  const a = await import('@midnightntwrk/compact-js/effect');
  const b = await import('@midnightntwrk/compact-js/v9/effect');
  console.log(['Ledger','CompactRuntime','ContractExecutable'].map(n => [n, a[n] === b[n]]));
  console.log(a.Ledger.era);"

# the era<->runtime pairing compact-js locks in a type
grep -A10 'interface EraPairing' node_modules/@midnightntwrk/compact-js/dist/dts/effect/internal/era.d.ts

# the ledger 9 → 10 API delta (nine hunks)
npm pack @midnightntwrk/ledger-v9@1.0.2 && npm pack @midnightntwrk/ledger-v10@1.0.0-rc.0
diff -u ledger-v9.d.ts ledger-v10.d.ts
```
