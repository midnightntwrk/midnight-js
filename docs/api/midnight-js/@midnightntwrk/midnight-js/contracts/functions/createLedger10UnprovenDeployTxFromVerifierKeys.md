[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / createLedger10UnprovenDeployTxFromVerifierKeys

# Function: createLedger10UnprovenDeployTxFromVerifierKeys()

## Call Signature

> **createLedger10UnprovenDeployTxFromVerifierKeys**\<`C`\>(`zkConfigProvider`, `coinPublicKey`, `options`, `encryptionPublicKey`, `config`): `Promise`\<[`Ledger10UnsubmittedDeployTxData`](../interfaces/Ledger10UnsubmittedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../types/classes/ZKConfigProvider.md)\<`string`\>

#### coinPublicKey

`string`

#### options

[`Ledger10DeployTxOptionsBase`](../type-aliases/Ledger10DeployTxOptionsBase.md)\<`C`\>

#### encryptionPublicKey

`string`

#### config

[`MidnightConfig`](../../types/interfaces/MidnightConfig.md)

### Returns

`Promise`\<[`Ledger10UnsubmittedDeployTxData`](../interfaces/Ledger10UnsubmittedDeployTxData.md)\<`C`\>\>

## Call Signature

> **createLedger10UnprovenDeployTxFromVerifierKeys**\<`C`\>(`zkConfigProvider`, `coinPublicKey`, `options`, `encryptionPublicKey`, `config`): `Promise`\<[`Ledger10UnsubmittedDeployTxData`](../interfaces/Ledger10UnsubmittedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../types/classes/ZKConfigProvider.md)\<`string`\>

#### coinPublicKey

`string`

#### options

[`Ledger10DeployTxOptionsWithPrivateState`](../type-aliases/Ledger10DeployTxOptionsWithPrivateState.md)\<`C`\>

#### encryptionPublicKey

`string`

#### config

[`MidnightConfig`](../../types/interfaces/MidnightConfig.md)

### Returns

`Promise`\<[`Ledger10UnsubmittedDeployTxData`](../interfaces/Ledger10UnsubmittedDeployTxData.md)\<`C`\>\>
