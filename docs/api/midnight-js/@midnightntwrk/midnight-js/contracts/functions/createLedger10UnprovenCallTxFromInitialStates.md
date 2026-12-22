[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / createLedger10UnprovenCallTxFromInitialStates

# Function: createLedger10UnprovenCallTxFromInitialStates()

## Call Signature

> **createLedger10UnprovenCallTxFromInitialStates**\<`C`, `PCK`\>(`zkConfigProvider`, `options`, `walletEncryptionPublicKey`, `crossContract?`): `Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

Builds an unproven call transaction from the supplied public states.

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

#### PCK

`PCK` *extends* `string`

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../types/classes/ZKConfigProvider.md)\<`string`\>

#### options

[`Ledger10CallOptionsWithProviderDataDependencies`](../type-aliases/Ledger10CallOptionsWithProviderDataDependencies.md)\<`C`, `PCK`\>

#### walletEncryptionPublicKey

`string`

#### crossContract?

[`Ledger10CrossContractConfig`](../interfaces/Ledger10CrossContractConfig.md)

### Returns

`Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

### Throws

EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.

## Call Signature

> **createLedger10UnprovenCallTxFromInitialStates**\<`C`, `PCK`\>(`zkConfigProvider`, `options`, `walletEncryptionPublicKey`, `crossContract?`): `Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

Builds an unproven call transaction from the supplied public and private states.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

#### PCK

`PCK` *extends* `string`

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../types/classes/ZKConfigProvider.md)\<`string`\>

#### options

[`Ledger10CallOptionsWithPrivateState`](../type-aliases/Ledger10CallOptionsWithPrivateState.md)\<`C`, `PCK`\>

#### walletEncryptionPublicKey

`string`

#### crossContract?

[`Ledger10CrossContractConfig`](../interfaces/Ledger10CrossContractConfig.md)

### Returns

`Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

### Throws

EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.
