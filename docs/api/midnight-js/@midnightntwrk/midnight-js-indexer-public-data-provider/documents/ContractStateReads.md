[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-indexer-public-data-provider](../README.md) / ContractStateReads

# Dating a contract-state read

`queryContractState`, `queryZSwapAndContractState` and `watchForContractState`
return a contract state together with the `protocolVersion` of a block that
dates it. This document records which block that is, when its version may bound
the state's era, and why the zswap commitment tree comes from that block.

The code is `src/provider.ts`, `src/query-definitions.ts` and `src/codec.ts`.

## One request is one round trip, not one snapshot

Each read asks for `block(offset:)` and `contract(address:, offset:)` in one
GraphQL document. The indexer resolves Query-root siblings concurrently, from
independent reads, so composing them buys one round trip, not a consistent
snapshot.

- **Pinned** (the caller passes a block height or hash): both fields resolve
  against that one block. `contract(offset:)` answers "as of" the block: the
  contract's latest action at or before it. Cross-contract reads need this.
- **Unpinned** (no offset): both fields follow the chain tip, so a block indexed
  between the two reads can put them on either side of a fork.

`queryContractState` and `watchForContractState` refuse a state served with no
block to date it as an inconsistent indexer (`IndexerDataError`), not as an absent
contract: dating it would mean guessing the era. `queryZSwapAndContractState`
returns `null` when the block is missing, the same as for an absent contract.

## When the block's version bounds the state's era

The version tag on the state's bytes gives its era, and the block's
`protocolVersion` is an upper bound on it. `UpperBoundCheck` says whether the
bound is applied:

- `'check'` when the version certainly describes the same block as the bytes: a
  pinned read, or a version read from the same resolution that produced the
  state. A state newer than its block is then an indexer fault.
- `'skip'` for an unpinned read of Query-root siblings, which can straddle a fork
  with nothing wrong anywhere. `getPublicStates` in the contracts package calls
  `queryZSwapAndContractState` with no offset when it is given no block hash, so
  this is the common read path. Only the comparison is dropped: the version tag
  still decides which decoder may read the bytes, and a `protocolVersion` this
  build cannot place on the era timeline is still refused.

`watchForContractState` always skips: it polls an unpinned query, and no caller
can pin it.

## The zswap tree comes from the queried block

`queryZSwapAndContractState` takes the contract's zswap commitment tree from the
queried block's ledger state, not from the contract's last action. The ledger
keeps only a window of past commitment-tree roots, so a tree from the contract's
last modification can age out and be useless for building a transaction; the
queried block's tree is the one execution needs.

The zswap chain state carries no era tag of its own: both runtimes write
`zswap-ledger-state[v5]` and read each other's bytes back unchanged (measured in
`src/test/ledger-parameters.test.ts`, and recorded in
`docs/architecture/era-tagged-payload-decoders.md`). It takes the era of the ledger
parameters of its block.
