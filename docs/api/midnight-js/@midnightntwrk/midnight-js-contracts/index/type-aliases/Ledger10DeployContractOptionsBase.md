[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10DeployContractOptionsBase

# Type Alias: Ledger10DeployContractOptionsBase\<C\>

> **Ledger10DeployContractOptionsBase**\<`C`\> = [`Ledger10DeployContractOptionsShared`](Ledger10DeployContractOptionsShared.md)\<`C`\> & `object`

The [deployContract](../functions/deployContract.md) options variant for a contract whose private state is stored
NOWHERE: the constructor runs against `undefined` and nothing is written.

The other variant is [Ledger10DeployContractOptionsWithPrivateState](Ledger10DeployContractOptionsWithPrivateState.md).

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
