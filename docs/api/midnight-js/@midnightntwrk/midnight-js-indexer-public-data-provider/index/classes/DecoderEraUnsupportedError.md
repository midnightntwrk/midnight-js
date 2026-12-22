[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-indexer-public-data-provider](../../README.md) / [index](../README.md) / DecoderEraUnsupportedError

# Class: DecoderEraUnsupportedError

Raised when the era-keyed transaction decoder is asked for an era this build
ships no decoder for.

Within one build this cannot happen: the era is a `LedgerEra` and the
decoder table is total over that union, so a missing entry is a compile
error. It is reachable across builds — a consumer whose installed
`@midnightntwrk/midnight-js-protocol` is newer than this package, whose era
resolver therefore answers an era this decoder table predates.

`protocolVersion` is the raw integer the indexer reported, kept so a report
of this error identifies the network rather than only the era.

## Extends

- [`IndexerError`](IndexerError.md)

## Constructors

### Constructor

> **new DecoderEraUnsupportedError**(`method`, `era`, `protocolVersion`, `recordRef?`): `DecoderEraUnsupportedError`

#### Parameters

##### method

[`ReadMethod`](../../../midnight-js/types/type-aliases/ReadMethod.md)

The read method that performed the decode.

##### era

`"v8"` \| `"v9"` \| `"v10"`

The era the decoder table was asked for.

##### protocolVersion

`number`

The raw integer the indexer reported.

##### recordRef?

`string`

The record this happened on — a transaction id or a
                 contract address. A dApp holding several watches open
                 concurrently cannot otherwise tell which one rejected.

#### Returns

`DecoderEraUnsupportedError`

#### Overrides

[`IndexerError`](IndexerError.md).[`constructor`](IndexerError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`IndexerError`](IndexerError.md).[`category`](IndexerError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_PR_DECODER_ERA_UNSUPPORTED"` = `PROVIDER_ERROR_CODES.DECODER_ERA_UNSUPPORTED`

#### Overrides

[`IndexerError`](IndexerError.md).[`code`](IndexerError.md#code)

***

### era

> `readonly` **era**: `"v8"` \| `"v9"` \| `"v10"`

The era the decoder table was asked for.

***

### method

> `readonly` **method**: [`ReadMethod`](../../../midnight-js/types/type-aliases/ReadMethod.md)

The read method that performed the decode.

***

### protocolVersion

> `readonly` **protocolVersion**: `number`

The raw integer the indexer reported.

***

### recordRef?

> `readonly` `optional` **recordRef?**: `string`

The record this happened on — a transaction id or a
                 contract address. A dApp holding several watches open
                 concurrently cannot otherwise tell which one rejected.
