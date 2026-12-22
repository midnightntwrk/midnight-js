[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / ConstructorResultPojo

# Interface: ConstructorResultPojo

The freshly built state a ledger 8 constructor produced.

## Properties

### contractState

> `readonly` **contractState**: [`ContractState`](https://github.com/midnightntwrk/midnight-ledger)

***

### privateState

> `readonly` **privateState**: `unknown`

***

### signingKey

> `readonly` **signingKey**: `string`

The key the maintenance authority was built from: the caller's own, or the
one compact-js sampled. Persist it: a sampled key exists nowhere else.

***

### zswapLocalState

> `readonly` **zswapLocalState**: `ZswapLocalState`
