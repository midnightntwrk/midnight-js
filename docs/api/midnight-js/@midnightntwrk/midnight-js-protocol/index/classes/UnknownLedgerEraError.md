[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / UnknownLedgerEraError

# Class: UnknownLedgerEraError

Thrown when a ledger era was requested by a value that is not a member of
`LEDGER_ERAS`: an untyped JavaScript caller passed one, or a provider
returned a value with no era or an unknown one (named by `context`). Has no
`version` field: there is no valid era to name.

## Param

**requestedVersion**

The offending value. Kept as `undefined` when the
  value carried no era, as the kind (`'object'`, `'function'`) for a value
  that is not a scalar, and as its string form otherwise. Carried for
  programmatic use only; it is deliberately kept out of the message.

## Param

**context**

The call that read the era off a value it was handed,
  for example the provider method that returned a record. Named in the
  message, so a caller can tell which provider produced the value.

## See

 - [SharedTableDiscipline](../../documents/SharedTableDiscipline.md)
 - [FailClosedDecoding](../../documents/FailClosedDecoding.md)

## Extends

- [`MidnightJsError`](MidnightJsError.md)

## Constructors

### Constructor

> **new UnknownLedgerEraError**(`requestedVersion`, `context?`): `UnknownLedgerEraError`

#### Parameters

##### requestedVersion

`unknown`

##### context?

`string`

#### Returns

`UnknownLedgerEraError`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`constructor`](MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`category`](MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_P_UNKNOWN_LEDGER_ERA"` = `PROTOCOL_ERROR_CODES.UNKNOWN_LEDGER_ERA`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`code`](MidnightJsError.md#code)

***

### context?

> `readonly` `optional` **context?**: `string`

***

### requestedVersion

> `readonly` **requestedVersion**: `string` \| `undefined`
