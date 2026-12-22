[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / StateDecoders

# Type Alias: StateDecoders

> **StateDecoders** = `Readonly`\<`Partial`\<`Record`\<[`LedgerEra`](../../index/type-aliases/LedgerEra.md), [`StateDecoder`](../interfaces/StateDecoder.md)\>\>\>

One decoder per ledger era. Only the decoder of the value's own era is called.
