[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / reexpressOperationsForLedger9

# Function: reexpressOperationsForLedger9()

> **reexpressOperationsForLedger9**(`entryPoints`): `Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

The ledger 9 twin of `reexpressOperationsForLedger10`: re-expresses entry points as a ledger 9
contract state, so a keep-state call has an operation registry the ledger 9 composer can read.

Named by the era it WRITES; the entry points it takes are era-neutral.

Asynchronous because ledger 9 is a RETAINED era and its WASM loads on first use.

## Parameters

### entryPoints

readonly [`ContractEntryPointPojo`](../interfaces/ContractEntryPointPojo.md)[]

The entry points the contract declares, as the serving era's facade decoded them.

## Returns

`Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

The serialized ledger 9 contract state carrying the registry, and nothing else.

## Throws

ComposeOptionError Naming `'contractStateBytes'` when no entry point carries a key.

## Throws

Ledger9RuntimeMissingError If the `./v9` chunk cannot be imported.

## See

[CrossEraOperationRegistry](../../documents/CrossEraOperationRegistry.md)
