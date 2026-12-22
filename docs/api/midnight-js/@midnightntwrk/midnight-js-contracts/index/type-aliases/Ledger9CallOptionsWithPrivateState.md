[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9CallOptionsWithPrivateState

# Type Alias: Ledger9CallOptionsWithPrivateState\<C, PCK\>

> **Ledger9CallOptionsWithPrivateState**\<`C`, `PCK`\> = [`Ledger9CallOptionsWithProviderDataDependencies`](Ledger9CallOptionsWithProviderDataDependencies.md)\<`C`, `PCK`\> & `object`

Call options for contracts with private state.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## Type Declaration

### initialPrivateState

> `readonly` **initialPrivateState**: [`Contract.PrivateState`](https://github.com/midnightntwrk/compact-js)\<`C`\>

The private state to run the circuit against.
