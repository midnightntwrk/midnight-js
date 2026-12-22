[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / CallTranscriptSource

# Type Alias: CallTranscriptSource

> **CallTranscriptSource** = \{ `kind`: `"unpartitioned"`; `partitionContext`: [`PartitionContext`](../interfaces/PartitionContext.md); `preState`: [`EncodedStateValue`](https://github.com/midnightntwrk/midnight-ledger); `publicTranscript`: [`Op`](https://github.com/midnightntwrk/midnight-ledger)\<[`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)\>[]; \} \| \{ `fallible?`: [`Transcript`](https://github.com/midnightntwrk/midnight-ledger)\<[`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)\>; `guaranteed?`: [`Transcript`](https://github.com/midnightntwrk/midnight-ledger)\<[`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)\>; `kind`: `"partitioned"`; \}

Where a call's public transcript comes from, as plain data:

- `'unpartitioned'` — the op sequence a circuit emitted on the ledger 8
  execution leg, the state it ran against, and its [PartitionContext](../interfaces/PartitionContext.md).
- `'partitioned'` — a guaranteed/fallible pair compact-js already split;
  passed through unchanged.

## See

 - [Ledger8Execution](../../documents/Ledger8Execution.md)
 - [ComposeRefusalOrder](../../documents/ComposeRefusalOrder.md)
