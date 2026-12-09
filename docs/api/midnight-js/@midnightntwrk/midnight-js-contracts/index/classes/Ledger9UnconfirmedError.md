[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9UnconfirmedError

# Class: Ledger9UnconfirmedError

An error indicating that a ledger 9 deploy or maintenance authority replacement was submitted, but
whether it landed could not be confirmed: the `submitTx` call failed (the node may still have the
transaction), the wait for the record failed, or the record came from another era. Nothing was stored. The failure is on `cause`.

[Ledger9UnconfirmedError.signingKey](#signingkey) and, for a deploy with a private state,
[Ledger9UnconfirmedError.privateState](#privatestate) are never rendered into the message and are not enumerable.

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new Ledger9UnconfirmedError**(`operation`, `contractAddress`, `signingKey`, `cause`, `privateState?`): `Ledger9UnconfirmedError`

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

`Ledger9UnconfirmedError`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`constructor`](../../../midnight-js/index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`category`](../../../midnight-js/index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_LEDGER9_UNCONFIRMED"` = `CONTRACTS_ERROR_CODES.LEDGER9_UNCONFIRMED`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)

***

### contractAddress

> `readonly` **contractAddress**: `string`

The deployed contract's address, or the contract whose authority is replaced.

***

### operation

> `readonly` **operation**: `"deploy"` \| `"replace-authority"`

Which submitted operation could not be confirmed.

***

### privateState?

> `readonly` `optional` **privateState?**: `unknown`

***

### signingKey

> `readonly` **signingKey**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)
