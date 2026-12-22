[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnsubmittedCallTxData

# Interface: Ledger10UnsubmittedCallTxData\<C, PCK\>

Data for an unsubmitted call transaction.

## Remarks

**Privacy-sensitive type.** Intersects [Ledger10CallResult](Ledger10CallResult.md) (whose `private` field exposes
ZK inputs/outputs, the private transcript outputs, and the next private state) with an
additional [Ledger10UnsubmittedTxData](Ledger10UnsubmittedTxData.md) under `private` (carrying the unproven transaction
and new shielded coins). Read only `public` when logging or sending it; see
`docs/guides/privacy-sensitive-results.md`.

## Extends

- [`Ledger10CallResult`](Ledger10CallResult.md)\<`C`, `PCK`\>

## Extended by

- [`Ledger10FinalizedCallTxData`](Ledger10FinalizedCallTxData.md)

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

[`Ledger10CallResult`](Ledger10CallResult.md).[`calls`](Ledger10CallResult.md#calls)

***

### era

> `readonly` **era**: `"v10"`

The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

#### Inherited from

[`Ledger10CallResult`](Ledger10CallResult.md).[`era`](Ledger10CallResult.md#era)

***

### private

> `readonly` **private**: [`Ledger10UnsubmittedCallTxPrivateData`](Ledger10UnsubmittedCallTxPrivateData.md)\<`C`, `PCK`\>

Private data relevant to this call transaction.

#### Overrides

[`Ledger10CallResult`](Ledger10CallResult.md).[`private`](Ledger10CallResult.md#private)

***

### public

> `readonly` **public**: [`Ledger10CallResultPublic`](Ledger10CallResultPublic.md)

The public/non-sensitive data produced by the circuit execution.

#### Remarks

Describes the **root** contract call (the circuit that was invoked). It is the
application-facing view; equivalent to the last entry of [calls](Ledger10CallResult.md#calls).

#### Inherited from

[`Ledger10CallResult`](Ledger10CallResult.md).[`public`](Ledger10CallResult.md#public)
