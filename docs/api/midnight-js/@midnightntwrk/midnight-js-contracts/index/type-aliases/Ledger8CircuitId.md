[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8CircuitId

# Type Alias: Ledger8CircuitId\<C\>

> **Ledger8CircuitId**\<`C`\> = keyof `C`\[`"provableCircuits"`\] & `string`

The name of a callable circuit on a ledger 8 contract.

Keyed off `provableCircuits`, the map compact-js runs and the deploy pre-check demands a
verifier key for; `impureCircuits` could ask for a key the caller cannot name.

## Type Parameters

### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)
