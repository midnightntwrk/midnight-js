[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10SubmitTxProviders

# Type Alias: Ledger10SubmitTxProviders\<C, PCK\>

> **Ledger10SubmitTxProviders**\<`C`, `PCK`\> = `Omit`\<[`Ledger10ContractProviders`](Ledger10ContractProviders.md)\<`C`, `PCK`\>, `"privateStateProvider"`\>

Providers required to submit a ledger 10 transaction. Submission doesn't manipulate private state,
so the private state provider can be omitted.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>
