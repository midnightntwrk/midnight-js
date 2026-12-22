[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10CircuitCallTxInterface

# Type Alias: Ledger10CircuitCallTxInterface\<C\>

> **Ledger10CircuitCallTxInterface**\<`C`\> = `{ [PCK in Contract.ProvableCircuitId<C>]: { (args: CircuitParameters<C, PCK>): Promise<Ledger10FinalizedCallTxData<C, PCK>>; (txCtx: Ledger10TransactionContext<C, PCK>, args: CircuitParameters<C, PCK>): Promise<Ledger10CallResult<C, PCK>> } }`

The ledger 10 twin of [Ledger9CircuitCallTxInterface](Ledger9CircuitCallTxInterface.md).

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)
