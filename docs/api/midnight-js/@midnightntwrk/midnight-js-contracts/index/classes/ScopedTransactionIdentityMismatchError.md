[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / ScopedTransactionIdentityMismatchError

# Class: ScopedTransactionIdentityMismatchError

An error indicating that a scoped transaction attempted to use cached states
with a different contract address or private state ID than the one originally cached.
This prevents silent state mismatches when batching calls to different contracts.

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new ScopedTransactionIdentityMismatchError**(`cached`, `requested`): `ScopedTransactionIdentityMismatchError`

#### Parameters

##### cached

###### contractAddress

`string`

###### privateStateId?

`string`

##### requested

###### contractAddress

`string`

###### privateStateId?

`string`

#### Returns

`ScopedTransactionIdentityMismatchError`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`constructor`](../../../midnight-js/index/classes/MidnightJsError.md#constructor)

## Properties

### cached

> `readonly` **cached**: `object`

#### contractAddress

> **contractAddress**: `string`

#### privateStateId?

> `optional` **privateStateId?**: `string`

***

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`category`](../../../midnight-js/index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_SCOPED_TRANSACTION_IDENTITY_MISMATCH"` = `CONTRACTS_ERROR_CODES.SCOPED_TRANSACTION_IDENTITY_MISMATCH`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)

***

### requested

> `readonly` **requested**: `object`

#### contractAddress

> **contractAddress**: `string`

#### privateStateId?

> `optional` **privateStateId?**: `string`
