[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10DeployContractOptionsWithPrivateState

# Type Alias: Ledger10DeployContractOptionsWithPrivateState\<C\>

> **Ledger10DeployContractOptionsWithPrivateState**\<`C`\> = [`Ledger10DeployContractOptionsShared`](Ledger10DeployContractOptionsShared.md)\<`C`\> & `object`

[deployContract](../functions/deployContract.md) options with information needed to store private states;
only used if the contract being deployed has a private state.

Both members together or neither; see [PrivateStatePairing](../../documents/PrivateStatePairing.md).

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Type Declaration

### initialPrivateState

> `readonly` **initialPrivateState**: [`Contract.PrivateState`](https://github.com/midnightntwrk/compact-js)\<`C`\>

The private state to run the circuit against.

### privateStateId

> `readonly` **privateStateId**: [`PrivateStateId`](../../../midnight-js/types/type-aliases/PrivateStateId.md)

An identifier for the private state of the contract being deployed.
