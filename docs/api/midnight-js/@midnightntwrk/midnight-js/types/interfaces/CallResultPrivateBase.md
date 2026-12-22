[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / CallResultPrivateBase

# Interface: CallResultPrivateBase\<Result, PrivateState, ZswapState\>

The private, ZK-confidential half of a circuit execution that every era carries, generic over
the circuit's return value, the private state, and the era's Zswap local state.

`nextZswapLocalState` was shared while ledger 8 and ledger 9 were the only eras -- their runtimes'
types are mutually assignable, asserted by `packages/protocol/src/test/v8-executable.test.ts`
(see ADR 0009). Ledger 10 broke that: `compact-runtime-v2` no longer records tree positions, so
its state has no `currentIndex`. The parameter defaults to the shared ledger 8/9 type, so every
existing use is unchanged and only ledger 10 names its own.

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

### ZswapState

`ZswapState` = `ZswapLocalState`

The era's Zswap local state; defaults to the ledger 8/9 shape.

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

> `readonly` **nextZswapLocalState**: `ZswapState`

The Zswap local state resulting from executing the circuit, as the era's own runtime types it.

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
