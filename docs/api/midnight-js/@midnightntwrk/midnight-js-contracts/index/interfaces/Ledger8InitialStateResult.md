[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8InitialStateResult

# Interface: Ledger8InitialStateResult\<PS\>

What a ledger 8 artifact's own `initialState` returns: a plain object,
NOT a `Promise`.

A declaration of the artifact, not a framework result, and not the counterpart of
`Ledger9ContractConstructorResult`. The current era's `initialState` answers with a `Promise`,
which is what tells the eras apart at the type level.

## Type Parameters

### PS

`PS` = `unknown`

## Properties

### currentContractState

> `readonly` **currentContractState**: `unknown`

***

### currentPrivateState

> `readonly` **currentPrivateState**: `PS`

***

### currentZswapLocalState

> `readonly` **currentZswapLocalState**: `unknown`
