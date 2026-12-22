[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / Ledger8EngineContract

# Interface: Ledger8EngineContract

A ledger 8 contract as the caller holds it: the constructed artifact the
ledger 8 toolchain generates, not compact-js's `CompiledContract`.

## See

[Ledger8Execution](../../documents/Ledger8Execution.md)

## Properties

### provableCircuits

> `readonly` **provableCircuits**: `Readonly`\<`Record`\<`string`, `unknown`\>\>

The map compact-js indexes to find the circuit to run.

## Methods

### initialState()

> **initialState**(...`args`): `unknown`

The constructor a deployment runs.

#### Parameters

##### args

...`never`[]

#### Returns

`unknown`
