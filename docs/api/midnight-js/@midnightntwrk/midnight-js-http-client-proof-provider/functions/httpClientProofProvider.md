[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-http-client-proof-provider](../README.md) / httpClientProofProvider

# Function: httpClientProofProvider()

## Call Signature

> **httpClientProofProvider**\<`K`\>(`options`): [`ProofProvider`](../../midnight-js/types/interfaces/ProofProvider.md)

Creates a [ProofProvider](../../midnight-js/types/interfaces/ProofProvider.md) that proves a whole transaction circuit by circuit through the
proof server's `/check` and `/prove` endpoints (`/prove-tx` is not used).

It serves every ledger era (`supportedEras` is `['v8', 'v9', 'v10']`): a handle comes back proven
in its own era, framed in that era's proof-server wire format. Its own refusals carry a
midnight-js `code`; a failure inside proof generation is raised by the ledger runtime and carries
none. Only `proveTx` is covered: a hand-wired v8 flow also needs wallet and midnight providers
that serve v8 (see `packages/types/docs/provider-era-declarations.md`).

### Type Parameters

#### K

`K` *extends* `string`

### Parameters

#### options

[`HttpClientProofProviderOptions`](../interfaces/HttpClientProofProviderOptions.md)\<`K`\>

Connection and proving configuration — see [HttpClientProofProviderOptions](../interfaces/HttpClientProofProviderOptions.md)

### Returns

[`ProofProvider`](../../midnight-js/types/interfaces/ProofProvider.md)

A ProofProvider backed by [httpClientProvingProvider](httpClientProvingProvider.md)

### Throws

TypeError If `url` is not a valid URL; raised here, at construction.

### Throws

InvalidProtocolSchemeError If `url` is not http or https; raised here, at construction.

## Call Signature

> **httpClientProofProvider**\<`K`\>(`url`, `zkConfigProvider`, `config?`): [`ProofProvider`](../../midnight-js/types/interfaces/ProofProvider.md)

### Type Parameters

#### K

`K` *extends* `string`

### Parameters

#### url

`string`

The URL of the proof server

#### zkConfigProvider

[`ZKConfigRegistry`](../../midnight-js/types/classes/ZKConfigRegistry.md) \| [`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md)\<`K`\>

Provider for zero-knowledge configuration artifacts

#### config?

[`ProvingProviderConfig`](../interfaces/ProvingProviderConfig.md)

Optional configuration for the underlying ProvingProvider

### Returns

[`ProofProvider`](../../midnight-js/types/interfaces/ProofProvider.md)

A ProofProvider instance that uses ProvingProvider internally

### Deprecated

Use the [HttpClientProofProviderOptions](../interfaces/HttpClientProofProviderOptions.md) object form:
`httpClientProofProvider({ url, zkConfigProvider })`.

### Throws

ConfigurationError If `zkConfigProvider` is missing.

### Throws

TypeError If `url` is not a valid URL.

### Throws

InvalidProtocolSchemeError If `url` is not http or https.
