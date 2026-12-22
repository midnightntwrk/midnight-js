[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / createLedger10UnprovenCallTx

# Function: createLedger10UnprovenCallTx()

> **createLedger10UnprovenCallTx**\<`C`, `PCK`\>(`providers`, `options`): `Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

Builds an unproven ledger 10 call transaction, reading the caller and callees at the same block.

## Type Parameters

### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* `string`

## Parameters

### providers

`Ledger10UnprovenCallTxProviders`\<`C`\>

### options

[`Ledger10CallTxOptions`](../type-aliases/Ledger10CallTxOptions.md)\<`C`, `PCK`\>

## Returns

`Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

## Throws

EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.
