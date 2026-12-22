[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnsubmittedDeployTxPrivateDataFull

# Interface: Ledger10UnsubmittedDeployTxPrivateDataFull\<C\>

The private data of an unsubmitted deployment transaction: the deploy-specific
private data ([Ledger10UnsubmittedDeployTxPrivateData](Ledger10UnsubmittedDeployTxPrivateData.md)) combined with the
unproven transaction data ([Ledger10UnsubmittedTxData](Ledger10UnsubmittedTxData.md)) and the Zswap state
produced by running the contract constructor.

## Extends

- [`Ledger10UnsubmittedDeployTxPrivateData`](Ledger10UnsubmittedDeployTxPrivateData.md)\<`C`\>
- [`Ledger10UnsubmittedTxData`](Ledger10UnsubmittedTxData.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### initialPrivateState

> `readonly` **initialPrivateState**: [`PrivateState`](https://github.com/midnightntwrk/compact-js)\<`C`\>

The initial private state of the contract deployed to the blockchain. This
value is persisted if the transaction succeeds.

#### Inherited from

[`Ledger10UnsubmittedDeployTxPrivateData`](Ledger10UnsubmittedDeployTxPrivateData.md).[`initialPrivateState`](Ledger10UnsubmittedDeployTxPrivateData.md#initialprivatestate)

***

### initialZswapState

> `readonly` **initialZswapState**: `ZswapLocalState`

The Zswap state produced as a result of running the contract constructor. Useful for when
inputs or outputs are created in the contract constructor.

***

### newCoins

> `readonly` **newCoins**: [`ShieldedCoinInfo`](https://github.com/midnightntwrk/midnight-ledger)[]

New coins created for the caller during the construction of the
transaction. Empty when the call minted nothing to the caller's own key.

#### Inherited from

[`Ledger10UnsubmittedTxData`](Ledger10UnsubmittedTxData.md).[`newCoins`](Ledger10UnsubmittedTxData.md#newcoins)

***

### signingKey

> `readonly` **signingKey**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

The signing key that was added as the deployed contract's maintenance authority.

#### Inherited from

[`Ledger10UnsubmittedDeployTxPrivateData`](Ledger10UnsubmittedDeployTxPrivateData.md).[`signingKey`](Ledger10UnsubmittedDeployTxPrivateData.md#signingkey)

***

### unprovenTx

> `readonly` **unprovenTx**: [`LedgerTransaction`](../../../midnight-js/types/classes/LedgerTransaction.md)\<`"Unproven"`, `"v10"`\>

The unproven transaction produced, as a v9 handle. Read it with your own
ledger copy: `unprovenTx.deserialize({ v10: Transaction })`.

#### Inherited from

[`Ledger10UnsubmittedTxData`](Ledger10UnsubmittedTxData.md).[`unprovenTx`](Ledger10UnsubmittedTxData.md#unproventx)
