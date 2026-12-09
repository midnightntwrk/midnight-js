[**Midnight.js API Reference v6.0.0**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-http-client-proof-provider](../README.md) / httpClientProvingProvider

# Function: httpClientProvingProvider()

> **httpClientProvingProvider**\<`K`\>(`url`, `zkConfigProvider`, `config?`): [`TimeoutAwareProvingProvider`](../interfaces/TimeoutAwareProvingProvider.md)

Creates the circuit-level proving provider: one `/check` and one `/prove` call per circuit,
for callers that drive proving step by step.

## Type Parameters

### K

`K` *extends* `string`

## Parameters

### url

`string`

### zkConfigProvider

[`ZKConfigRegistry`](../../midnight-js/types/classes/ZKConfigRegistry.md) \| [`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md)\<`K`\>

### config?

[`ProvingProviderConfig`](../interfaces/ProvingProviderConfig.md)

## Returns

[`TimeoutAwareProvingProvider`](../interfaces/TimeoutAwareProvingProvider.md)

## Throws

TypeError At construction, when `url` is not a valid URL.

## Throws

InvalidProtocolSchemeError At construction, when `url` is not `http:` or `https:`.
