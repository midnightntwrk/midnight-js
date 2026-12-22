[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10FinalizedDeployTxData

# Interface: Ledger10FinalizedDeployTxData\<C\>

Data for a finalized deploy transaction submitted in this process.

## Remarks

**Privacy-sensitive type.** Inherits [Ledger10UnsubmittedDeployTxData](Ledger10UnsubmittedDeployTxData.md)'s `private` field,
which transitively carries the unproven transaction, `newCoins`, signing key, initial private
state, and `initialZswapState`. Read only `public` when logging or sending it; see
`docs/guides/privacy-sensitive-results.md`.

## Extends

- [`Ledger10UnsubmittedDeployTxData`](Ledger10UnsubmittedDeployTxData.md)\<`C`\>

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### era

> `readonly` **era**: `"v10"`

The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

#### Inherited from

[`Ledger10UnsubmittedDeployTxData`](Ledger10UnsubmittedDeployTxData.md).[`era`](Ledger10UnsubmittedDeployTxData.md#era)

***

### private

> `readonly` **private**: [`Ledger10UnsubmittedDeployTxPrivateDataFull`](Ledger10UnsubmittedDeployTxPrivateDataFull.md)\<`C`\>

The data of this transaction that is only visible on the user device.

#### Inherited from

[`Ledger10UnsubmittedDeployTxData`](Ledger10UnsubmittedDeployTxData.md).[`private`](Ledger10UnsubmittedDeployTxData.md#private)

***

### public

> `readonly` **public**: [`Ledger10FinalizedDeployTxPublicData`](Ledger10FinalizedDeployTxPublicData.md)

The data of this transaction that is visible on the blockchain.

#### Overrides

[`Ledger10UnsubmittedDeployTxData`](Ledger10UnsubmittedDeployTxData.md).[`public`](Ledger10UnsubmittedDeployTxData.md#public)
