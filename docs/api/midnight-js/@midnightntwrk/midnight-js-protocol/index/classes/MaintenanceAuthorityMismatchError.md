[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / MaintenanceAuthorityMismatchError

# Class: MaintenanceAuthorityMismatchError

Thrown when a maintenance update cannot be signed so that the ledger accepts
it with the key held for the contract — see
[MaintenanceAuthorityMismatchReason](../type-aliases/MaintenanceAuthorityMismatchReason.md) for the three ways.

Raised before anything is signed or proven. Renders the contract address
and no key material.

## Param

**version**

The ledger era the update was being composed on.

## Param

**contractAddress**

The contract whose authority was checked.

## Param

**reason**

Which check refused it.

## See

[Ledger8Execution](../../documents/Ledger8Execution.md)

## Extends

- [`MidnightJsError`](MidnightJsError.md)

## Constructors

### Constructor

> **new MaintenanceAuthorityMismatchError**(`version`, `contractAddress`, `reason`): `MaintenanceAuthorityMismatchError`

#### Parameters

##### version

`"v8"` \| `"v9"` \| `"v10"`

##### contractAddress

`string`

##### reason

[`MaintenanceAuthorityMismatchReason`](../type-aliases/MaintenanceAuthorityMismatchReason.md)

#### Returns

`MaintenanceAuthorityMismatchError`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`constructor`](MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`category`](MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_P_MAINTENANCE_AUTHORITY_MISMATCH"` = `PROTOCOL_ERROR_CODES.MAINTENANCE_AUTHORITY_MISMATCH`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`code`](MidnightJsError.md#code)

***

### contractAddress

> `readonly` **contractAddress**: `string`

***

### reason

> `readonly` **reason**: [`MaintenanceAuthorityMismatchReason`](../type-aliases/MaintenanceAuthorityMismatchReason.md)

***

### version

> `readonly` **version**: `"v8"` \| `"v9"` \| `"v10"`
