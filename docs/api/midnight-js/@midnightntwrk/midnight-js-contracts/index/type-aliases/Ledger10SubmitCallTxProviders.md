[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10SubmitCallTxProviders

# Type Alias: Ledger10SubmitCallTxProviders\<C, PCK\>

> **Ledger10SubmitCallTxProviders**\<`C`, `PCK`\> = [`Ledger10ContractProviders`](Ledger10ContractProviders.md)\<`C`\> \| [`Ledger10SubmitTxProviders`](Ledger10SubmitTxProviders.md)\<`C`, `PCK`\>

The ledger 10 twin of [Ledger9SubmitCallTxProviders](Ledger9SubmitCallTxProviders.md).

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>
