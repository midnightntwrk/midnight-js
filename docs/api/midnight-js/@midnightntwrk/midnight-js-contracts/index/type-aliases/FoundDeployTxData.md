[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / FoundDeployTxData

# Type Alias: FoundDeployTxData\<C\>

> **FoundDeployTxData**\<`C`\> = `C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md) ? [`Ledger8FoundDeployTxData`](../interfaces/Ledger8FoundDeployTxData.md)\<`C`\> : `C` *extends* [`Ledger9Contract`](Ledger9Contract.md) ? [`Ledger9FoundDeployTxData`](../interfaces/Ledger9FoundDeployTxData.md)\<`C`\> \| [`Ledger10FoundDeployTxData`](../interfaces/Ledger10FoundDeployTxData.md)\<`C`\> : `never`

The deploy transaction of a found contract. Generic code names an era: `Ledger9FoundDeployTxData<C>`.

## Type Parameters

### C

`C` *extends* [`AnyContract`](AnyContract.md)
