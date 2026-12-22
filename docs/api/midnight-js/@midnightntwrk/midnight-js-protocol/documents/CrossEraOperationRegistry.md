[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../README.md) / CrossEraOperationRegistry

# Carrying a ledger 8 contract's operations into the current era

A contract deployed before the fork can still be served after it carrying its
ledger 8 envelope: by a read pinned to a pre-fork block, by a record of one
action's own state, and by an indexer older than `4.4.0-rc.6`, which serves a
contract untouched since the fork that way for good (midnight-indexer #1605).
The current ledger's composer cannot deserialize those bytes — it accepts only
its own envelope — so a keep-state call had nothing to hand it and could not be
composed at all.

`reexpressOperationsForLedger9` (`packages/protocol/src/lib/v9/operations.ts`)
is what closes that gap. This document records what actually crosses the era
boundary there, why it is a faithful re-expression rather than a substitution,
and what it deliberately leaves behind.

The composition this feeds is [ComposeRefusalOrder](ComposeRefusalOrder.md);
the execution half of the same keep-state path is
[Ledger8Execution](Ledger8Execution.md).

## What the composer actually wants

The `contractState` a composition takes is NOT the state being proven.

`assembleCallPrototype` uses it for exactly one thing: looking up the
`ContractOperation` for the circuit, to read its verifier key. The state the call
is bound to travels separately, as the transcript's `preState`.

So what has to cross the era boundary is the OPERATION REGISTRY, not the state.
That is the whole of what this function carries, and reading it as a state
conversion is the misunderstanding worth guarding against.

Before the fork the chain's own bytes are already in the composer's era, so the
keep-state pipeline passes them through untouched. A constructor-built state
would not do there: it declares its entry points with blank verifier keys.

## Why this is faithful, not a substitution

Nothing is minted here. Every verifier key written out is one the chain already
holds:

- The keys come from the chain's own state, read through the ledger 8 decoder.
- The caller has already checked its local artifact against them — see
  [VerifierKeys](VerifierKeys.md).
- The current ledger models ledger 8 operations NATIVELY.
  `ContractOperationVersion` carries a `'v3'` variant precisely for them, so a key
  preserved across the fork is a value this ledger is built to hold.

That last point is the load-bearing one. This is not a shim that dresses an old
key as a new one; it is the current ledger's own representation of an operation
from the previous era.

## The primary state is left at its default

Deliberately. A caller that needed the state itself would be reading it from
`ContractStatePojo.state`, not from this registry.

Filling the primary state here would produce a value that looks authoritative,
travels into a composition that never reads it, and would have to be kept in step
with a state this function is not given.

## The empty registry is a refusal

If no entry point carries a key, the function raises `ComposeOptionError` rather
than returning a registry that answers for nothing.

The refusal belongs here, not one layer down. Left to the composer, the failure
would name a CIRCUIT — the first one looked up and not found — and send a caller
to audit an entry point that is fine. Raised here it names the real condition:
the state carried no keys at all.

An entry point WITHOUT a key is skipped rather than refused one by one. A
contract may declare an entry point this call never touches, and if the circuit
being called is the one missing a key, the composer names it precisely.

## Rebuilding a whole executable state, not just the registry

`rebuildLedger9ExecutableState` sits beside the re-expression helpers and shares
their `registerOperations` step, but answers a different question: it produces a
complete ledger 9 `ContractState` from state a LATER ledger wrote, so a ledger 9
circuit can execute against a contract whose chain state has crossed the fork.

It exists because of an asymmetry in the state tags. Of the three states a call
needs, only one has to be converted:

| State | v9 tag vs v10 tag | Consequence |
|---|---|---|
| `ZswapChainState` | shared by every era | the ledger 9 reader works on the head's bytes unchanged |
| `LedgerParameters` | shared by v9 and v10 | the ledger 9 reader works; the bytes are byte-identical |
| `ContractState` | **distinct** (`contract-state[v8]` vs `[v9]`) | must be decoded by the head's facade and rebuilt |

`../src/lib/shared/state-tags.ts` asserts that distinctness at compile time
(`_ContractStateTagsAreDistinct`), so the asymmetry cannot drift unnoticed.

Like the re-expression helpers it returns BYTES, not a handle, so the caller
decodes with its own runtime (ADR 0020) — in practice `compact-runtime-v1`,
which reads this ledger's contract-state serialization.

The execution state differs from the composition registry in three ways.

- **A ledger 10-only key affects just its circuit.** The ledger 9 runtime
  cannot read `verifier-key[v8]`. The rebuild omits that operation and
  keeps the other registered keys. Other key decoding errors still abort
  the rebuild.

- **An all-blank registry is not refused.** For a registry, no keyed slot means
  nothing to answer with. For a state to EXECUTE against, it is simply a state.
- **The maintenance authority is not carried**, because `ContractStatePojo` never
  recorded one. This state is for executing a circuit, never for signing a
  maintenance update.

## Related reading

`packages/contracts/docs/keep-state-pipeline.md` covers the pipeline this sits
in, and `docs/adr/0004-lazy-v8-era-access-via-protocol-subpath.md` covers why the
ledger 8 decoder is reached through a subpath import.
