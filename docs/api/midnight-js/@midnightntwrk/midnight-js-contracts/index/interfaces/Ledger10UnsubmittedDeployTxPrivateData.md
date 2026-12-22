[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnsubmittedDeployTxPrivateData

# Interface: Ledger10UnsubmittedDeployTxPrivateData\<C\>

Base type for private data relevant to an unsubmitted deployment transaction.

## Remarks

**Privacy-sensitive type.** The `signingKey` field carries the contract's maintenance authority,
and `initialPrivateState` carries application-defined private state that the zero-knowledge
proofs were designed to keep confidential. Do not log, serialize or transmit it; see
`docs/guides/privacy-sensitive-results.md`.

## Extended by

- [`Ledger10UnsubmittedDeployTxPrivateDataFull`](Ledger10UnsubmittedDeployTxPrivateDataFull.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### initialPrivateState

> `readonly` **initialPrivateState**: [`PrivateState`](https://github.com/midnightntwrk/compact-js)\<`C`\>

The initial private state of the contract deployed to the blockchain. This
value is persisted if the transaction succeeds.

***

### signingKey

> `readonly` **signingKey**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

The signing key that was added as the deployed contract's maintenance authority.
