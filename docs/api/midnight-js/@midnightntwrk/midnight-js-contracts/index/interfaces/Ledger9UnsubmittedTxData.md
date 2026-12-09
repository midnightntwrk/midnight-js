[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9UnsubmittedTxData

# Interface: Ledger9UnsubmittedTxData

Data relevant to any unsubmitted transaction.

## Remarks

**Privacy-sensitive type.** Every field on this type is private: the `unprovenTx` field carries
the unproven transaction that the underlying zero-knowledge proofs were designed to keep
confidential, and `newCoins` includes shielded coin material that must not leak. Do not log,
serialize or transmit it; see `docs/guides/privacy-sensitive-results.md`.

## Extends

- [`UnsubmittedTxDataBase`](../../../midnight-js/types/interfaces/UnsubmittedTxDataBase.md)

## Extended by

- [`Ledger9UnsubmittedCallTxPrivateData`](Ledger9UnsubmittedCallTxPrivateData.md)
- [`Ledger9UnsubmittedDeployTxPrivateDataFull`](Ledger9UnsubmittedDeployTxPrivateDataFull.md)

## Properties

### newCoins

> `readonly` **newCoins**: [`ShieldedCoinInfo`](https://github.com/midnightntwrk/midnight-ledger)[]

New coins created for the caller during the construction of the
transaction. Empty when the call minted nothing to the caller's own key.

#### Inherited from

[`UnsubmittedTxDataBase`](../../../midnight-js/types/interfaces/UnsubmittedTxDataBase.md).[`newCoins`](../../../midnight-js/types/interfaces/UnsubmittedTxDataBase.md#newcoins)

***

### unprovenTx

> `readonly` **unprovenTx**: [`LedgerTransaction`](../../../midnight-js/types/classes/LedgerTransaction.md)\<`"Unproven"`, `"v9"`\>

The unproven transaction produced, as a v9 handle. Read it with your own
ledger copy: `unprovenTx.deserialize({ v9: Transaction })`.
