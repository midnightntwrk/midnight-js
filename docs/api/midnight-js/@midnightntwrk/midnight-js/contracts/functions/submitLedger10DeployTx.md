[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / submitLedger10DeployTx

# Function: submitLedger10DeployTx()

## Call Signature

> **submitLedger10DeployTx**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

### Parameters

#### providers

[`Ledger10ContractProviders`](../type-aliases/Ledger10ContractProviders.md)\<`C`, [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>, `unknown`\>

#### options

[`Ledger10DeployTxOptionsBase`](../type-aliases/Ledger10DeployTxOptionsBase.md)\<`C`\>

### Returns

`Promise`\<[`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>

## Call Signature

> **submitLedger10DeployTx**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

[`Ledger10ContractProviders`](../type-aliases/Ledger10ContractProviders.md)\<`C`\>

#### options

[`Ledger10DeployTxOptionsWithPrivateStateId`](../type-aliases/Ledger10DeployTxOptionsWithPrivateStateId.md)\<`C`\>

### Returns

`Promise`\<[`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>
