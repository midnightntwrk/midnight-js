---
title: Ledger9OnANewerHead
---

# Running a ledger 9 contract after the ledger 10 fork

A contract compiled by the ledger 9 Compact toolchain keeps working once the
network head crosses to ledger 10. Before that fork its call is composed as a
ledger 9 transaction; after it, the same artifact still **executes** on ledger 9
and its transaction is **composed** by ledger 10.

That split is the whole of this mechanism. Tracked as
[#1872](https://github.com/midnightntwrk/midnight-js/issues/1872).

## Why execution cannot move

A compiled contract binds its on-chain runtime at module scope: a ledger 9
bundle's generated `contract/index.js` opens with

```js
import * as __compactRuntime from '@midnightntwrk/compact-runtime-v1';
```

so it yields `compact-runtime-v1` objects whatever the head is on, and whatever
`ContractExecutable` wraps it. That import is the same fact
`getArtifactOnchainRuntimeVersion` discriminates on (`4.0` ↔
`compact-runtime-v1` ↔ ledger 9, `5.0` ↔ `compact-runtime-v2` ↔ ledger 10).

Nothing about running the circuit therefore changes, and `runLedger9Call`'s
execution half is untouched. Only its tail branches.

## Why composition must move

A ledger 10 head cannot read a ledger 9 transaction. The composer the head owns
has to build it, which means every value reaching that composer must be plain
data — no live WASM handle of the executing runtime may cross (ADR 0020).

## What crosses, and what does not

Of the three states a call needs, exactly one has to be converted. From
`LEDGER_STATE_TAGS`:

| State | v9 tag vs v10 tag | Consequence |
|---|---|---|
| `ZswapChainState` | shared by ALL three eras | the ledger 9 reader reads the head's bytes unchanged |
| `LedgerParameters` | shared by v9 and v10 ([#1865](https://github.com/midnightntwrk/midnight-js/issues/1865)) | the ledger 9 reader works; the bytes are byte-identical |
| `ContractState` | **distinct** (`contract-state[v8]` vs `[v9]`) | decoded by the head's facade, rebuilt as ledger 9 |

`packages/protocol/src/lib/shared/state-tags.ts` asserts that distinctness at
compile time, so the asymmetry cannot drift unnoticed.

The rebuild is `rebuildLedger9ExecutableState`, which answers in bytes the
caller decodes with its own runtime. Its counterpart on the way back out is
`reexpressOperationsForLedger10`, which re-expresses the contract's entry points
as the registry the head's composer reads — the same move the keep-state
pipeline makes for a ledger 8 artifact.

## The transcript crosses as partition inputs

The call entries use `kind: 'unpartitioned'`, never `'partitioned'`.

A partitioned source hands the executing era's `Transcript` objects straight
into the head's `ContractCallPrototype`, and a v9-runtime object cannot cross
into a v10 constructor. The unpartitioned source instead rebuilds a
`QueryContext` from `preState` and lets the **head** partition, which is also
what charges the partition against the head's `LedgerParameters` rather than
the executing era's.

compact-js publishes exactly these inputs for exactly this reason — see its
`CallPartitionInputs` remarks, which name the hard-fork window as the case.
Two of its four members are easy to get wrong:

- **`partitionInputs.state` is the state the call ran AGAINST**, not
  `public.contractState`, which is the state it left. It is the one member that
  is a live handle, so it is encoded to cross.
- **`partitionInputs.comIndices` is the POST-execution map**, not
  `block.comIndices` one dot away, which is the pre-execution one keyed to
  `number`. Reading that one produces a partition the head will not accept, and
  nothing reports it.

## Where the head era comes from

`Ledger9ComposeTarget` carries it, alongside the block's ledger parameters as
the chain served them. It is dated by the **contract** state — the one kind
whose tag still identifies an era — and never by the artifact, which is ledger 9
by definition on this path.

It travels with the states through the scope cache as well: a cache hit that
lost it would compose the call for the wrong era.

## What this is NOT

- **Not a second execution engine.** The ledger 8 keep-state pipeline needs one
  (`lib/v8/engine.ts`) because `compact-runtime@0.16` is a genuinely different
  runtime. Ledger 9 and ledger 10 both sit on Compact toolchain line `0.23` and
  their containers are structurally identical by design.
- **Not a change to the v9-on-v9 path.** The head-routed branch falls through to
  the original composition when the head is v9, byte for byte.
- **Not scopes.** A contract-scoped transaction still refuses a ledger 10 head
  (`ledger10-scopes-unsupported`); the supported route across the fork is
  `submitCallTxAsync`, which never enters the scope machinery. Tracked as
  [#1871](https://github.com/midnightntwrk/midnight-js/issues/1871).
- **Not deploys.** A ledger 9 **deploy** on a ledger 10 head is refused outright
  (`ledger9-deploy-on-ledger10-network`), which is why a ledger 9 call's handle
  spans both eras while a ledger 9 deploy's stays v9.

## Related reading

`./keep-state-pipeline.md` covers the ledger 8 equivalent this mechanism is
modelled on, and `packages/protocol/docs/cross-era-operation-registry.md`
covers the registry re-expression both of them use.
