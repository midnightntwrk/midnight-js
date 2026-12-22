[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / createContractMaintenanceTxInterface

# Function: createContractMaintenanceTxInterface()

## Call Signature

> **createContractMaintenanceTxInterface**\<`C`\>(`providers`, `compiledContract`, `contractAddress`): [`Ledger8ContractMaintenanceTxInterface`](../interfaces/Ledger8ContractMaintenanceTxInterface.md)

Creates a maintenance interface for a ledger 8 contract or a ledger 9 or 10 compiled container.

### Type Parameters

#### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)\<`unknown`\>

### Parameters

#### providers

[`Ledger8ContractProviders`](../type-aliases/Ledger8ContractProviders.md)\<`C`, [`Ledger8CircuitId`](../type-aliases/Ledger8CircuitId.md)\<`C`\>\>

The providers to use to build transactions.

#### compiledContract

`C`

The contract the interface is for.

#### contractAddress

`string`

The ledger address of the contract.

### Returns

[`Ledger8ContractMaintenanceTxInterface`](../interfaces/Ledger8ContractMaintenanceTxInterface.md)

### Throws

InvalidArgumentError If `contractAddress` is malformed.

### Throws

EraMismatchError If `compiledContract` has neither toolchain's shape.

## Call Signature

> **createContractMaintenanceTxInterface**\<`C`\>(`providers`, `compiledContract`, `contractAddress`): [`Ledger9ContractMaintenanceTxInterface`](../interfaces/Ledger9ContractMaintenanceTxInterface.md) \| [`Ledger10ContractMaintenanceTxInterface`](../interfaces/Ledger10ContractMaintenanceTxInterface.md)

Creates a maintenance interface for a ledger 8 contract or a ledger 9 or 10 compiled container.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

`ContainerContractProviders`

The providers to use to build transactions.

#### compiledContract

[`CompiledContract`](https://github.com/midnightntwrk/compact-js)\<`C`, `any`\>

The contract the interface is for.

#### contractAddress

`string`

The ledger address of the contract.

### Returns

[`Ledger9ContractMaintenanceTxInterface`](../interfaces/Ledger9ContractMaintenanceTxInterface.md) \| [`Ledger10ContractMaintenanceTxInterface`](../interfaces/Ledger10ContractMaintenanceTxInterface.md)

### Throws

InvalidArgumentError If `contractAddress` is malformed.

### Throws

EraMismatchError If `compiledContract` has neither toolchain's shape.
