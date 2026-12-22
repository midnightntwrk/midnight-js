[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10DeployTxOptionsWithPrivateState

# Type Alias: Ledger10DeployTxOptionsWithPrivateState\<C\>

> **Ledger10DeployTxOptionsWithPrivateState**\<`C`\> = [`Ledger10DeployTxOptionsBase`](Ledger10DeployTxOptionsBase.md)\<`C`\> & `object`

Configuration for creating deploy transactions for contracts with private state. This
configuration used as a base type for the [Ledger10DeployTxOptionsWithPrivateStateId](Ledger10DeployTxOptionsWithPrivateStateId.md) configuration.
It is also used directly as parameter to [createUnprovenDeployTx](../functions/createUnprovenDeployTx.md) which doesn't need
to save private state (and therefore doesn't need a private state ID) but does need to supply an
initial private state to run the contract constructor against.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Type Declaration

### initialPrivateState

> `readonly` **initialPrivateState**: [`Contract.PrivateState`](https://github.com/midnightntwrk/compact-js)\<`C`\>

The private state to run the contract constructor against.
