[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-indexer-public-data-provider](../../README.md) / [index](../README.md) / IndexerProviderConfigError

# Class: IndexerProviderConfigError

An error raised when the consumer passes a configuration that the indexer
provider does not support (e.g. an observable mode that cannot be served
by the indexer's query surface). Signals API misuse, not server-side
issues — separate semantic category from [IndexerDataError](IndexerDataError.md).

## Extends

- [`IndexerError`](IndexerError.md)

## Constructors

### Constructor

> **new IndexerProviderConfigError**(`message`): `IndexerProviderConfigError`

#### Parameters

##### message

`string`

#### Returns

`IndexerProviderConfigError`

#### Overrides

[`IndexerError`](IndexerError.md).[`constructor`](IndexerError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`IndexerError`](IndexerError.md).[`category`](IndexerError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_PR_INDEXER_CONFIG_INVALID"` = `PROVIDER_ERROR_CODES.INDEXER_CONFIG_INVALID`

#### Overrides

[`IndexerError`](IndexerError.md).[`code`](IndexerError.md#code)
