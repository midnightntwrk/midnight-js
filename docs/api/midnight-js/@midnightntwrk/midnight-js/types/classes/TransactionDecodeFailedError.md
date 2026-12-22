[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / TransactionDecodeFailedError

# Class: TransactionDecodeFailedError

Thrown by `LedgerTransaction.deserialize` when the decoder for the era of the handle throws an
error that is not a `MidnightJsError`. The bytes carry the right header, so either the bytes after
it are corrupt or the decoder is the wrong one. Also raised inside a provider of this framework
that decodes the handle it receives, with no decoder passed by the caller. Categorised
`INTEGRITY`. The decoder's failure is the `cause`.

Catch it via its stable `code`, using `hasErrorCode` from `@midnightntwrk/midnight-js-utils`.

## Extends

- [`MidnightJsError`](../../index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new TransactionDecodeFailedError**(`era`, `stage`, `options`): `TransactionDecodeFailedError`

#### Parameters

##### era

`"v8"` \| `"v9"` \| `"v10"`

The era of the handle.

##### stage

`"Finalized"` \| `"Unproven"` \| `"Unbound"`

The stage of the handle.

##### options

Carries the decoder's failure as `cause`.

###### cause

`unknown`

#### Returns

`TransactionDecodeFailedError`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`constructor`](../../index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`category`](../../index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_PR_TRANSACTION_DECODE_FAILED"`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`code`](../../index/classes/MidnightJsError.md#code)

***

### era

> `readonly` **era**: `"v8"` \| `"v9"` \| `"v10"`

***

### stage

> `readonly` **stage**: `"Finalized"` \| `"Unproven"` \| `"Unbound"`
