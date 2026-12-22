[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / rebuildLedger9ExecutableState

# Function: rebuildLedger9ExecutableState()

> **rebuildLedger9ExecutableState**(`contractState`): `Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

Rebuilds the contract state a ledger 9 circuit executes against, from state a LATER ledger wrote.

Carries the data, the balances and the operation registry, but NOT the maintenance authority, and
is asynchronous because ledger 9's WASM loads on first use — see
[CrossEraOperationRegistry](../../documents/CrossEraOperationRegistry.md).

## Parameters

### contractState

[`ContractStatePojo`](../interfaces/ContractStatePojo.md)

The state as the serving era's facade decoded it.

## Returns

`Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

The serialized ledger 9 contract state, for the caller to decode with its own runtime
(ADR 0020).

## Throws

StateConversionFailedError at stage `'state conversion'` if the state carries no usable
balance, or if the ledger 9 runtime refuses the decoded state value or a verifier key blob.

## Throws

Ledger9RuntimeMissingError If the `./v9` chunk cannot be imported.
