[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9NotStoredError

# Class: Ledger9NotStoredError

An error indicating that a ledger 9 deploy or maintenance authority replacement was CONFIRMED on
chain, but the private-state provider refused to record it. `stage` says which write was refused;
the signing key is always written first. The store's failure is on `cause`.

[Ledger9NotStoredError.signingKey](#signingkey) and, for a deploy with a private state,
[Ledger9NotStoredError.privateState](#privatestate) are never rendered into the message and are not enumerable.

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new Ledger9NotStoredError**(`operation`, `contractAddress`, `signingKey`, `stage`, `cause`, `privateState?`): `Ledger9NotStoredError`

#### Parameters

##### operation

`"deploy"`

Which confirmed operation the store refused to record.

##### contractAddress

`string`

The deployed contract's address, or the contract whose authority was replaced.

##### signingKey

[`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

The deployed contract's maintenance key, or the new authority's key.

##### stage

`"signing-key"` \| `"private-state"`

Which write the store refused.

##### cause

`unknown`

What the private-state provider rejected with.

##### privateState?

`unknown`

The constructor's private state, for a deploy that has one.

#### Returns

`Ledger9NotStoredError`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`constructor`](../../../midnight-js/index/classes/MidnightJsError.md#constructor)

### Constructor

> **new Ledger9NotStoredError**(`operation`, `contractAddress`, `signingKey`, `stage`, `cause`): `Ledger9NotStoredError`

#### Parameters

##### operation

`"replace-authority"`

##### contractAddress

`string`

##### signingKey

[`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

##### stage

`"signing-key"`

##### cause

`unknown`

#### Returns

`Ledger9NotStoredError`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`constructor`](../../../midnight-js/index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`category`](../../../midnight-js/index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_LEDGER9_NOT_STORED"` = `CONTRACTS_ERROR_CODES.LEDGER9_NOT_STORED`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)

***

### contractAddress

> `readonly` **contractAddress**: `string`

***

### operation

> `readonly` **operation**: `"deploy"` \| `"replace-authority"`

***

### privateState?

> `readonly` `optional` **privateState?**: `unknown`

***

### signingKey

> `readonly` **signingKey**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

***

### stage

> `readonly` **stage**: `"signing-key"` \| `"private-state"`
