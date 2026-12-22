[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / Ledger8RuntimeInvalidError

# Class: Ledger8RuntimeInvalidError

Thrown by `extractEncodedStateValue` when the injected pre-fork runtime
cannot be used: it was not passed at all, or the binding the decoder needs is
absent from it. The caller's input is fine. Distinct from
[Ledger8RuntimeMissingError](Ledger8RuntimeMissingError.md) (the v8 chunk failed to load) and from
[StateConversionFailedError](StateConversionFailedError.md) (a state that cannot be made executable).

## Param

**missingMember**

Which binding was absent. One of this module's own
  literals, never caller-supplied text, so it is safe to log.

## See

[FailClosedDecoding](../../documents/FailClosedDecoding.md)

## Extends

- [`MidnightJsError`](MidnightJsError.md)

## Constructors

### Constructor

> **new Ledger8RuntimeInvalidError**(`missingMember`): `Ledger8RuntimeInvalidError`

#### Parameters

##### missingMember

`string`

#### Returns

`Ledger8RuntimeInvalidError`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`constructor`](MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`category`](MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_P_LEDGER8_RUNTIME_INVALID"` = `PROTOCOL_ERROR_CODES.LEDGER8_RUNTIME_INVALID`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`code`](MidnightJsError.md#code)

***

### missingMember

> `readonly` **missingMember**: `string`
