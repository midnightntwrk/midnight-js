[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10FoundContract

# Interface: Ledger10FoundContract\<C\>

Base type for a deployed contract that has been found on the blockchain.

## Extended by

- [`Ledger10DeployedContract`](Ledger10DeployedContract.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### callTx

> `readonly` **callTx**: `ContainerCircuitCallTxInterface`\<`C`\>

Interface for creating call transactions for a contract. When the contract was found with
`circuitIds`, a call to any other circuit rejects with [InvalidArgumentError](../../../midnight-js/index/classes/InvalidArgumentError.md).

***

### circuitMaintenanceTx

> `readonly` **circuitMaintenanceTx**: [`Ledger10CircuitMaintenanceTxInterfaces`](../type-aliases/Ledger10CircuitMaintenanceTxInterfaces.md)\<`C`\>

An interface for creating maintenance transactions for circuits defined in the
contract that was deployed.

***

### compiledContract

> `readonly` **compiledContract**: [`CompiledContract`](https://github.com/midnightntwrk/compact-js)\<`C`, `any`\>

The compiled contract this handle executes circuits from, exactly as the
caller supplied it.

***

### contractAddress

> `readonly` **contractAddress**: `string`

The ledger address this handle is attached to.

***

### contractMaintenanceTx

> `readonly` **contractMaintenanceTx**: [`Ledger10ContractMaintenanceTxInterface`](Ledger10ContractMaintenanceTxInterface.md)

Interface for creating maintenance transactions for the contract that was
deployed.

***

### deployTxData

> `readonly` **deployTxData**: [`Ledger10FoundDeployTxData`](Ledger10FoundDeployTxData.md)\<`C`\>

Data for the finalized deploy transaction corresponding to this contract. The deploy record is
tagged with the ledger era that recorded it: narrow on `public.era` before reading `tx` or
`initialContractState`.

***

### era

> `readonly` **era**: `"v10"`

The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).
