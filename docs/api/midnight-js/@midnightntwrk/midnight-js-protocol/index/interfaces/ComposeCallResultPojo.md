[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / ComposeCallResultPojo

# Interface: ComposeCallResultPojo

What a composed call transaction answers with: the serialized UNPROVEN
transaction, and the partition each call was split into, in `calls` order.

## Properties

### partitions

> `readonly` **partitions**: readonly [`PartitionedCallTranscript`](../type-aliases/PartitionedCallTranscript.md)[]

***

### txBytes

> `readonly` **txBytes**: `Uint8Array`
