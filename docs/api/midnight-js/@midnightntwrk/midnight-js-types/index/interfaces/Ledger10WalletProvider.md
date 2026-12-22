[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / Ledger10WalletProvider

# Interface: Ledger10WalletProvider

A [WalletProvider](WalletProvider.md) written against the v10 ledger runtime only.

## Methods

### balanceTx()

> **balanceTx**(`tx`, `ttl?`): `Promise`\<[`TransactionAnswer`](../type-aliases/TransactionAnswer.md)\>

#### Parameters

##### tx

[`LedgerTransaction`](../classes/LedgerTransaction.md)\<`"Unbound"`, `"v10"`\>

##### ttl?

`Date`

#### Returns

`Promise`\<[`TransactionAnswer`](../type-aliases/TransactionAnswer.md)\>

***

### getCoinPublicKey()

> **getCoinPublicKey**(): `string`

#### Returns

`string`

***

### getEncryptionPublicKey()

> **getEncryptionPublicKey**(): `string`

#### Returns

`string`
