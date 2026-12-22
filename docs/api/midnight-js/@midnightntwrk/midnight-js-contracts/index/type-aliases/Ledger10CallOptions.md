[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10CallOptions

# Type Alias: Ledger10CallOptions\<C, PCK\>

> **Ledger10CallOptions**\<`C`, `PCK`\> = [`Ledger10CallOptionsWithProviderDataDependencies`](Ledger10CallOptionsWithProviderDataDependencies.md)\<`C`, `PCK`\> \| [`Ledger10CallOptionsWithPrivateState`](Ledger10CallOptionsWithPrivateState.md)\<`C`, `PCK`\>

Call options for a given contract and circuit.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>
