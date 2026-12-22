[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / Ledger8DeployContractOptionsBase

# Interface: Ledger8DeployContractOptionsBase\<C\>

The deploy options variant for a ledger 8 contract whose private state is stored
NOWHERE: the constructor runs against `undefined` and nothing is written.

The other variant is [Ledger8DeployContractOptionsWithPrivateState](Ledger8DeployContractOptionsWithPrivateState.md).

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

### initialPrivateState?

> `readonly` `optional` **initialPrivateState?**: `undefined`

Always `undefined` on this variant (see [OverloadTyping](../../documents/OverloadTyping.md)).

***

### privateStateId?

> `readonly` `optional` **privateStateId?**: `undefined`

Always `undefined` on this variant (see [OverloadTyping](../../documents/OverloadTyping.md)).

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

[`Ledger8DeployContractOptionsWithPrivateState`](Ledger8DeployContractOptionsWithPrivateState.md).[`signingKey`](Ledger8DeployContractOptionsWithPrivateState.md#signingkey)
