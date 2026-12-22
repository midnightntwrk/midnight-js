[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9UnsubmittedDeployTxData

# Interface: Ledger9UnsubmittedDeployTxData\<C\>

Data for an unsubmitted deployment transaction.

## Remarks

**Privacy-sensitive type.** Extends [Ledger9UnsubmittedDeployTxDataBase](Ledger9UnsubmittedDeployTxDataBase.md) and further
embeds [Ledger9UnsubmittedTxData](Ledger9UnsubmittedTxData.md) (carrying the unproven transaction) plus the contract
constructor's `initialZswapState` under the `private` field. Read only `public` when logging or
sending it; see `docs/guides/privacy-sensitive-results.md`.

## Extends

- [`Ledger9UnsubmittedDeployTxDataBase`](Ledger9UnsubmittedDeployTxDataBase.md)\<`C`\>

## Extended by

- [`Ledger9FinalizedDeployTxData`](Ledger9FinalizedDeployTxData.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### era

> `readonly` **era**: `"v9"`

The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

#### Inherited from

[`Ledger9UnsubmittedDeployTxDataBase`](Ledger9UnsubmittedDeployTxDataBase.md).[`era`](Ledger9UnsubmittedDeployTxDataBase.md#era)

***

### private

> `readonly` **private**: [`Ledger9UnsubmittedDeployTxPrivateDataFull`](Ledger9UnsubmittedDeployTxPrivateDataFull.md)\<`C`\>

The data of this transaction that is only visible on the user device.

#### Overrides

[`Ledger9UnsubmittedDeployTxDataBase`](Ledger9UnsubmittedDeployTxDataBase.md).[`private`](Ledger9UnsubmittedDeployTxDataBase.md#private)

***

### public

> `readonly` **public**: [`Ledger9UnsubmittedDeployTxPublicData`](Ledger9UnsubmittedDeployTxPublicData.md)

The public data (data that will be revealed upon tx submission) relevant to the deployment transaction.

#### Inherited from

[`Ledger9UnsubmittedDeployTxDataBase`](Ledger9UnsubmittedDeployTxDataBase.md).[`public`](Ledger9UnsubmittedDeployTxDataBase.md#public)
