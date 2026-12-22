[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / TransactionMethod

# Type Alias: TransactionMethod

> **TransactionMethod** = `"proveTx"` \| `"balanceTx"` \| `"submitTx"`

The provider methods that carry a transaction handle; a closed union, so a caught error can be
switched on exhaustively.
