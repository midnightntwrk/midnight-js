[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / ContractStates

# Type Alias: ContractStates\<PS\>

> **ContractStates**\<`PS`\> = [`PublicStatesRead`](../../../midnight-js/types/interfaces/PublicStatesRead.md) & `object`

The publicly visible states of a contract, as bytes, together with the private state of the
contract. Decode a public state with your own runtime, e.g.
`states.contractState.deserialize({ v9: ContractState })`.

## Type Parameters

### PS

`PS`

## Type Declaration

### privateState

> `readonly` **privateState**: `PS`

The private state of a contract.
