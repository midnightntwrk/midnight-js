[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / reexpressOperationsForLedger10

# Function: reexpressOperationsForLedger10()

> **reexpressOperationsForLedger10**(`entryPoints`): `Uint8Array`

Re-expresses entry points as a ledger 10 contract state, so a keep-state call has an operation
registry the ledger 10 composer can read.

Named by the era it WRITES. The entry points are era-neutral `ContractEntryPointPojo`s, so any
older artifact's registry can cross onto a ledger 10 head through this — ledger 8's and ledger
9's alike.

## Parameters

### entryPoints

readonly [`ContractEntryPointPojo`](../interfaces/ContractEntryPointPojo.md)[]

The entry points the contract declares, as the serving era's facade decoded them.

## Returns

`Uint8Array`

The serialized ledger 10 contract state carrying the registry, and nothing else.

## Throws

ComposeOptionError Naming `'contractStateBytes'` when no entry point carries a key.

## See

[CrossEraOperationRegistry](../../documents/CrossEraOperationRegistry.md)
