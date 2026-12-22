[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8AmbiguousEntryPointError

# Class: Ledger8AmbiguousEntryPointError

An error indicating that the fetched contract state declares the same entry
point NAME more than once, so which slot a call would dispatch on is
ambiguous.

Raised before proving. There is no fix a caller can apply beyond reporting it; see
[VerificationPath](../../documents/VerificationPath.md) for why it is refused rather than resolved to the first match.

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new Ledger8AmbiguousEntryPointError**(`contractAddress`, `circuitId`, `matchCount`): `Ledger8AmbiguousEntryPointError`

#### Parameters

##### contractAddress

`string`

##### circuitId

`string`

##### matchCount

`number`

#### Returns

`Ledger8AmbiguousEntryPointError`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`constructor`](../../../midnight-js/index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`category`](../../../midnight-js/index/classes/MidnightJsError.md#category)

***

### circuitId

> `readonly` **circuitId**: `string`

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_LEDGER8_AMBIGUOUS_ENTRY_POINT"` = `CONTRACTS_ERROR_CODES.LEDGER8_AMBIGUOUS_ENTRY_POINT`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)

***

### contractAddress

> `readonly` **contractAddress**: `string`

***

### matchCount

> `readonly` **matchCount**: `number`
