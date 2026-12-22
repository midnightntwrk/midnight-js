[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10DeployTxOptionsBase

# Type Alias: Ledger10DeployTxOptionsBase\<C\>

> **Ledger10DeployTxOptionsBase**\<`C`\> = [`Ledger10ContractConstructorOptionsWithArguments`](Ledger10ContractConstructorOptionsWithArguments.md)\<`C`\> & `object`

Base type for deploy transaction configuration.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Type Declaration

### additionalCoinEncPublicKeyMappings?

> `readonly` `optional` **additionalCoinEncPublicKeyMappings?**: `ReadonlyMap`\<[`CoinPublicKey`](https://github.com/midnightntwrk/midnight-ledger), `EncPublicKey10`\>

An optional mapping of [CoinPublicKey](https://github.com/midnightntwrk/midnight-ledger) to EncPublicKey10 that can be used to resolve encryption
keys for coins created in the contract constructor. This is useful in cases where the constructor creates
outputs to addresses that don't belong to the current user.

### signingKey

> `readonly` **signingKey**: `SigningKey10`

The signing key to add as the to-be-deployed contract's maintenance authority.
