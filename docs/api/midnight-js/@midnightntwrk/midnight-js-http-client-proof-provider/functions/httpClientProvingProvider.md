[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-http-client-proof-provider](../README.md) / httpClientProvingProvider

# Function: httpClientProvingProvider()

> **httpClientProvingProvider**\<`K`\>(`era`, `url`, `zkConfigProvider`, `config?`): [`TimeoutAwareProvingProvider`](../interfaces/TimeoutAwareProvingProvider.md)

Creates the circuit-level proving provider: one `/check` and one `/prove` call per circuit,
for callers that drive proving step by step.

## Type Parameters

### K

`K` *extends* `string`

## Parameters

### era

`"v8"` \| `"v9"` \| `"v10"`

The ledger era of the preimages this provider will be handed. It selects the
       proof-server wire format, which ledger 10 changed; the eras' preimages are
       structurally identical types, so passing the wrong one compiles, then fails at the
       first `check` or `prove` call, before any request is sent — the payload builder
       rejects the header tag locally, as a raw ledger error.

### url

`string`

The URL of the proof server.

### zkConfigProvider

[`ZKConfigRegistry`](../../midnight-js/types/classes/ZKConfigRegistry.md) \| [`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md)\<`K`\>

Provider for zero-knowledge configuration artifacts.

### config?

[`ProvingProviderConfig`](../interfaces/ProvingProviderConfig.md)

Optional request configuration.

## Returns

[`TimeoutAwareProvingProvider`](../interfaces/TimeoutAwareProvingProvider.md)

A proving provider that frames every payload in `era`'s wire format.

## Throws

TypeError At construction, when `url` is not a valid URL.

## Throws

InvalidProtocolSchemeError At construction, when `url` is not `http:` or `https:`.
