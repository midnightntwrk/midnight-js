[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-level-private-state-provider](../README.md) / levelPrivateStateProvider

# Function: levelPrivateStateProvider()

> **levelPrivateStateProvider**\<`PSI`, `PS`\>(`config`): [`PrivateStateProvider`](../../midnight-js/types/interfaces/PrivateStateProvider.md)\<`PSI`, `PS`\> & `object`

Constructs an instance of [PrivateStateProvider](../../midnight-js/types/interfaces/PrivateStateProvider.md) based on [Level](#) database.

⚠️ WARNING

RISK: This provider lacks a recovery mechanism.
Clearing browser cache or deleting local files permanently destroys the private state (contract state/keys).
For assets with real-world value, this may result in irreversible financial loss.
DO NOT use for production applications requiring data persistence.

Private state is stored with `superjson`. Plain objects, arrays, `string`, `number`, `boolean`,
`null`, `undefined`, `bigint`, `NaN`, `Infinity`, `Date`, `RegExp`, `URL`, `Map`, `Set`,
`Buffer` and the nine built-in typed arrays read back unchanged, with shared references and
cycles kept. Anything else (`Error`, `ArrayBuffer`, `DataView`, `BigInt64Array`, any subclass of
the above) is refused by [ContractPrivateStates.set](../../midnight-js/types/interfaces/ContractPrivateStates.md#set) with `PrivateStateSerializationError`,
because storage would drop it, empty it or read it back as a different value.

## Type Parameters

### PSI

`PSI` *extends* `string`

### PS

`PS` = `any`

## Parameters

### config

`Partial`\<[`LevelPrivateStateProviderConfig`](../interfaces/LevelPrivateStateProviderConfig.md)\> & `Pick`\<[`LevelPrivateStateProviderConfig`](../interfaces/LevelPrivateStateProviderConfig.md), `"privateStoragePasswordProvider"` \| `"accountId"`\>

Database configuration options.

## Returns

[`PrivateStateProvider`](../../midnight-js/types/interfaces/PrivateStateProvider.md)\<`PSI`, `PS`\> & `object`
