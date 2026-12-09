[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / CallResultPrivateBase

# Interface: CallResultPrivateBase\<Result, PrivateState\>

The private, ZK-confidential half of a circuit execution that every era carries, generic over
the circuit's return value and the private state. `nextZswapLocalState` is shared: the two
runtimes' types are mutually assignable, asserted by
`packages/protocol/src/test/v8-executable.test.ts` (see ADR 0009).

## Remarks

**Privacy-sensitive.** Every member carries data the zero-knowledge
proofs were designed to keep confidential. Do not log, serialize or transmit
a value of a type derived from this one.

## Extends

- [`ContractCallPrivateBase`](ContractCallPrivateBase.md)

## Extended by

- [`Ledger8CallResultPrivate`](../../contracts/interfaces/Ledger8CallResultPrivate.md)
- [`Ledger8CallResultPrivate`](../../../midnight-js-contracts/index/interfaces/Ledger8CallResultPrivate.md)

## Type Parameters

### Result

`Result`

What the circuit itself returned.

### PrivateState

`PrivateState`

The private state the execution produced.

## Properties

### input

> `readonly` **input**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)

ZK representation of the circuit arguments.

#### Inherited from

[`ContractCallPrivateBase`](ContractCallPrivateBase.md).[`input`](ContractCallPrivateBase.md#input)

***

### nextPrivateState

> `readonly` **nextPrivateState**: `PrivateState`

The private state resulting from executing the circuit.

***

### nextZswapLocalState

> `readonly` **nextZswapLocalState**: [`ZswapLocalState`](https://github.com/LFDT-Minokawa/compact)

The Zswap local state resulting from executing the circuit.

***

### output

> `readonly` **output**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)

ZK representation of the circuit result.

#### Inherited from

[`ContractCallPrivateBase`](ContractCallPrivateBase.md).[`output`](ContractCallPrivateBase.md#output)

***

### privateTranscriptOutputs

> `readonly` **privateTranscriptOutputs**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)[]

ZK representation of the circuit's witness call results.

#### Inherited from

[`ContractCallPrivateBase`](ContractCallPrivateBase.md).[`privateTranscriptOutputs`](ContractCallPrivateBase.md#privatetranscriptoutputs)

***

### result

> `readonly` **result**: `Result`

The JS representation of the value the circuit returned.
