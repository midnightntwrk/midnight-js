[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10DeployedContract

# Interface: Ledger10DeployedContract\<C\>

Interface for a contract that has been deployed to the blockchain.

## Extends

- [`Ledger10FoundContract`](Ledger10FoundContract.md)\<`C`\>

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### callTx

> `readonly` **callTx**: `ContainerCircuitCallTxInterface`\<`C`\>

Interface for creating call transactions for a contract. When the contract was found with
`circuitIds`, a call to any other circuit rejects with [InvalidArgumentError](../../../midnight-js/index/classes/InvalidArgumentError.md).

#### Inherited from

[`Ledger10FoundContract`](Ledger10FoundContract.md).[`callTx`](Ledger10FoundContract.md#calltx)

***

### circuitMaintenanceTx

> `readonly` **circuitMaintenanceTx**: [`Ledger10CircuitMaintenanceTxInterfaces`](../type-aliases/Ledger10CircuitMaintenanceTxInterfaces.md)\<`C`\>

An interface for creating maintenance transactions for circuits defined in the
contract that was deployed.

#### Inherited from

[`Ledger10FoundContract`](Ledger10FoundContract.md).[`circuitMaintenanceTx`](Ledger10FoundContract.md#circuitmaintenancetx)

***

### compiledContract

> `readonly` **compiledContract**: [`CompiledContract`](https://github.com/midnightntwrk/compact-js)\<`C`, `any`\>

The compiled contract this handle executes circuits from, exactly as the
caller supplied it.

#### Inherited from

[`Ledger10FoundContract`](Ledger10FoundContract.md).[`compiledContract`](Ledger10FoundContract.md#compiledcontract)

***

### contractAddress

> `readonly` **contractAddress**: `string`

The ledger address this handle is attached to.

#### Inherited from

[`Ledger10FoundContract`](Ledger10FoundContract.md).[`contractAddress`](Ledger10FoundContract.md#contractaddress)

***

### contractMaintenanceTx

> `readonly` **contractMaintenanceTx**: [`Ledger10ContractMaintenanceTxInterface`](Ledger10ContractMaintenanceTxInterface.md)

Interface for creating maintenance transactions for the contract that was
deployed.

#### Inherited from

[`Ledger10FoundContract`](Ledger10FoundContract.md).[`contractMaintenanceTx`](Ledger10FoundContract.md#contractmaintenancetx)

***

### deployTxData

> `readonly` **deployTxData**: [`Ledger10FinalizedDeployTxData`](Ledger10FinalizedDeployTxData.md)\<`C`\>

Data resulting from the deployment transaction that created this contract. The information in a
[deployTxData](#deploytxdata) contains additional private information that does not
exist in [Ledger10FoundContract.deployTxData](Ledger10FoundContract.md#deploytxdata) because certain private data is only available to
the deployer of a contract.

#### Overrides

[`Ledger10FoundContract`](Ledger10FoundContract.md).[`deployTxData`](Ledger10FoundContract.md#deploytxdata)

***

### era

> `readonly` **era**: `"v10"`

The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

#### Inherited from

[`Ledger10FoundContract`](Ledger10FoundContract.md).[`era`](Ledger10FoundContract.md#era)
