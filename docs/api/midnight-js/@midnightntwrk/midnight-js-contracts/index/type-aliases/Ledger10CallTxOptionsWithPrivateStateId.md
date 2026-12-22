[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10CallTxOptionsWithPrivateStateId

# Type Alias: Ledger10CallTxOptionsWithPrivateStateId\<C, PCK\>

> **Ledger10CallTxOptionsWithPrivateStateId**\<`C`, `PCK`\> = [`Ledger10CallTxOptionsBase`](Ledger10CallTxOptionsBase.md)\<`C`, `PCK`\> & `object`

Call transaction options with the private state ID to use to store the new private
state resulting from the circuit call. Since a private state should already be
stored at the given private state ID, we don't need an 'initialPrivateState' like
in [Ledger10DeployTxOptionsWithPrivateState](Ledger10DeployTxOptionsWithPrivateState.md).

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## Type Declaration

### privateStateId

> `readonly` **privateStateId**: [`PrivateStateId`](../../../midnight-js/types/type-aliases/PrivateStateId.md)

The identifier for the private state of the contract.
