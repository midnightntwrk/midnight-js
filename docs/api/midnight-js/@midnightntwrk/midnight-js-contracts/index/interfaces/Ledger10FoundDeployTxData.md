[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10FoundDeployTxData

# Interface: Ledger10FoundDeployTxData\<C\>

Data for a deployment found on chain by `findDeployedContract`.

## Remarks

**Privacy-sensitive type.** The `private` field carries the signing key and the initial private
state. Read only `public` when logging or sending it; see
`docs/guides/privacy-sensitive-results.md`.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### era

> `readonly` **era**: `"v10"`

The pipeline this handle runs on: always ledger 10 here. The era that
recorded the deploy transaction is `public.era`.

***

### private

> `readonly` **private**: [`Ledger10UnsubmittedDeployTxPrivateData`](Ledger10UnsubmittedDeployTxPrivateData.md)\<`C`\>

The private data stored for this contract on this device.

***

### public

> `readonly` **public**: [`FoundDeployTxPublicData`](../type-aliases/FoundDeployTxPublicData.md)

The data of the deploy transaction that is visible on the blockchain.
