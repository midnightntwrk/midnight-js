[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / PartitionContext

# Interface: PartitionContext

The query-context state a call recorded while it ran, which its pre-call
state bytes do not carry.

`block` and `effects` are the PRE-call values; `comIndices` is the POST-call
map. Plain data on every member.

## See

 - [ComposeRefusalOrder](../../documents/ComposeRefusalOrder.md)
 - [Ledger8Execution](../../documents/Ledger8Execution.md)

## Properties

### block

> `readonly` **block**: [`CallContext`](https://github.com/midnightntwrk/midnight-ledger)

***

### comIndices

> `readonly` **comIndices**: `ReadonlyMap`\<`string`, `bigint`\>

Commitment -> the index the runtime recorded it at. Empty for a call that received no coin.

***

### effects

> `readonly` **effects**: [`Effects`](https://github.com/midnightntwrk/midnight-ledger)
