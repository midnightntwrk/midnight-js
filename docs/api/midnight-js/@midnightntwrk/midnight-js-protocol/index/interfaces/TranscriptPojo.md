[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / TranscriptPojo

# Interface: TranscriptPojo

The result of one ledger 8 circuit call: what `wrapKeepStateCall` needs to
build a v9 call prototype. `preContractState` and `postContractState` are
live ledger 8 handles; every other member is plain data.

## See

[Ledger8Execution](../../documents/Ledger8Execution.md)

## Properties

### circuitId

> `readonly` **circuitId**: `string`

***

### input

> `readonly` **input**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)

***

### output

> `readonly` **output**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)

***

### partitionContext

> `readonly` **partitionContext**: [`PartitionContext`](PartitionContext.md)

***

### postContractState

> `readonly` **postContractState**: [`StateValue`](https://github.com/midnightntwrk/midnight-ledger)

The state the call LEFT. See [TranscriptPojo.preContractState](#precontractstate).

***

### postContractStateEncoded

> `readonly` **postContractStateEncoded**: [`EncodedStateValue`](https://github.com/midnightntwrk/midnight-ledger)

The post-call state as an [EncodedStateValue](https://github.com/midnightntwrk/midnight-ledger), which can be
persisted, cloned or sent to a worker, unlike the handle.

***

### preContractState

> `readonly` **preContractState**: [`StateValue`](https://github.com/midnightntwrk/midnight-ledger)

The state the call BOUND to. Same type as
[TranscriptPojo.postContractState](#postcontractstate), so swapping them is not a compile
error; partitioning against the wrong one is refused or mis-charged.

***

### privateStateAfter

> `readonly` **privateStateAfter**: `unknown`

***

### privateTranscriptOutputs

> `readonly` **privateTranscriptOutputs**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)[]

***

### publicTranscript

> `readonly` **publicTranscript**: [`Op`](https://github.com/midnightntwrk/midnight-ledger)\<[`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)\>[]

***

### result

> `readonly` **result**: `unknown`

***

### zswapLocalState

> `readonly` **zswapLocalState**: `ZswapLocalState`
