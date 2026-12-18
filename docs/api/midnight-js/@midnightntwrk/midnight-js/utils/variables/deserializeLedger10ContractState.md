[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [utils](../README.md) / deserializeLedger10ContractState

# Variable: deserializeLedger10ContractState

> `const` **deserializeLedger10ContractState**: (`bytes`, `ctx`) => `ContractState$1`

Deserialize a ledger 10 Ledger10ContractState from raw bytes.

## Parameters

### bytes

`Uint8Array`

### ctx

[`CallSiteContext`](../interfaces/CallSiteContext.md)

## Returns

`ContractState$1`

## Throws

On any underlying ledger deserialization
  failure. The error carries classification, direction inference, and
  actionable mitigation hints.
