[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / RetainedLedgerEra

# ~~Type Alias: RetainedLedgerEra~~

> **RetainedLedgerEra** = `Exclude`\<[`LedgerEra`](LedgerEra.md), [`CurrentLedgerEra`](CurrentLedgerEra.md)\>

Every era except [CURRENT\_LEDGER\_ERA](../variables/CURRENT_LEDGER_ERA.md). Today that is ledger 8 (`'v8'`) and ledger 9 (`'v9'`).

## Deprecated

Will be removed in the next major release. Use
`Exclude<LedgerEra, CurrentLedgerEra>` instead.
