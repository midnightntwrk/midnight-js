[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / Ledger9RuntimeMissingError

# Class: Ledger9RuntimeMissingError

Thrown when the lazily-loaded subpath export carrying the ledger 9 runtime could not be acquired
at all. Raised by `loadLedger9Protocol` and surfaced through `loadLedgerEra('v9')`.

A failed acquisition is not memoised: the next call retries the import.

## Param

**cause**

The underlying module-resolution or initialisation failure, preserved unchanged.

## See

[ModuleGraphAndLazyLoading](../../documents/ModuleGraphAndLazyLoading.md)

## Extends

- [`MidnightJsError`](MidnightJsError.md)

## Constructors

### Constructor

> **new Ledger9RuntimeMissingError**(`cause`): `Ledger9RuntimeMissingError`

#### Parameters

##### cause

`unknown`

#### Returns

`Ledger9RuntimeMissingError`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`constructor`](MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`category`](MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_P_LEDGER9_RUNTIME_MISSING"` = `PROTOCOL_ERROR_CODES.LEDGER9_RUNTIME_MISSING`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`code`](MidnightJsError.md#code)

***

### subpath

> `readonly` **subpath**: `"/v9"` = `'/v9'`

The chunk that failed, so this reads the same way `Ledger8RuntimeMissingError.subpath` does.
