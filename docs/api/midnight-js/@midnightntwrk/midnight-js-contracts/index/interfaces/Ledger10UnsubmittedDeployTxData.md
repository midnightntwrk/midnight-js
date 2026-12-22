[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnsubmittedDeployTxData

# Interface: Ledger10UnsubmittedDeployTxData\<C\>

Data for an unsubmitted deployment transaction.

## Remarks

**Privacy-sensitive type.** Extends [Ledger10UnsubmittedDeployTxDataBase](Ledger10UnsubmittedDeployTxDataBase.md) and further
embeds [Ledger10UnsubmittedTxData](Ledger10UnsubmittedTxData.md) (carrying the unproven transaction) plus the contract
constructor's `initialZswapState` under the `private` field. Read only `public` when logging or
sending it; see `docs/guides/privacy-sensitive-results.md`.

## Extends

- [`Ledger10UnsubmittedDeployTxDataBase`](Ledger10UnsubmittedDeployTxDataBase.md)\<`C`\>

## Extended by

- [`Ledger10FinalizedDeployTxData`](Ledger10FinalizedDeployTxData.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### era

> `readonly` **era**: `"v10"`

The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

#### Inherited from

[`Ledger10UnsubmittedDeployTxDataBase`](Ledger10UnsubmittedDeployTxDataBase.md).[`era`](Ledger10UnsubmittedDeployTxDataBase.md#era)

***

### private

> `readonly` **private**: [`Ledger10UnsubmittedDeployTxPrivateDataFull`](Ledger10UnsubmittedDeployTxPrivateDataFull.md)\<`C`\>

The data of this transaction that is only visible on the user device.

#### Overrides

[`Ledger10UnsubmittedDeployTxDataBase`](Ledger10UnsubmittedDeployTxDataBase.md).[`private`](Ledger10UnsubmittedDeployTxDataBase.md#private)

***

### public

> `readonly` **public**: [`Ledger10UnsubmittedDeployTxPublicData`](Ledger10UnsubmittedDeployTxPublicData.md)

The public data (data that will be revealed upon tx submission) relevant to the deployment transaction.

#### Inherited from

[`Ledger10UnsubmittedDeployTxDataBase`](Ledger10UnsubmittedDeployTxDataBase.md).[`public`](Ledger10UnsubmittedDeployTxDataBase.md#public)
