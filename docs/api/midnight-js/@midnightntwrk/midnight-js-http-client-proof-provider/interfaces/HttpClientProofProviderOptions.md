[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-http-client-proof-provider](../README.md) / HttpClientProofProviderOptions

# Interface: HttpClientProofProviderOptions\<K\>

Options for [httpClientProofProvider](../functions/httpClientProofProvider.md). The connection fields (`url`, `zkConfigProvider`)
are combined with the underlying [ProvingProviderConfig](ProvingProviderConfig.md) into a single flat object.

## Extends

- [`ProvingProviderConfig`](ProvingProviderConfig.md)

## Type Parameters

### K

`K` *extends* `string`

## Properties

### headers?

> `readonly` `optional` **headers?**: `Record`\<`string`, `string`\>

#### Inherited from

[`ProvingProviderConfig`](ProvingProviderConfig.md).[`headers`](ProvingProviderConfig.md#headers)

***

### timeout?

> `readonly` `optional` **timeout?**: `number`

#### Inherited from

[`ProvingProviderConfig`](ProvingProviderConfig.md).[`timeout`](ProvingProviderConfig.md#timeout)

***

### url

> `readonly` **url**: `string`

The URL of the proof server.

***

### zkConfigProvider

> `readonly` **zkConfigProvider**: [`ZKConfigRegistry`](../../midnight-js/types/classes/ZKConfigRegistry.md) \| [`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md)\<`K`\>

Provider for zero-knowledge configuration artifacts.
