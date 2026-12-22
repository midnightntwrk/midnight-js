[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [utils](../README.md) / PasswordValidationError

# Class: PasswordValidationError

Thrown when a password does not satisfy the strength policy applied to
private storage and export/import operations.

## Extends

- [`MidnightJsError`](../../index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new PasswordValidationError**(`message`, `reason`): `PasswordValidationError`

#### Parameters

##### message

`string`

##### reason

[`PasswordValidationFailure`](../type-aliases/PasswordValidationFailure.md)

#### Returns

`PasswordValidationError`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`constructor`](../../index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`category`](../../index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_U_PASSWORD_INVALID"`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`code`](../../index/classes/MidnightJsError.md#code)

***

### reason

> `readonly` **reason**: [`PasswordValidationFailure`](../type-aliases/PasswordValidationFailure.md)
