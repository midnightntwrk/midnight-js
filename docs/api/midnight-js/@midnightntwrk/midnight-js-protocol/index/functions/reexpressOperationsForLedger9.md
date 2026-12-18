[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / reexpressOperationsForLedger9

# Function: reexpressOperationsForLedger9()

> **reexpressOperationsForLedger9**(`entryPoints`): `Uint8Array`

The ledger 9 twin of `reexpressOperationsForLedger10`: re-expresses entry points as a ledger 9
contract state, so a keep-state call has an operation registry the ledger 9 composer can read.

Named by the era it WRITES; the entry points it takes are era-neutral.

## Parameters

### entryPoints

readonly [`ContractEntryPointPojo`](../interfaces/ContractEntryPointPojo.md)[]

The entry points the contract declares, as the serving era's facade decoded them.

## Returns

`Uint8Array`

The serialized ledger 9 contract state carrying the registry, and nothing else.

## Throws

ComposeOptionError Naming `'contractStateBytes'` when no entry point carries a key.

## See

[CrossEraOperationRegistry](../../documents/CrossEraOperationRegistry.md)
