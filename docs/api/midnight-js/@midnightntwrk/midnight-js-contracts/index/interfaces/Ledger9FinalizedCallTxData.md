[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9FinalizedCallTxData

# Interface: Ledger9FinalizedCallTxData\<C, PCK\>

Data for a submitted, finalized call transaction.

## Remarks

**Privacy-sensitive type.** Inherits [Ledger9UnsubmittedCallTxData](Ledger9UnsubmittedCallTxData.md)'s `private` field,
which transitively carries the unproven transaction, new shielded coins, ZK inputs/outputs, the
private transcript outputs, and the next private state. Read only `public` when logging or
sending it; see `docs/guides/privacy-sensitive-results.md`.

## Extends

- [`Ledger9UnsubmittedCallTxData`](Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\>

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
`ContractExecutable.CallResult.calls`.

#### Remarks

**Privacy-sensitive.** Each entry carries ZK input/output and private transcript data
for a call in the tree. Treat as confidential alongside [private](Ledger9CallResult.md#private).

#### Inherited from

[`Ledger9UnsubmittedCallTxData`](Ledger9UnsubmittedCallTxData.md).[`calls`](Ledger9UnsubmittedCallTxData.md#calls)

***

### circuitId

> `readonly` **circuitId**: [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

The circuit whose call this result describes.

In a scope that made several calls this names the LAST one; `TxFailedError.circuitId` lists
all of them. Both eras carry it. Typed as the whole circuit-id union, not `PCK`: see
[OverloadTyping](../../documents/OverloadTyping.md).

***

### era

> `readonly` **era**: `"v9"`

The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

#### Inherited from

[`Ledger9UnsubmittedCallTxData`](Ledger9UnsubmittedCallTxData.md).[`era`](Ledger9UnsubmittedCallTxData.md#era)

***

### private

> `readonly` **private**: [`Ledger9UnsubmittedCallTxPrivateData`](Ledger9UnsubmittedCallTxPrivateData.md)\<`C`, `PCK`\>

Private data relevant to this call transaction.

#### Inherited from

[`Ledger9UnsubmittedCallTxData`](Ledger9UnsubmittedCallTxData.md).[`private`](Ledger9UnsubmittedCallTxData.md#private)

***

### public

> `readonly` **public**: [`Ledger9FinalizedCallTxPublicData`](../type-aliases/Ledger9FinalizedCallTxPublicData.md)

Public data relevant to this call transaction.

#### Overrides

[`Ledger9UnsubmittedCallTxData`](Ledger9UnsubmittedCallTxData.md).[`public`](Ledger9UnsubmittedCallTxData.md#public)
