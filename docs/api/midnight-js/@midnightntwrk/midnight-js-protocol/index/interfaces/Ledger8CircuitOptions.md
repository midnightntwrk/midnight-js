[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / Ledger8CircuitOptions

# Interface: Ledger8CircuitOptions\<C, PS\>

Everything runLedger8Circuit needs to run one circuit.

## Type Parameters

### C

`C` *extends* [`Ledger8EngineContract`](Ledger8EngineContract.md)

### PS

`PS`

## Properties

### address

> `readonly` **address**: `string`

***

### args

> `readonly` **args**: readonly `unknown`[]

***

### circuitId

> `readonly` **circuitId**: `string`

***

### coinPk

> `readonly` **coinPk**: `string`

***

### contract

> `readonly` **contract**: `C`

***

### contractState

> `readonly` **contractState**: [`ContractStatePojo`](ContractStatePojo.md)

The decoded contract state the call runs against, with the contract's
balances on the same value so both come from one read. Either era's reader
produces it, so a contract already migrated after the fork runs the same way.
A contract that holds nothing declares an empty map.

#### See

[Ledger8Execution](../../documents/Ledger8Execution.md)

***

### nowSeconds?

> `readonly` `optional` **nowSeconds?**: `number`

The execution clock, in SECONDS since the epoch; omitted means the wall
clock. Pin it for a reproducible transcript.

***

### privateState

> `readonly` **privateState**: `PS`
