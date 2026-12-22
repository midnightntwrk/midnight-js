---
title: Ledger9OnANewerHead
---

# Running a ledger 9 contract after the ledger 10 fork

A contract compiled by the ledger 9 Compact toolchain keeps working once the
network head crosses to ledger 10. Before that fork its call is composed as a
ledger 9 transaction; after it, the same artifact still **executes** on ledger 9
and its transaction is **composed** by ledger 10.

That split is the whole of this mechanism. Tracked as
[#1872](https://github.com/midnightntwrk/midnight-js/issues/1872). The decision
and the alternatives it rejected are in
`docs/adr/0034-execute-a-ledger-9-artifact-on-ledger-9-and-compose-it-for-the-head.md`;
this page describes how it works.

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

## Checking the composed transaction

The ledger 10 offer builder removes `mt_index` from a copy of each older
input. It uses the head's transcript partitions to assign shielded movements
to segments and checks that the offers match the contracts' receive claims.
The ledger 10 well-formedness check uses the parameters from the same read.
A mismatch fails before proving.

## Scopes and deployment

`withContractScopedTransaction` and `withLedger9ContractScopedTransaction`
can batch ledger 9 calls on a ledger 10 head. The scope merges ledger 10
transactions and submits once. `getCurrentStates()` returns the running
contract state tagged `v9`, alongside the original block's parameters and
Zswap state tagged `v10`. You can inspect each value with its own decoder.

To add another call to the scope, pass the same transaction context to
`callTx`. To build a call without adding it to the scope, pass the three
objects from `ctx.getCurrentStates()` directly to
`createLedger9UnprovenCallTxFromInitialStates` or `createUnprovenCallTxFromInitialStates`
for the same contract. The builder uses the running state and keeps the
scope's original block and transaction era. If you supply `crossContract`,
its `blockHash` must match that block.

The contracts package recognizes the snapshot by object identity. Rebuilding
the values from bytes loses that association, so the usual rule for provider
reads applies again. All three values must come from one block in the same era.

- A ledger 8 scope on this head fails with `scope-era-mismatch`. Use
  `withContractScopedTransaction` for a ledger 9 contract.
- A supplied ledger 10 scope context fails with `ledger10-scopes-unsupported`.
  For a ledger 10 artifact, call `submitCallTx` or `submitCallTxAsync` without
  a context. Batching those calls is tracked in
  [#1871](https://github.com/midnightntwrk/midnight-js/issues/1871).
- Deploying a ledger 9 artifact on ledger 10 fails with
  `ledger9-deploy-on-ledger10-network`. Compile for ledger 10 to deploy.

## Related reading

`./keep-state-pipeline.md` covers the ledger 8 equivalent this mechanism is
modelled on, and `packages/protocol/docs/cross-era-operation-registry.md`
covers the registry re-expression both of them use.
