[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / FinalizedTxRead

# Type Alias: FinalizedTxRead

> **FinalizedTxRead** = [`Ledger8FinalizedTxData`](../interfaces/Ledger8FinalizedTxData.md) \| [`Ledger9FinalizedTxData`](../interfaces/Ledger9FinalizedTxData.md) \| [`Ledger10FinalizedTxData`](../interfaces/Ledger10FinalizedTxData.md)

A finalized transaction record, discriminated by which ledger runtime
produced it. Every variant carries identical metadata and a [FinalizedTx](FinalizedTx.md)
handle of its own era, so narrowing on `era` narrows `tx.era` with it.
Read the transaction with your own ledger copy: `record.tx.deserialize({ v10: Transaction })`.

The discriminant is only as trustworthy as the provider that produced it: this framework's
providers derive it from the record's `protocolVersion`, a third-party one need not (see
[VersionTaggedPayloads](../../documents/VersionTaggedPayloads.md)).
