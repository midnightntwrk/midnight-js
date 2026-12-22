[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8DeployContractOptionsWithPrivateState

# Interface: Ledger8DeployContractOptionsWithPrivateState\<C\>

Deploy configuration for a ledger 8 contract that carries private state,
naming where the state the constructor produces is stored.

Both members together or neither; see [PrivateStatePairing](../../documents/PrivateStatePairing.md).

## Extends

- `Ledger8DeployContractOptionsShared`\<`C`\>

## Type Parameters

### C

`C` *extends* [`Ledger8Contract`](Ledger8Contract.md)

## Properties

### compiledContract

> `readonly` **compiledContract**: `C`

#### Inherited from

`Ledger8DeployContractOptionsShared.compiledContract`

***

### initialPrivateState

> `readonly` **initialPrivateState**: [`Ledger8PrivateState`](../type-aliases/Ledger8PrivateState.md)\<`C`\>

The private state the constructor runs against.

#### Remarks

**Privacy-sensitive.**

***

### privateStateId

> `readonly` **privateStateId**: `string`

An identifier for the private state of the contract being deployed.

***

### signingKey?

> `readonly` `optional` **signingKey?**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

The signing key to register as the deployed contract's maintenance
authority. If undefined, a fresh one is sampled.

The same `{ tag, value }` shape the current era takes. Ledger 8
signs with `schnorr` only, so any other key -- or a value that is not
exactly 64 hexadecimal characters -- is refused with
`Ledger8SigningKeyError` (reason `'unusable'`) before anything is composed.

#### Inherited from

`Ledger8DeployContractOptionsShared.signingKey`
