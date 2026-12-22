[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / ContractStatePojo

# Interface: ContractStatePojo

A contract state as plain data: the primary state in its encoded form, the
balances the contract holds, and the entry points the state declares.

`entryPoints` is an ARRAY, not a map keyed by circuit id: two distinct byte
entry points can decode to the same name, and a caller has to reconcile
them.

## See

[FailClosedDecoding](../../documents/FailClosedDecoding.md)

## Properties

### balance

> `readonly` **balance**: [`ContractBalance`](../type-aliases/ContractBalance.md)

The balances the contract holds. They are not part of `state`, and a
ledger 8 circuit executed without them reads every balance as zero.

***

### entryPoints

> `readonly` **entryPoints**: readonly [`ContractEntryPointPojo`](ContractEntryPointPojo.md)[]

***

### state

> `readonly` **state**: [`EncodedStateValue`](https://github.com/midnightntwrk/midnight-ledger)
