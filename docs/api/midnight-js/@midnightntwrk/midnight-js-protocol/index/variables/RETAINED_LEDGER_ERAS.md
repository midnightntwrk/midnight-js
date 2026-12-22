[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / RETAINED\_LEDGER\_ERAS

# ~~Variable: RETAINED\_LEDGER\_ERAS~~

> `const` **RETAINED\_LEDGER\_ERAS**: readonly \[`"v8"`, `"v9"`\]

Every era except [CURRENT\_LEDGER\_ERA](CURRENT_LEDGER_ERA.md). Today that is ledger 8 (`'v8'`) and ledger 9 (`'v9'`).

## Deprecated

Will be removed in the next major release. Use
`LEDGER_ERAS.filter((era): era is Exclude<LedgerEra, CurrentLedgerEra> => era !== CURRENT_LEDGER_ERA)`
instead.
