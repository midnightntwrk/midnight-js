[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / FinalizedTxRecord

# Interface: FinalizedTxRecord

The era-independent metadata every finalized-transaction record carries,
whichever ledger runtime produced it.

Both variants of [FinalizedTxRead](../type-aliases/FinalizedTxRead.md) extend this, so the two
variants differ only in their era, carried by `era` and by the era of the
`tx` handle, and cannot drift apart as fields are added here.

## Extended by

- [`Ledger9FinalizedTxData`](Ledger9FinalizedTxData.md)
- [`Ledger10FinalizedTxData`](Ledger10FinalizedTxData.md)
- [`Ledger8FinalizedTxData`](Ledger8FinalizedTxData.md)

## Properties

### blockAuthor

> `readonly` **blockAuthor**: `string` \| `null`

The author of the block in which the transaction was included.

***

### blockHash

> `readonly` **blockHash**: `string`

The block hash of the block in which the transaction was included.

***

### blockHeight

> `readonly` **blockHeight**: `number`

The block height of the block in which the transaction was included.

***

### blockTimestamp

> `readonly` **blockTimestamp**: `number`

The timestamp of the block in which the transaction was included.

***

### fees

> `readonly` **fees**: [`Fees`](../type-aliases/Fees.md)

The fees associated with the transaction, including both paid and estimated fees.

***

### identifiers

> `readonly` **identifiers**: readonly `string`[]

All transaction IDs of the submitted transaction.

***

### indexerId

> `readonly` **indexerId**: `number`

The indexer internal db ID.

***

### protocolVersion

> `readonly` **protocolVersion**: `number`

The protocol version of the transaction.

***

### segmentStatusMap

> `readonly` **segmentStatusMap**: `Map`\<`number`, [`SegmentStatus`](../type-aliases/SegmentStatus.md)\> \| `undefined`

The map that associates segment identifiers (numbers) with their corresponding status [SegmentStatus](../type-aliases/SegmentStatus.md).
The segment identifier is represented as a number (key in the map), and the status indicates the success or failure of the transaction update.

***

### status

> `readonly` **status**: [`TxStatus`](../type-aliases/TxStatus.md)

The status of a submitted transaction.

***

### txHash

> `readonly` **txHash**: `string`

The transaction hash of the transaction in which the original transaction was included.

***

### txId

> `readonly` **txId**: `string`

One of the transaction ID of the submitted transaction.

***

### unshielded

> `readonly` **unshielded**: [`UnshieldedUtxos`](../type-aliases/UnshieldedUtxos.md)

Represents the unshielded outputs, typically used for transactions or operations
involving data or values that are not encrypted or concealed.
