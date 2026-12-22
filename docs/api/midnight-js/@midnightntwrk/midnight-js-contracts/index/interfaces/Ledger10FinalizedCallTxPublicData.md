[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10FinalizedCallTxPublicData

# Interface: Ledger10FinalizedCallTxPublicData

The public data of a finalized call transaction: the circuit execution's
public result ([Ledger10CallResultPublic](Ledger10CallResultPublic.md)) combined with the finalized
transaction data ([Ledger10FinalizedTxData](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md)).

## Extends

- [`Ledger10CallResultPublic`](Ledger10CallResultPublic.md)
- [`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md)

## Properties

### blockAuthor

> `readonly` **blockAuthor**: `string` \| `null`

The author of the block in which the transaction was included.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`blockAuthor`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#blockauthor)

***

### blockHash

> `readonly` **blockHash**: `string`

The block hash of the block in which the transaction was included.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`blockHash`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#blockhash)

***

### blockHeight

> `readonly` **blockHeight**: `number`

The block height of the block in which the transaction was included.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`blockHeight`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#blockheight)

***

### blockTimestamp

> `readonly` **blockTimestamp**: `number`

The timestamp of the block in which the transaction was included.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`blockTimestamp`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#blocktimestamp)

***

### era

> `readonly` **era**: `"v10"`

Discriminant identifying this as a v10 ledger record.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`era`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#era)

***

### fees

> `readonly` **fees**: [`Fees`](../../../midnight-js/types/type-aliases/Fees.md)

The fees associated with the transaction, including both paid and estimated fees.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`fees`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#fees)

***

### identifiers

> `readonly` **identifiers**: readonly `string`[]

All transaction IDs of the submitted transaction.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`identifiers`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#identifiers)

***

### indexerId

> `readonly` **indexerId**: `number`

The indexer internal db ID.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`indexerId`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#indexerid)

***

### logEvents

> `readonly` **logEvents**: readonly `LogEvent`[]

The MIP-0002 contract log events emitted during circuit execution. Surfaced on the `compact-js`
executor result and typed by `compact-runtime`'s `LogEvent10`, published here as `Ledger10LogEvent`. This is the single
execution-wide list across the whole call tree (not just the root call), in emission order; each
event is tagged with its emitting contract's address, so a per-contract view is a filter over
that address.

Events are carried **raw** — decode on demand with `Ledger10ContractLog.decodeAll` (re-exported from
this package). The decoder degrades gracefully and never throws, but it is `@experimental`: a
successful decode can still yield a silently-wrong payload, so treat decoded values with care.
Empty when the circuit emits no logs.

#### Inherited from

[`Ledger10CallResultPublic`](Ledger10CallResultPublic.md).[`logEvents`](Ledger10CallResultPublic.md#logevents)

***

### nextContractState

> `readonly` **nextContractState**: `StateValue`

The public state resulting from executing the circuit.

#### Inherited from

[`Ledger10CallResultPublic`](Ledger10CallResultPublic.md).[`nextContractState`](Ledger10CallResultPublic.md#nextcontractstate)

***

### nextContractStateEncoded

> `readonly` **nextContractStateEncoded**: `EncodedStateValue`

The same state as an EncodedStateValue10: the form that survives this
process, a `structuredClone`, a worker transfer and storage.

The handle above is valid only while the runtime instance that produced it
is loaded -- anything that walks it sees `__wbg_ptr`, an integer that means
nothing outside its module. `EncodedStateValue10` is pinned identical across
`onchain-runtime-v3`, `ledger-v8` and `ledger-v9`, so this is the member
era-agnostic code reads and the one to persist, in either era.

Derived from the handle rather than fetched again, so the two cannot
describe different states. It costs one encode per call; read
[Ledger10CallResultPublic.nextContractState](Ledger10CallResultPublic.md#nextcontractstate) instead when the value never
leaves the process that produced it.

#### See

ADR 0010 for the decision to publish the handle AND the bytes.

#### Inherited from

[`Ledger10CallResultPublic`](Ledger10CallResultPublic.md).[`nextContractStateEncoded`](Ledger10CallResultPublic.md#nextcontractstateencoded)

***

### partitionedTranscript

> `readonly` **partitionedTranscript**: [`PartitionedTranscript`](https://github.com/midnightntwrk/midnight-ledger)

The public transcript partitioned into its guaranteed and fallible halves.
The guaranteed half must succeed for the transaction to be valid; the
fallible half may fail without invalidating it.

#### Inherited from

[`Ledger10CallResultPublic`](Ledger10CallResultPublic.md).[`partitionedTranscript`](Ledger10CallResultPublic.md#partitionedtranscript)

***

### protocolVersion

> `readonly` **protocolVersion**: `number`

The protocol version of the transaction.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`protocolVersion`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#protocolversion)

***

### publicTranscript

> `readonly` **publicTranscript**: [`Op`](https://github.com/midnightntwrk/midnight-ledger)\<[`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)\>[]

The public transcript the execution produced, unpartitioned.

#### Inherited from

[`Ledger10CallResultPublic`](Ledger10CallResultPublic.md).[`publicTranscript`](Ledger10CallResultPublic.md#publictranscript)

***

### segmentStatusMap

> `readonly` **segmentStatusMap**: `Map`\<`number`, [`SegmentStatus`](../../../midnight-js/types/type-aliases/SegmentStatus.md)\> \| `undefined`

The map that associates segment identifiers (numbers) with their corresponding status [SegmentStatus](../../../midnight-js/types/type-aliases/SegmentStatus.md).
The segment identifier is represented as a number (key in the map), and the status indicates the success or failure of the transaction update.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`segmentStatusMap`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#segmentstatusmap)

***

### status

> `readonly` **status**: [`TxStatus`](../../../midnight-js/types/type-aliases/TxStatus.md)

The status of a submitted transaction.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`status`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#status)

***

### tx

> `readonly` **tx**: [`LedgerTransaction`](../../../midnight-js/types/classes/LedgerTransaction.md)\<`"Finalized"`, `"v10"`\>

The transaction that was finalized, as a v10 handle.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`tx`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#tx)

***

### txHash

> `readonly` **txHash**: `string`

The transaction hash of the transaction in which the original transaction was included.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`txHash`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#txhash)

***

### txId

> `readonly` **txId**: `string`

One of the transaction ID of the submitted transaction.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`txId`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#txid)

***

### unshielded

> `readonly` **unshielded**: [`UnshieldedUtxos`](../../../midnight-js/types/type-aliases/UnshieldedUtxos.md)

Represents the unshielded outputs, typically used for transactions or operations
involving data or values that are not encrypted or concealed.

#### Inherited from

[`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md).[`unshielded`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md#unshielded)
