[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-indexer-public-data-provider](../../README.md) / [index](../README.md) / IndexerInvariantError

# Class: IndexerInvariantError

An error raised when an upstream invariant the provider relies on does
not hold at runtime — for example, when an `Rx.filter` upstream is
expected to guarantee a non-empty array but the downstream `.map` still
sees an empty one. Distinct from [IndexerDataError](IndexerDataError.md) (well-formed
indexer payload that violates protocol-level expectations) and from
[IndexerSubscriptionDataError](IndexerSubscriptionDataError.md) (server returned a `null` for a
top-level subscription field) — `IndexerInvariantError` flags a bug in
the provider's pipeline composition, not in the data.

## Extends

- [`IndexerError`](IndexerError.md)

## Constructors

### Constructor

> **new IndexerInvariantError**(`message`): `IndexerInvariantError`

#### Parameters

##### message

`string`

#### Returns

`IndexerInvariantError`

#### Overrides

[`IndexerError`](IndexerError.md).[`constructor`](IndexerError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`IndexerError`](IndexerError.md).[`category`](IndexerError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_PR_INDEXER_INVARIANT_VIOLATED"` = `PROVIDER_ERROR_CODES.INDEXER_INVARIANT_VIOLATED`

#### Overrides

[`IndexerError`](IndexerError.md).[`code`](IndexerError.md#code)
