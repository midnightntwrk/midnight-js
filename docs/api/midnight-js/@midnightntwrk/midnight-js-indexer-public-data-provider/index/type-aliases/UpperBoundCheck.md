[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-indexer-public-data-provider](../../README.md) / [index](../README.md) / UpperBoundCheck

# Type Alias: UpperBoundCheck

> **UpperBoundCheck** = `"check"` \| `"skip"`

Whether the `protocolVersion` handed to toContractStateRead may be
trusted as an upper bound on the ledger version in the state's version tag.

`'check'`: the version describes the same block as the bytes, as on a pinned read,
so a newer state is an indexer fault. `'skip'`: an unpinned read whose block and state can
straddle a fork; only the comparison is dropped, and a `protocolVersion` this build cannot place
is still refused. See [ContractStateReads](../../documents/ContractStateReads.md).
