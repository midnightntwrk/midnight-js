[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-http-client-proof-provider](../README.md) / TimeoutAwareProvingProvider

# Interface: TimeoutAwareProvingProvider

A [ProvingProvider](https://github.com/midnightntwrk/midnight-ledger) whose per-circuit `check`/`prove` calls accept an optional per-request
timeout override. The extra parameter is optional and trailing, so this type stays assignable to
`ProvingProvider`; callers that don't need per-request control can ignore it. Used by
`httpClientProofProvider` to honor a per-`proveTx` timeout without rebuilding the underlying
provider — see https://github.com/midnightntwrk/midnight-js/issues/974.

## Extends

- [`ProvingProvider`](https://github.com/midnightntwrk/midnight-ledger)

## Methods

### check()

> **check**(`serializedPreimage`, `keyLocation`, `overrideTimeout?`): `Promise`\<(`bigint` \| `undefined`)[]\>

#### Parameters

##### serializedPreimage

`Uint8Array`

##### keyLocation

`string`

##### overrideTimeout?

`number`

#### Returns

`Promise`\<(`bigint` \| `undefined`)[]\>

#### Overrides

`ProvingProvider.check`

***

### prove()

> **prove**(`serializedPreimage`, `keyLocation`, `overwriteBindingInput?`, `overrideTimeout?`): `Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

#### Parameters

##### serializedPreimage

`Uint8Array`

##### keyLocation

`string`

##### overwriteBindingInput?

`bigint`

##### overrideTimeout?

`number`

#### Returns

`Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

#### Overrides

`ProvingProvider.prove`
