[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10FinalizedDeployTxDataBase

# Interface: Ledger10FinalizedDeployTxDataBase\<C\>

Data for a finalized deploy transaction submitted in this process.

## Remarks

**Privacy-sensitive type.** Inherits [Ledger10UnsubmittedDeployTxDataBase](Ledger10UnsubmittedDeployTxDataBase.md)'s `private`
field (signing key, initial private state). Read only `public` when logging or sending it; see
`docs/guides/privacy-sensitive-results.md`.

## Extends

- [`Ledger10UnsubmittedDeployTxDataBase`](Ledger10UnsubmittedDeployTxDataBase.md)\<`C`\>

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

> `readonly` **private**: [`Ledger10UnsubmittedDeployTxPrivateData`](Ledger10UnsubmittedDeployTxPrivateData.md)\<`C`\>

The private data (data that will not be revealed upon tx submission) relevant to the deployment transaction.

#### Inherited from

[`Ledger10UnsubmittedDeployTxDataBase`](Ledger10UnsubmittedDeployTxDataBase.md).[`private`](Ledger10UnsubmittedDeployTxDataBase.md#private)

***

### public

> `readonly` **public**: [`Ledger10FinalizedDeployTxPublicData`](Ledger10FinalizedDeployTxPublicData.md)

The data of this transaction that is visible on the blockchain.

#### Overrides

[`Ledger10UnsubmittedDeployTxDataBase`](Ledger10UnsubmittedDeployTxDataBase.md).[`public`](Ledger10UnsubmittedDeployTxDataBase.md#public)
