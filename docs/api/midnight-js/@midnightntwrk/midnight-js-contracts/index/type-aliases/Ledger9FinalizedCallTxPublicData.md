[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9FinalizedCallTxPublicData

# Type Alias: Ledger9FinalizedCallTxPublicData

> **Ledger9FinalizedCallTxPublicData** = [`Ledger9CallResultPublic`](../interfaces/Ledger9CallResultPublic.md) & [`Ledger9FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger9FinalizedTxData.md) \| [`Ledger9CallResultPublic`](../interfaces/Ledger9CallResultPublic.md) & [`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md)

The public half of a finalized ledger 9 call.

## Remarks

A UNION, one member per era the record can be in, so `era` and `tx` stay correlated:
narrowing on `era` gives the matching handle, where a widened `tx` field would let a `'v9'`
record carry a v10 transaction. It is a union at all because a ledger 9 contract stays callable
across the ledger 10 fork (#1872) and the transaction carrying its call is then a v10 one. The
result around this still reports `era: 'v9'` for the PIPELINE (ADR 0011).
