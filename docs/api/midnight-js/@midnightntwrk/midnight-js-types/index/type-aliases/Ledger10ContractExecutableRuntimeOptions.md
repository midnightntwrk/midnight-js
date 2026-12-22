[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / Ledger10ContractExecutableRuntimeOptions

# Type Alias: Ledger10ContractExecutableRuntimeOptions

> **Ledger10ContractExecutableRuntimeOptions** = `object`

Options for use when constructing a ledger 10 Compact.js contract executable runtime.

Separate from [Ledger9ContractExecutableRuntimeOptions](Ledger9ContractExecutableRuntimeOptions.md) because `signingKey` is the
`SigningKey` of the era's own compact-runtime, and the two runtimes' classes refuse each other.

## Properties

### coinPublicKey

> `readonly` **coinPublicKey**: `string`

The current user's ZSwap public key.

***

### signingKey?

> `readonly` `optional` **signingKey?**: `SigningKey10`

The signing key to add as the to-be-deployed contract's maintenance authority.
