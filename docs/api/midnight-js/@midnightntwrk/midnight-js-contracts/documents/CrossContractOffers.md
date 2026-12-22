[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../README.md) / CrossContractOffers

# Assembling coin offers across a cross-contract call tree

A circuit can call other contracts. Every call in that tree can move coins, so the
transaction's offers are built from the activity of every call, not only the
root. This page explains how the call tree is read, how its shielded and
unshielded movements become offers, and why each rule is there.

The code lives in `internal/utils/contract-state-provider.ts`,
`internal/utils/ledger-utils.ts` and `internal/utils/zswap-utils.ts`.

## Reading the call tree from one block

The callee states are resolved LAZILY, during the one circuit run. The Compact
runtime asks `ContractStateProvider.getContractState` for a callee's state at the
moment it makes the call, and caches it for the rest of the run. So no callee
address has to be known in advance, and the circuit is not executed twice.

Every callee is read at the same block the root contract's state was read at, so
the whole tree comes from one chain snapshot. That block is also the circuit's
`parentBlockHash`.

Each callee is fetched with `queryZSwapAndContractState` rather than
`queryContractState`. One round trip returns both halves at one block: the
contract state the runtime needs to run the call, and the callee's Zswap chain
state, which assembly needs only if that callee spends a shielded coin it already
holds. The Zswap half is fetched for every callee, even one that moves no coins, so
the read stays atomic and no second query is anchored at a different block.

A callee needs its OWN Zswap chain state to build a Merkle path: the root
contract's view has every other contract's leaves collapsed out of it.

## Building each call

The calls arrive in execution-trace order: callees first, the root last. Each
call's operation comes from that contract's state. A sub-call reuses the
communication-commitment randomness the runtime bound it to its caller with; the
root, being nobody's callee, samples fresh randomness. Each call's key location is
the contract-qualified form, because circuit names alone are ambiguous across
contracts. It also embeds the hash of the operation's deployed verifier key, so a
prover resolves the artifacts by content (`ZKConfigRegistry`). An operation with no
deployed key is refused there with `BlankVerifierKeySlotError`, not left to fail
as an opaque hasher error.

## Unshielded outputs

A user-addressed unshielded output can come from any call in the tree. The
transaction has one guaranteed and one fallible unshielded offer, so each one
aggregates the user-addressed outputs of every call, per segment. Built from the
root alone, it would drop a callee's payout and the transaction would be rejected
as unbalanced.

## Shielded offers

A shielded coin sent to a contract is credited only if that contract claims the
receive in the same transaction. For a callee that means running
`receiveShielded` during the call. So every callee's coins have to reach the
offers, and each contract-owned input has to be bound to the contract that spent
it, because a contract-owned nullifier hashes that contract's address.

Routing follows the ledger's reference implementation
(`midnight-ledger/ledger/src/construct.rs`), applied per call:

- an output goes to the segment whose transcript has its commitment in
  `claimedShieldedReceives ∪ claimedShieldedSpends`;
- an input goes to the segment whose transcript has its nullifier in
  `claimedNullifiers`;
- a transient pairs an input with an output for the same coin AND the same owner,
  found anywhere in the tree, because the coin a callee re-spends was usually
  created by its caller.

### One set of buckets, keyed by commitment and nullifier

Outputs and transients are keyed by coin commitment, inputs by nullifier. Both
keys already include the owner: a commitment is `H(coin ‖ recipient)` and a
nullifier `H(coin ‖ sender)`. That is what makes one shared set of buckets correct
across the whole tree:

- The same coin sent by one contract and received by another appears in both
  contracts' local states, and must reach the ledger as exactly ONE output. A
  duplicate commitment is rejected as "faerie gold". Keying by commitment
  collapses the pair.
- Two contracts holding coins with identical `{nonce, type, value}` stay
  distinct, because their commitments differ by recipient.

Keying by serialized coin info was rejected: it would merge those two contracts'
coins.

### Folding per owner first

A contract's Zswap local state is one accumulator, not one per call. A contract
called N times reports the same coins N times. So the per-call contributions are
folded into one activity per owner BEFORE routing, and every collision left after
that means what it says: two different owners meeting on one coin.

The fold takes the UNION of the snapshots by coin identity, not the last
snapshot. The snapshots are views of one growing accumulator, so their union is
that accumulator, and it does not depend on where in the trace each call landed.
An item is routed against every transcript its owner produced, because a coin
carried into a later call was claimed in an earlier one's transcript.

When two owners meet on one coin (the send/receive pair), both sides must agree on
the segment: sequencing forbids a call in the guaranteed section from containing a
fallible one. If they disagree, the local states and the transcripts disagree, and
picking one would produce an offer the ledger rejects, so assembly throws.

### Transients are proved at index 0

The input half of a transient is proved against a tree holding exactly one leaf:
the coin's own output, at index 0 (`zswap/src/construct.rs`). The `mt_index` the
local state reports is a position among the transaction's commitments, which is
what a settled coin proves against and the wrong coordinate here. Passing it
through would claim membership where the leaf is not.

A settled coin is proved against the commitment tree, which needs the owning
contract (the nullifier binds the spender) and that contract's own view of the
tree. The tree is rehashed once per owner, and only when a settled coin asks for
it.

### When there is no transcript

`zswapStateToOffer` builds one guaranteed offer for callers that have no
partitioned transcript: the deploy path, and tests written before offers were
segmented. With no transcript, or with only one half of it, an item that matches
nothing goes to the guaranteed segment and nothing throws. When both
transcript halves are given and an item matches neither, assembly throws instead of
falling back, because that fallback is the failure segmented routing exists to fix.

## Checking offers against transcripts before submission

Offers and transcripts come from the same execution but different code, so they
can disagree. For each contract-addressed coin, the number of times the offers
carry it must equal the number of times that contract's transcripts claim to
receive it. The chain enforces the same equality, but only after proving, and it
reports just an error code that names neither side
(`midnight-ledger/ledger/src/verify.rs`). Both sides are in hand before proving,
so assembly compares them first and says what differs.
