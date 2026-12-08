[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8FinalizedCallTxData

# Interface: Ledger8FinalizedCallTxData\<C, PCK\>

What a ledger 8 call transaction resolves with once finalized.

The SAME two-level structure the current era answers with -- `public` for the
non-sensitive half, `private` for the confidential one -- so a caller reads
`private.result`, `public.txId` and `public.status` identically in both eras.
Both halves are built from the shared bases in `midnight-js-types`, so the
members that differ are only the ones each era adds: see
[Ledger8CallResultPublic](Ledger8CallResultPublic.md) and [Ledger8CallResultPrivate](Ledger8CallResultPrivate.md) for what
they are, what stands in for them, and why.

## Type Parameters

### C

`C` *extends* [`Ledger8Contract`](Ledger8Contract.md)

### PCK

`PCK` *extends* [`Ledger8CircuitId`](../type-aliases/Ledger8CircuitId.md)\<`C`\>

## Properties

### calls

> `readonly` **calls**: readonly [`Ledger8ContractCall`](Ledger8ContractCall.md)\<[`StateValue`](https://github.com/midnightntwrk/midnight-ledger)\>[]

See [Ledger8UnsubmittedCallTxData.calls](Ledger8UnsubmittedCallTxData.md#calls).

***

### circuitId

> `readonly` **circuitId**: `PCK`

***

### era

> `readonly` **era**: `"v8"`

The pipeline that produced this result: always ledger 8 here, even
when the transaction that recorded it is a keep-state transaction tagged
`'v9'`. Those are different facts, and only this one says which module
produced the objects below.

***

### private

> `readonly` **private**: [`Ledger8CallResultPrivate`](Ledger8CallResultPrivate.md)\<`C`, `PCK`\>

***

### public

> `readonly` **public**: [`Ledger8FinalizedCallTxPublicData`](../type-aliases/Ledger8FinalizedCallTxPublicData.md)
