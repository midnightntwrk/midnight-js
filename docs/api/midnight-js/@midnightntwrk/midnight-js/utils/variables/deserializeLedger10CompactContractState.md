[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [utils](../README.md) / deserializeLedger10CompactContractState

# Variable: deserializeLedger10CompactContractState

> `const` **deserializeLedger10CompactContractState**: (`bytes`, `ctx`) => `ContractState`

Deserialize a compact-runtime ledger 10 contract state from raw bytes.

## Parameters

### bytes

`Uint8Array`

### ctx

[`CallSiteContext`](../interfaces/CallSiteContext.md)

## Returns

`ContractState`

## Throws

On any underlying compact-runtime
  deserialization failure.
