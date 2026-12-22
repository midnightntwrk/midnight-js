[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-indexer-public-data-provider](../../README.md) / [index](../README.md) / indexerPublicDataProvider

# Function: indexerPublicDataProvider()

## Call Signature

> **indexerPublicDataProvider**(`config`): [`IndexerPublicDataProvider`](../classes/IndexerPublicDataProvider.md)

Constructs an indexer-backed `PublicDataProvider`.

Two call forms:
1. Object-config (preferred): `indexerPublicDataProvider({ queryURL, subscriptionURL, webSocket?, pollInterval?, logger? })`.
2. Positional (deprecated, retained for backward compatibility): `indexerPublicDataProvider(queryURL, subscriptionURL, webSocket?)`.

The returned concrete `IndexerPublicDataProvider` exposes `dispose()` to
release the WebSocket connection and Apollo state. Always call it on
long-running providers.

Checks run in this order, and the first failure is thrown: parse `queryURL`, check its scheme,
parse `subscriptionURL`, check its scheme, warn on each insecure remote URL, check `pollInterval`.

### Parameters

#### config

[`IndexerProviderConfig`](../type-aliases/IndexerProviderConfig.md)

### Returns

[`IndexerPublicDataProvider`](../classes/IndexerPublicDataProvider.md)

### Throws

TypeError If `queryURL` or `subscriptionURL` is not a valid URL.

### Throws

InvalidProtocolSchemeError If a URL has an unsupported scheme (http/https for queries,
  ws/wss for subscriptions).

### Throws

IndexerProviderConfigError If `pollInterval` is not a positive integer.

## Call Signature

> **indexerPublicDataProvider**(`queryURL`, `subscriptionURL`, `webSocket?`): [`IndexerPublicDataProvider`](../classes/IndexerPublicDataProvider.md)

### Parameters

#### queryURL

`string`

#### subscriptionURL

`string`

#### webSocket?

*typeof* `WebSocket`

### Returns

[`IndexerPublicDataProvider`](../classes/IndexerPublicDataProvider.md)

### Deprecated

Use the `IndexerProviderConfig` overload.

### Throws

IndexerProviderConfigError If called without `subscriptionURL`.
