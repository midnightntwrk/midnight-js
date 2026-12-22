[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9UnsubmittedDeployTxDataBase

# Interface: Ledger9UnsubmittedDeployTxDataBase\<C\>

Base type for data relevant to an unsubmitted deployment transaction.

## Remarks

**Privacy-sensitive type.** Transitively contains [Ledger9UnsubmittedDeployTxPrivateData](Ledger9UnsubmittedDeployTxPrivateData.md)
via the `private` field (signing key and initial private state). Read only `public` when logging
or sending it; see `docs/guides/privacy-sensitive-results.md`.

## Extended by

- [`Ledger9FinalizedDeployTxDataBase`](Ledger9FinalizedDeployTxDataBase.md)
- [`Ledger9UnsubmittedDeployTxData`](Ledger9UnsubmittedDeployTxData.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### era

> `readonly` **era**: `"v9"`

The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

***

### private

> `readonly` **private**: [`Ledger9UnsubmittedDeployTxPrivateData`](Ledger9UnsubmittedDeployTxPrivateData.md)\<`C`\>

The private data (data that will not be revealed upon tx submission) relevant to the deployment transaction.

***

### public

> `readonly` **public**: [`Ledger9UnsubmittedDeployTxPublicData`](Ledger9UnsubmittedDeployTxPublicData.md)

The public data (data that will be revealed upon tx submission) relevant to the deployment transaction.
