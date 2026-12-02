[**Midnight.js API Reference v5.0.3**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / CURRENT\_LEDGER\_ERA

# Variable: CURRENT\_LEDGER\_ERA

> `const` **CURRENT\_LEDGER\_ERA**: `"v9"`

The era this build links eagerly: `'v9'` today; it moves at the next hard
fork. Use it instead of restating "which era is now" as a literal.

The type is the single literal, not [LedgerEra](../type-aliases/LedgerEra.md), so a union of both
eras' results narrows on `era`.

## See

ADR 0018
