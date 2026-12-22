[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / Ledger9UnsubmittedCallTxPrivateData

# Interface: Ledger9UnsubmittedCallTxPrivateData\<C, PCK\>

The private data of an unsubmitted call transaction: the circuit execution's
private result ([Ledger9CallResultPrivate](../type-aliases/Ledger9CallResultPrivate.md)) combined with the unproven
transaction data ([Ledger9UnsubmittedTxData](Ledger9UnsubmittedTxData.md)).

## Extends

- [`Ledger9CallResultPrivate`](../type-aliases/Ledger9CallResultPrivate.md)\<`C`, `PCK`\>
- `Omit`\<[`Ledger9UnsubmittedTxData`](Ledger9UnsubmittedTxData.md), `"unprovenTx"`\>

## Type Parameters

### C

`C` *extends* [`Contract$1.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract$1.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## Properties

### input

> `readonly` **input**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)

ZK representation of the circuit arguments.

#### Inherited from

`Ledger9CallResultPrivate.input`

***

### newCoins

> `readonly` **newCoins**: [`ShieldedCoinInfo`](https://github.com/midnightntwrk/midnight-ledger)[]

New coins created for the caller during the construction of the
transaction. Empty when the call minted nothing to the caller's own key.

#### Inherited from

[`UnsubmittedTxDataBase`](../../types/interfaces/UnsubmittedTxDataBase.md).[`newCoins`](../../types/interfaces/UnsubmittedTxDataBase.md#newcoins)

***

### nextPrivateState

> `readonly` **nextPrivateState**: [`PrivateState`](https://github.com/midnightntwrk/compact-js)

The private state resulting from executing the circuit.

#### Inherited from

`Ledger9CallResultPrivate.nextPrivateState`

***

### nextZswapLocalState

> `readonly` **nextZswapLocalState**: `ZswapLocalState`

The Zswap local state resulting from executing the circuit, as the era's own runtime types it.

#### Inherited from

`Ledger9CallResultPrivate.nextZswapLocalState`

***

### output

> `readonly` **output**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)

ZK representation of the circuit result.

#### Inherited from

`Ledger9CallResultPrivate.output`

***

### privateTranscriptOutputs

> `readonly` **privateTranscriptOutputs**: [`AlignedValue`](https://github.com/midnightntwrk/midnight-ledger)[]

ZK representation of the circuit's witness call results.

#### Inherited from

`Ledger9CallResultPrivate.privateTranscriptOutputs`

***

### result

> `readonly` **result**: [`CircuitReturnType`](https://github.com/midnightntwrk/compact-js)

The JS representation of the value the circuit returned.

#### Inherited from

`Ledger9CallResultPrivate.result`

***

### unprovenTx

> `readonly` **unprovenTx**: [`LedgerTransaction`](../../types/classes/LedgerTransaction.md)\<`"Unproven"`, `"v9"` \| `"v10"`\>

The unproven transaction produced, as a handle of the era the NETWORK HEAD is on: v9 before the
ledger 10 fork and v10 after it.

A ledger 9 contract keeps being CALLABLE across that fork (#1872), and the transaction then has
to be one the new head can read — so a call's handle follows the head where a
[Ledger9UnsubmittedDeployTxData](Ledger9UnsubmittedDeployTxData.md)'s stays v9, a ledger 9 DEPLOY being refused outright on a
ledger 10 head. The artifact's own era is still `era: 'v9'` on the result around this (ADR 0011);
only the transaction moves.

Narrow on `unprovenTx.era` before decoding it with your own ledger copy:
`unprovenTx.deserialize({ v9: Transaction, v10: Transaction10 })`.
