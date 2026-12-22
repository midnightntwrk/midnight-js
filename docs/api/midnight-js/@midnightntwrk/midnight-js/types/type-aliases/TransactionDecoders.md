[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / TransactionDecoders

# Type Alias: TransactionDecoders

> **TransactionDecoders** = `Readonly`\<`Partial`\<`Record`\<[`LedgerEra`](../../index/type-aliases/LedgerEra.md), [`TransactionDecoder`](../interfaces/TransactionDecoder.md)\>\>\>

One `Transaction` class per ledger era. Only the class of the handle's own era is called.
