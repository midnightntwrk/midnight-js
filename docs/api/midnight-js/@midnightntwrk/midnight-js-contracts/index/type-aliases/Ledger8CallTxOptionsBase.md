[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8CallTxOptionsBase

# Type Alias: Ledger8CallTxOptionsBase\<C, PCK\>

> **Ledger8CallTxOptionsBase**\<`C`, `PCK`\> = [`Ledger8CircuitParameters`](Ledger8CircuitParameters.md)\<`C`, `PCK`\> *extends* \[\] ? [`Ledger8CallTxTarget`](../interfaces/Ledger8CallTxTarget.md)\<`C`, `PCK`\> : [`Ledger8CallTxTarget`](../interfaces/Ledger8CallTxTarget.md)\<`C`, `PCK`\> & `object`

Base configuration for a ledger 8 call transaction.

A circuit with no arguments has no `args` member, as in the current era.

## Type Parameters

### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)

### PCK

`PCK` *extends* [`Ledger8CircuitId`](Ledger8CircuitId.md)\<`C`\>
