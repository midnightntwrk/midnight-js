[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / FinalizedCallTxData

# Type Alias: FinalizedCallTxData\<C, PCK\>

> **FinalizedCallTxData**\<`C`, `PCK`\> = `C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md) ? [`Ledger8FinalizedCallTxData`](../interfaces/Ledger8FinalizedCallTxData.md)\<`C`, `PCK` & [`Ledger8CircuitId`](Ledger8CircuitId.md)\<`C`\>\> : `C` *extends* [`Ledger9Contract`](Ledger9Contract.md) ? [`Ledger9FinalizedCallTxData`](../interfaces/Ledger9FinalizedCallTxData.md)\<`C`, `PCK` & [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>\> \| [`Ledger10FinalizedCallTxData`](../interfaces/Ledger10FinalizedCallTxData.md)\<`C`, `PCK` & [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>\> : `never`

A finalized circuit call. Generic code names an era: `Ledger9FinalizedCallTxData<C, PCK>`.
A call of any contract, in either era, is [AnyFinalizedCallTxData](AnyFinalizedCallTxData.md).

## Type Parameters

### C

`C` *extends* [`AnyContract`](AnyContract.md)

### PCK

`PCK` *extends* [`CircuitIdOf`](CircuitIdOf.md)\<`C`\>
