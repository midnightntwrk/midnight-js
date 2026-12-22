# 0034. Execute a ledger 9 artifact on ledger 9 and compose it for the head

- Status: Accepted
- Date: 2026-12-21
- Related: [ADR 0015](./0015-retained-era-execution-on-compact-js.md), [ADR 0017](./0017-error-codes-are-the-contract.md), [ADR 0020](./0020-carry-on-chain-state-as-bytes-decoded-by-the-callers-runtime.md), [ADR 0025](./0025-run-contract-scoped-transactions-on-the-ledger-8-era.md), [ADR 0028](./0028-date-a-fetched-contract-state-by-its-envelope-bounded-by-the-head.md)

## Context

After the ledger 9 to ledger 10 fork, contracts compiled by the ledger 9 Compact
toolchain are still on chain and dApps still hold their artifacts. Four facts
shape what the framework can do with them:

- A compiled contract binds its Compact runtime at module scope
  (`@midnightntwrk/compact-runtime-v1` for ledger 9). It executes on that runtime
  whatever the head is on.
- A ledger 10 head cannot read a ledger 9 transaction.
- Of the three states a call needs, ledger 9 and ledger 10 share the tags of the
  Zswap chain state and the ledger parameters. Only the contract state tag
  differs, so it is the only one that still names an era.
- Ledger 8 met the same problem at the previous fork and has its own pipeline
  for it (`packages/contracts/src/internal/ledger8-*.ts`, ADR 0015).

## Decision

1. **A ledger 9 artifact keeps working for calls after the fork.** The call
   executes on ledger 9 and its transaction is composed by the ledger of the
   head. Only plain data crosses between the two (ADR 0020): the transcript
   crosses as partition inputs and the head partitions it.
2. **There is one path for it, not a second copy of the ledger 8 pipeline.** It is
   `internal/ledger9-on-newer-head.ts`. The helper that re-expresses a contract's
   entry points for the head (`reexpressOperationsForLedger10`) lives in
   `protocol`, and the ledger 8 pipeline uses the same one.
3. **Ledger 8 stays.** `ERA_PAIRING` rules every artifact era against every head
   era by one rule: an artifact runs fully on its own era, runs calls only on a
   later head, and runs nothing on an earlier one. A ledger 8 call on a ledger 10
   head is composed for ledger 10 directly, not through ledger 9.
4. **The composing era is read from the contract state the call fetched.** It
   travels with the states as `Ledger9ComposeTarget`, through the scope cache
   too. It is never taken from the artifact, and a single call still makes no
   separate head read.
5. **A ledger 9 scope runs on a ledger 9 or a ledger 10 head.** It merges
   transactions of the head's era and submits once. A ledger 10 artifact cannot
   join a scope, and a mixed-era scope stays refused (ADR 0025).
6. **Calls are kept; deploy and maintenance are not.** A single call, a scoped
   call and a call built from initial states all run. A ledger 10 contract state
   is decoded by the head's facade and rebuilt as ledger 9 for execution. A
   ledger 9 artifact cannot deploy or maintain on a ledger 10 head: recompile it
   for ledger 10.
7. **Each new refusal has its own reason** (ADR 0017), because a caller branches
   on it:
   - `ledger10-artifact-on-ledger8-network`, `ledger10-artifact-on-ledger9-network`
   - `ledger8-deploy-on-ledger10-network`, `ledger9-deploy-on-ledger10-network`
   - `ledger8-maintenance-on-ledger10-network`, `ledger9-maintenance-on-ledger10-network`
   - `ledger8-artifact-on-ledger10-contract`
   - `ledger10-scopes-unsupported`

   A ledger 9 runtime that cannot be loaded is `Ledger9RuntimeMissingError`.

[Running a ledger 9 contract after the ledger 10 fork](../../packages/contracts/docs/ledger9-on-a-newer-head.md)
describes how the mechanism works.

## Consequences

- **Positive:** a dApp keeps calling its ledger 9 contracts across the fork
  without recompiling. Both older eras reach the head through the same helpers.
  Every refused pair of artifact and head has a reason a caller can branch on.
- **Negative:** a ledger 9 call after the fork loads two ledgers. Each fork adds
  an older-era path to keep. A dApp must recompile to deploy or maintain after
  the fork.
- **Follow-ups:** ledger 10 calls cannot be batched in one scope
  ([#1871](https://github.com/midnightntwrk/midnight-js/issues/1871)).

## Alternatives considered

- **A second pipeline for ledger 9, copied from `ledger8-*`.** It would repeat the
  same moves. Sharing the helpers keeps one implementation of each.
- **Drop ledger 8 at this fork.** A contract deployed before the first fork keeps
  its ledger 8 keys through both state translations, so its ledger 8 artifacts
  are still the ones that describe it.
- **Take the composing era from the artifact.** The artifact is ledger 9 by
  definition on this path and says nothing about the head.
- **Hand the executing era's transcript to the head as it is.** A ledger 9
  runtime object cannot cross into a ledger 10 constructor, and the partition
  would be charged against the wrong ledger parameters.
- **Reuse the existing reasons for the new refusals.** With three eras a verdict
  no longer says which pair produced it, so a ledger 9 deploy on a ledger 10
  head would report itself as a ledger 8 deploy on a ledger 9 head.
