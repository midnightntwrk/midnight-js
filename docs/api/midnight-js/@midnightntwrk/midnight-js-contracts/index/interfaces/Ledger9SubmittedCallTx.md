[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9SubmittedCallTx

# Interface: Ledger9SubmittedCallTx\<C, PCK\>

Data returned from an asynchronous call transaction submission.
Contains the transaction ID and call transaction data without waiting for finalization.

## Remarks

**Privacy-sensitive type.** The `callTxData` field carries [Ledger9UnsubmittedCallTxData](Ledger9UnsubmittedCallTxData.md)
and transitively the unproven transaction and the call's private state. Read only `txId` when
logging or sending it; see `docs/guides/privacy-sensitive-results.md`.

## Extends

- [`SubmittedCallTxBase`](../../../midnight-js/types/interfaces/SubmittedCallTxBase.md)\<[`Ledger9UnsubmittedCallTxData`](Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## Properties

### callTxData

> `readonly` **callTxData**: [`Ledger9UnsubmittedCallTxData`](Ledger9UnsubmittedCallTxData.md)

The execution data of the call that was submitted.

#### Remarks

**Privacy-sensitive.** Carries the call's private half.

#### Inherited from

[`SubmittedCallTxBase`](../../../midnight-js/types/interfaces/SubmittedCallTxBase.md).[`callTxData`](../../../midnight-js/types/interfaces/SubmittedCallTxBase.md#calltxdata-1)

***

### circuitId

> `readonly` **circuitId**: `PCK`

See [Ledger9FinalizedCallTxData.circuitId](Ledger9FinalizedCallTxData.md#circuitid).

***

### era

> `readonly` **era**: `"v9"`

The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

***

### txId

> `readonly` **txId**: `string`

The transaction ID returned from submission.

#### Inherited from

[`SubmittedCallTxBase`](../../../midnight-js/types/interfaces/SubmittedCallTxBase.md).[`txId`](../../../midnight-js/types/interfaces/SubmittedCallTxBase.md#txid)
