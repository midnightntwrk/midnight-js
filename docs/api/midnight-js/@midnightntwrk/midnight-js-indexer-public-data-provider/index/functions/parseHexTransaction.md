[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-indexer-public-data-provider](../../README.md) / [index](../README.md) / parseHexTransaction

# Function: parseHexTransaction()

> **parseHexTransaction**\<`E`\>(`era`, `s`, `details?`): `Promise`\<[`LedgerTransaction`](../../../midnight-js/types/classes/LedgerTransaction.md)\<`"Finalized"`, `E`\>\>

Takes a hex-encoded indexer transaction, decodes it to bytes, and dispatches to the typed
deserialization wrapper from `@midnightntwrk/midnight-js-utils`. Re-exported from the package
entry point, so its signature is public API.

## Type Parameters

### E

`E` *extends* `"v8"` \| `"v9"` \| `"v10"`

## Parameters

### era

`E`

### s

`string`

### details?

`Readonly`\<`Record`\<`string`, `string` \| `number`\>\>

## Returns

`Promise`\<[`LedgerTransaction`](../../../midnight-js/types/classes/LedgerTransaction.md)\<`"Finalized"`, `E`\>\>
