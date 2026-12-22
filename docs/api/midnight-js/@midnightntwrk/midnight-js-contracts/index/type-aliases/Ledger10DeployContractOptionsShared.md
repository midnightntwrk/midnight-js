[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10DeployContractOptionsShared

# Type Alias: Ledger10DeployContractOptionsShared\<C\>

> **Ledger10DeployContractOptionsShared**\<`C`\> = [`Ledger10ContractConstructorOptionsWithArguments`](Ledger10ContractConstructorOptionsWithArguments.md)\<`C`\> & `object`

What both [deployContract](../functions/deployContract.md) option variants carry, and nothing either variant
decides. Identical to [Ledger10ContractConstructorOptionsWithArguments](Ledger10ContractConstructorOptionsWithArguments.md) except
the `signingKey` is now optional, since [deployContract](../functions/deployContract.md) will generate a
fresh signing key in the event that `signingKey` is undefined.

The two variants are siblings over this type; see [OverloadTyping](../../documents/OverloadTyping.md).

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Type Declaration

### additionalCoinEncPublicKeyMappings?

> `readonly` `optional` **additionalCoinEncPublicKeyMappings?**: `ReadonlyMap`\<[`CoinPublicKey`](https://github.com/midnightntwrk/midnight-ledger), [`EncPublicKey`](https://github.com/midnightntwrk/midnight-ledger)\>

An optional mapping of [CoinPublicKey](https://github.com/midnightntwrk/midnight-ledger) to [EncPublicKey](https://github.com/midnightntwrk/midnight-ledger) that can be used to resolve encryption
keys for coins created in the contract constructor. This is useful in cases where the constructor creates
outputs to addresses that don't belong to the current user.

### signingKey?

> `readonly` `optional` **signingKey?**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

The signing key to add as the to-be-deployed contract's maintenance authority.
If undefined, a new signing key is sampled and used as the CMA then stored
in the private state provider under the newly deployed contract's address.
Otherwise, the passed signing key is added as the CMA. The second case is
useful when you want to use the same CMA for two different contracts.
