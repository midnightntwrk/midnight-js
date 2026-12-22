[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / createCircuitCallTxInterface

# Function: createCircuitCallTxInterface()

## Call Signature

> **createCircuitCallTxInterface**\<`C`\>(`providers`, `compiledContract`, `contractAddress`, `privateStateId`): [`Ledger8CircuitCallTxInterface`](../type-aliases/Ledger8CircuitCallTxInterface.md)\<`C`\>

Creates a [Ledger9CircuitCallTxInterface](../type-aliases/Ledger9CircuitCallTxInterface.md), or the ledger 8 `Ledger8CircuitCallTxInterface`
for a contract the ledger 8 Compact toolchain produced.

### Type Parameters

#### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)\<`unknown`\>

### Parameters

#### providers

[`Ledger8ContractProviders`](../type-aliases/Ledger8ContractProviders.md)\<`C`, [`Ledger8CircuitId`](../type-aliases/Ledger8CircuitId.md)\<`C`\>\>

The providers to use to build transactions.

#### compiledContract

`C`

The contract to use to execute circuits.

#### contractAddress

`string`

The ledger address of the contract.

#### privateStateId

`string` \| `undefined`

The identifier of the state of the witnesses of the contract,
or `undefined` for a contract that carries none.

### Returns

[`Ledger8CircuitCallTxInterface`](../type-aliases/Ledger8CircuitCallTxInterface.md)\<`C`\>

### Throws

InvalidArgumentError If `contractAddress` is malformed.

### Throws

EraMismatchError If `compiledContract` has the shape of neither a ledger 8
contract nor a ledger 9 `CompiledContract`.

## Call Signature

> **createCircuitCallTxInterface**\<`C`, `PS`\>(`providers`, `compiledContract`, `contractAddress`, `privateStateId`): [`Ledger9CircuitCallTxInterface`](../type-aliases/Ledger9CircuitCallTxInterface.md)\<`C`\>

Creates a [Ledger9CircuitCallTxInterface](../type-aliases/Ledger9CircuitCallTxInterface.md), or the ledger 8 `Ledger8CircuitCallTxInterface`
for a contract the ledger 8 Compact toolchain produced.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

#### PS

`PS` = [`PrivateState`](https://github.com/midnightntwrk/compact-js)\<`C`\>

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`\>

The providers to use to build transactions.

#### compiledContract

[`CompiledContract`](https://github.com/midnightntwrk/compact-js)\<`C`, `PS`\>

The contract to use to execute circuits.

#### contractAddress

`string`

The ledger address of the contract.

#### privateStateId

`string` \| `undefined`

The identifier of the state of the witnesses of the contract,
or `undefined` for a contract that carries none.

### Returns

[`Ledger9CircuitCallTxInterface`](../type-aliases/Ledger9CircuitCallTxInterface.md)\<`C`\>

### Throws

InvalidArgumentError If `contractAddress` is malformed.

### Throws

EraMismatchError If `compiledContract` has the shape of neither a ledger 8
contract nor a ledger 9 `CompiledContract`.

## Call Signature

> **createCircuitCallTxInterface**\<`C`, `PS`\>(`providers`, `compiledContract`, `contractAddress`, `privateStateId`): `ContainerCircuitCallTxInterface`\<`C`\>

Creates a [Ledger9CircuitCallTxInterface](../type-aliases/Ledger9CircuitCallTxInterface.md), or the ledger 8 `Ledger8CircuitCallTxInterface`
for a contract the ledger 8 Compact toolchain produced.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

#### PS

`PS` = [`PrivateState`](https://github.com/midnightntwrk/compact-js)\<`C`\>

### Parameters

#### providers

`ContainerContractProviders`\<`C`\>

The providers to use to build transactions.

#### compiledContract

[`CompiledContract`](https://github.com/midnightntwrk/compact-js)\<`C`, `PS`\>

The contract to use to execute circuits.

#### contractAddress

`string`

The ledger address of the contract.

#### privateStateId

`string` \| `undefined`

The identifier of the state of the witnesses of the contract,
or `undefined` for a contract that carries none.

### Returns

`ContainerCircuitCallTxInterface`\<`C`\>

### Throws

InvalidArgumentError If `contractAddress` is malformed.

### Throws

EraMismatchError If `compiledContract` has the shape of neither a ledger 8
contract nor a ledger 9 `CompiledContract`.
