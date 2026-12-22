[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnsubmittedCallTxPrivateData

# Interface: Ledger10UnsubmittedCallTxPrivateData\<C, PCK\>

The private data of an unsubmitted call transaction: the circuit execution's
private result ([Ledger10CallResultPrivate](../type-aliases/Ledger10CallResultPrivate.md)) combined with the unproven
transaction data ([Ledger10UnsubmittedTxData](Ledger10UnsubmittedTxData.md)).

## Extends

- [`Ledger10CallResultPrivate`](../type-aliases/Ledger10CallResultPrivate.md)\<`C`, `PCK`\>
- [`Ledger10UnsubmittedTxData`](Ledger10UnsubmittedTxData.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## Properties

### input

> `readonly` **input**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)

ZK representation of the circuit arguments.

#### Inherited from

`Ledger10CallResultPrivate.input`

***

### newCoins

> `readonly` **newCoins**: [`ShieldedCoinInfo`](https://github.com/midnightntwrk/midnight-ledger)[]

New coins created for the caller during the construction of the
transaction. Empty when the call minted nothing to the caller's own key.

#### Inherited from

[`Ledger10UnsubmittedTxData`](Ledger10UnsubmittedTxData.md).[`newCoins`](Ledger10UnsubmittedTxData.md#newcoins)

***

### nextPrivateState

> `readonly` **nextPrivateState**: [`PrivateState`](https://github.com/midnightntwrk/compact-js)

The private state resulting from executing the circuit.

#### Inherited from

`Ledger10CallResultPrivate.nextPrivateState`

***

### nextZswapLocalState

> `readonly` **nextZswapLocalState**: `ZswapLocalState`

The Zswap local state resulting from executing the circuit, as the era's own runtime types it.

#### Inherited from

`Ledger10CallResultPrivate.nextZswapLocalState`

***

### output

> `readonly` **output**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)

ZK representation of the circuit result.

#### Inherited from

`Ledger10CallResultPrivate.output`

***

### privateTranscriptOutputs

> `readonly` **privateTranscriptOutputs**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)[]

ZK representation of the circuit's witness call results.

#### Inherited from

`Ledger10CallResultPrivate.privateTranscriptOutputs`

***

### result

> `readonly` **result**: [`CircuitReturnType`](https://github.com/midnightntwrk/compact-js)

The JS representation of the value the circuit returned.

#### Inherited from

`Ledger10CallResultPrivate.result`

***

### unprovenTx

> `readonly` **unprovenTx**: [`LedgerTransaction`](../../../midnight-js/types/classes/LedgerTransaction.md)\<`"Unproven"`, `"v10"`\>

The unproven transaction produced, as a v9 handle. Read it with your own
ledger copy: `unprovenTx.deserialize({ v10: Transaction })`.

#### Inherited from

[`Ledger10UnsubmittedTxData`](Ledger10UnsubmittedTxData.md).[`unprovenTx`](Ledger10UnsubmittedTxData.md#unproventx)
