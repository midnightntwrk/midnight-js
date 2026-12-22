[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnsubmittedDeployTxDataBase

# Interface: Ledger10UnsubmittedDeployTxDataBase\<C\>

Base type for data relevant to an unsubmitted deployment transaction.

## Remarks

**Privacy-sensitive type.** Transitively contains [Ledger10UnsubmittedDeployTxPrivateData](Ledger10UnsubmittedDeployTxPrivateData.md)
via the `private` field (signing key and initial private state). Read only `public` when logging
or sending it; see `docs/guides/privacy-sensitive-results.md`.

## Extended by

- [`Ledger10FinalizedDeployTxDataBase`](Ledger10FinalizedDeployTxDataBase.md)
- [`Ledger10UnsubmittedDeployTxData`](Ledger10UnsubmittedDeployTxData.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### era

> `readonly` **era**: `"v10"`

The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

***

### private

> `readonly` **private**: [`Ledger10UnsubmittedDeployTxPrivateData`](Ledger10UnsubmittedDeployTxPrivateData.md)\<`C`\>

The private data (data that will not be revealed upon tx submission) relevant to the deployment transaction.

***

### public

> `readonly` **public**: [`Ledger10UnsubmittedDeployTxPublicData`](Ledger10UnsubmittedDeployTxPublicData.md)

The public data (data that will be revealed upon tx submission) relevant to the deployment transaction.
