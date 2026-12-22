[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnconfirmedError

# Class: Ledger10UnconfirmedError

The ledger 10 operation was submitted but its outcome is unknown. Check the chain before retrying.
Keep `signingKey` and any constructor `privateState` for recovery. Both fields are non-enumerable.

## Extends

- `UnconfirmedKeyedOperationError`

## Constructors

### Constructor

> **new Ledger10UnconfirmedError**(`operation`, `contractAddress`, `signingKey`, `cause`, `privateState?`): `Ledger10UnconfirmedError`

#### Parameters

##### operation

`"deploy"` \| `"replace-authority"`

Which submitted operation could not be confirmed.

##### contractAddress

`string`

The deployed contract's address, or the contract whose authority is replaced.

##### signingKey

[`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

The deployed contract's maintenance key, or the new authority's key.

##### cause

`unknown`

Why the operation could not be confirmed.

##### privateState?

`unknown`

The constructor's private state, for a deploy that has one.

#### Returns

`Ledger10UnconfirmedError`

#### Inherited from

`UnconfirmedKeyedOperationError.constructor`

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

`UnconfirmedKeyedOperationError.category`

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_LEDGER10_UNCONFIRMED"` = `CONTRACTS_ERROR_CODES.LEDGER10_UNCONFIRMED`

#### Overrides

`UnconfirmedKeyedOperationError.code`

***

### contractAddress

> `readonly` **contractAddress**: `string`

The deployed contract's address, or the contract whose authority is replaced.

#### Inherited from

`UnconfirmedKeyedOperationError.contractAddress`

***

### name

> **name**: `string` = `'Ledger10UnconfirmedError'`

#### Overrides

`UnconfirmedKeyedOperationError.name`

***

### operation

> `readonly` **operation**: `"deploy"` \| `"replace-authority"`

Which submitted operation could not be confirmed.

#### Inherited from

`UnconfirmedKeyedOperationError.operation`

***

### privateState?

> `readonly` `optional` **privateState?**: `unknown`

#### Inherited from

`UnconfirmedKeyedOperationError.privateState`

***

### signingKey

> `readonly` **signingKey**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

#### Inherited from

`UnconfirmedKeyedOperationError.signingKey`
