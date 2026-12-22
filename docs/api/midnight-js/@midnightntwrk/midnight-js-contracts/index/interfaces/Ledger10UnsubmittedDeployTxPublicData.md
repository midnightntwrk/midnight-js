[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnsubmittedDeployTxPublicData

# Interface: Ledger10UnsubmittedDeployTxPublicData

Base type for public data relevant to an unsubmitted deployment transaction.

## Extended by

- [`Ledger10FinalizedDeployTxPublicData`](Ledger10FinalizedDeployTxPublicData.md)

## Properties

### contractAddress

> `readonly` **contractAddress**: `string`

The ledger address of the contract that was deployed.

***

### initialContractState

> `readonly` **initialContractState**: [`SerializedContractState`](../../../midnight-js/types/classes/SerializedContractState.md)\<`"v10"`\>

The initial public state of the contract deployed to the blockchain, as bytes. Decode it with
your own runtime: `initialContractState.deserialize({ v10: ContractState })`.
