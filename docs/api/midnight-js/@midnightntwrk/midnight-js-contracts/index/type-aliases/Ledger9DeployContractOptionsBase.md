[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9DeployContractOptionsBase

# Type Alias: Ledger9DeployContractOptionsBase\<C\>

> **Ledger9DeployContractOptionsBase**\<`C`\> = [`Ledger9DeployContractOptionsShared`](Ledger9DeployContractOptionsShared.md)\<`C`\> & `object`

The [deployContract](../functions/deployContract.md) options variant for a contract whose private state is stored
NOWHERE: the constructor runs against `undefined` and nothing is written.

The other variant is [Ledger9DeployContractOptionsWithPrivateState](Ledger9DeployContractOptionsWithPrivateState.md).

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Type Declaration

### initialPrivateState?

> `readonly` `optional` **initialPrivateState?**: `never`

Always `undefined` on this variant (see [OverloadTyping](../../documents/OverloadTyping.md)).

### privateStateId?

> `readonly` `optional` **privateStateId?**: `never`

Always `undefined` on this variant (see [OverloadTyping](../../documents/OverloadTyping.md)).
