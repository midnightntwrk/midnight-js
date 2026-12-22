[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10FinalizedCallTxData

# Interface: Ledger10FinalizedCallTxData\<C, PCK\>

Data for a submitted, finalized call transaction.

## Remarks

**Privacy-sensitive type.** Inherits [Ledger10UnsubmittedCallTxData](Ledger10UnsubmittedCallTxData.md)'s `private` field,
which transitively carries the unproven transaction, new shielded coins, ZK inputs/outputs, the
private transcript outputs, and the next private state. Read only `public` when logging or
sending it; see `docs/guides/privacy-sensitive-results.md`.

## Extends

- [`Ledger10UnsubmittedCallTxData`](Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## Properties

### calls

> `readonly` **calls**: readonly [`ContractCall`](https://github.com/midnightntwrk/compact-js)[]

Proof data for every contract call made while executing the circuit, in execution-trace order:
cross-contract callees first, the root call last. For a circuit that performs no cross-contract
calls this contains a single entry (the root). Consistent with `compact-js`'s
`ContractExecutable10.CallResult.calls`.

#### Remarks

**Privacy-sensitive.** Each entry carries ZK input/output and private transcript data
for a call in the tree. Treat as confidential alongside [private](Ledger10CallResult.md#private).

#### Inherited from

[`Ledger10UnsubmittedCallTxData`](Ledger10UnsubmittedCallTxData.md).[`calls`](Ledger10UnsubmittedCallTxData.md#calls)

***

### circuitId

> `readonly` **circuitId**: [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

The circuit whose call this result describes.

In a scope that made several calls this names the LAST one; `TxFailedError.circuitId` lists
all of them. Both eras carry it. Typed as the whole circuit-id union, not `PCK`: see
[OverloadTyping](../../documents/OverloadTyping.md).

***

### era

> `readonly` **era**: `"v10"`

The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

#### Inherited from

[`Ledger10UnsubmittedCallTxData`](Ledger10UnsubmittedCallTxData.md).[`era`](Ledger10UnsubmittedCallTxData.md#era)

***

### private

> `readonly` **private**: [`Ledger10UnsubmittedCallTxPrivateData`](Ledger10UnsubmittedCallTxPrivateData.md)\<`C`, `PCK`\>

Private data relevant to this call transaction.

#### Inherited from

[`Ledger10UnsubmittedCallTxData`](Ledger10UnsubmittedCallTxData.md).[`private`](Ledger10UnsubmittedCallTxData.md#private)

***

### public

> `readonly` **public**: [`Ledger10FinalizedCallTxPublicData`](Ledger10FinalizedCallTxPublicData.md)

Public data relevant to this call transaction.

#### Overrides

[`Ledger10UnsubmittedCallTxData`](Ledger10UnsubmittedCallTxData.md).[`public`](Ledger10UnsubmittedCallTxData.md#public)
