# 0028. Date a fetched contract state by its envelope, bounded by the head

- Status: Accepted
- Date: 2026-12-02
- Related: [ADR 0007](./0007-never-latch-the-network-head-version.md), [ADR 0020](./0020-carry-on-chain-state-as-bytes-decoded-by-the-callers-runtime.md), [ADR 0025](./0025-run-contract-scoped-transactions-on-the-ledger-8-era.md)

## Context

An operation on a contract reads two era signals: the network head, which dates
the READ, and the version tag on the fetched contract-state bytes (the envelope),
which says which runtime wrote the BYTES.

They legitimately differ after the fork. The node translates every contract's
state at the fork, and indexer `4.4.0-rc.6` serves the translated state on an
unpinned read. A ledger 8 envelope under a post-fork head is still served by a
read pinned to a pre-fork block, by a record of one action's own state, and by an
indexer older than `4.4.0-rc.6` (midnight-indexer #1605). That is the state the
keep-state path runs on.

A current-era envelope under a post-fork head is ordinary too. The fork migrates
the envelope to the current era and carries the ledger 8 verifier keys across
unchanged, so the bytes are the current decoder's to read while the artifacts that
fit the contract are still the ledger 8 ones.

The envelope is what the deserializer reads, so a wrong envelope yields a decode
failure, never a wrong answer. That makes it safe to route on.

## Decision

We will let the envelope decide which era's decoder reads the bytes, and use the
head only as an upper bound. `resolveContractStateEra` in
`packages/contracts/src/internal/era.ts` implements it:

- A state whose envelope is not NEWER than the head is accepted: a ledger 8
  envelope under either head, a current-era envelope under a current-era head.
  Eras are compared by their order in `LEDGER_ERAS` (`isNewerEra`), so a new era
  needs no change here.
- An envelope newer than the head is impossible, because no runtime can have
  written it yet. The head is re-read once, fresh (ADR 0007). If the fresh head is
  no longer older than the envelope, the first reading was stale and the
  operation is refused as `NetworkVersionStateMismatchError`, which says to re-run.
  If it is still older, the two answers cannot describe one chain:
  `IndexerInconsistencyError`. A failed re-read is refused as
  `NetworkVersionReadFailedError` with the transport failure on `cause`.

Bounding by the head does not break ADR 0007's rule that a head reading is not
evidence about any record: a state cannot be newer than the network that served
it, so the head can only refuse an impossible state, never date a possible one.

Eras are compared, never raw `protocolVersion` integers, so a same-era node bump
is not a disagreement. The envelope's era is the one
`SerializedContractState.fromBytes` checked against the bytes, and the tag-to-era
mapping is read from `LEDGER_STATE_TAGS` in `@midnightntwrk/midnight-js-protocol`,
never declared again.

## Consequences

- **Positive:** keep-state works on every read surface that serves a ledger 8
  envelope after the fork, including pinned reads and older indexers.
- **Positive:** a decoder is never handed bytes of the other era.
- **Negative:** the rule is asymmetric, so it looks like a missing check to a
  reader who expects head and envelope to match. Whether the caller's artifacts
  fit the contract is a separate question, answered by the verifier-key check
  against the keys the state declares, not by the envelope.

## Alternatives considered

- **Require the envelope era to equal the head era.** It reads as symmetry, but
  it refuses every post-fork call that meets a ledger 8 envelope, which is the
  whole keep-state path, and the error blames the read surface for serving what it
  is supposed to serve. Do not reintroduce it.
