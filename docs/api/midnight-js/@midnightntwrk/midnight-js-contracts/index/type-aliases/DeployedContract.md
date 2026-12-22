[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / DeployedContract

# Type Alias: DeployedContract\<C\>

> **DeployedContract**\<`C`\> = `C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md) ? [`Ledger8DeployedContract`](../interfaces/Ledger8DeployedContract.md)\<`C`\> : `C` *extends* [`Ledger9Contract`](Ledger9Contract.md) ? [`Ledger9DeployedContract`](../interfaces/Ledger9DeployedContract.md)\<`C`\> \| [`Ledger10DeployedContract`](../interfaces/Ledger10DeployedContract.md)\<`C`\> : `never`

The contract a deploy created. Generic code names an era: `Ledger9DeployedContract<C>`.

## Type Parameters

### C

`C` *extends* [`AnyContract`](AnyContract.md)
