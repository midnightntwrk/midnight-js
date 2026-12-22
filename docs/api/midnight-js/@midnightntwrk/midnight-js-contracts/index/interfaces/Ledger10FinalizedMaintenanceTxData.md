[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10FinalizedMaintenanceTxData

# Interface: Ledger10FinalizedMaintenanceTxData

What a contract maintenance update -- a verifier key inserted or removed, or the maintenance
authority replaced -- resolves with once the chain has recorded it.

Nested like every other `contracts` result, so `era` names the pipeline and `public` carries the
record. The ledger 8 counterpart is `Ledger8FinalizedMaintenanceTxData`; the two together
are `FinalizedMaintenanceTxData`.

## Properties

### era

> `readonly` **era**: `"v10"`

The pipeline that produced this result: always ledger 10 here.

***

### public

> `readonly` **public**: [`Ledger10FinalizedTxData`](../../../midnight-js/types/interfaces/Ledger10FinalizedTxData.md)

The finalized record of the maintenance transaction.
