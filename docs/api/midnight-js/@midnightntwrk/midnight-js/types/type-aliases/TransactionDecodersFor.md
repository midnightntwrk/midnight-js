[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / TransactionDecodersFor

# Type Alias: TransactionDecodersFor\<D, E\>

> **TransactionDecodersFor**\<`D`, `E`\> = \[`Extract`\<keyof `D`, `E`\>\] *extends* \[`never`\] ? `never` : `D`

Decoders `D` that can read a handle of era `E`, or `never` when `D` has no class for any era `E`
can be, so such a call does not compile.

## Type Parameters

### D

`D` *extends* [`TransactionDecoders`](TransactionDecoders.md)

### E

`E` *extends* [`LedgerEra`](../../index/type-aliases/LedgerEra.md)
