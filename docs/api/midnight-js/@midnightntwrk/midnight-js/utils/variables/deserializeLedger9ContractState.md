[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [utils](../README.md) / deserializeLedger9ContractState

# Variable: deserializeLedger9ContractState

> `const` **deserializeLedger9ContractState**: (`bytes`, `ctx`) => [`ContractState$3`](https://github.com/midnightntwrk/midnight-ledger)

Deserialize a ledger LedgerContractState from raw bytes.

## Parameters

### bytes

`Uint8Array`

### ctx

[`CallSiteContext`](../interfaces/CallSiteContext.md)

## Returns

[`ContractState$3`](https://github.com/midnightntwrk/midnight-ledger)

## Throws

On any underlying ledger deserialization
  failure. The error carries classification, direction inference, and
  actionable mitigation hints.

## Example

```ts
const state = deserializeLedger9ContractState(buf, {
  caller: '@midnightntwrk/midnight-js-indexer-public-data-provider:queryContractState'
});
```

The `caller` should be fully qualified (`@scope/package:function`) — this
convention is enforced across the codebase and surfaces in the rendered
error message.
