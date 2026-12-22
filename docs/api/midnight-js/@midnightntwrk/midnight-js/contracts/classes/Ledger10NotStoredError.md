[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / Ledger10NotStoredError

# Class: Ledger10NotStoredError

The ledger 10 operation succeeded on chain but a local write failed. Check `stage` before restoring it.
Keep `signingKey` and any constructor `privateState` for recovery. Both fields are non-enumerable.

## Extends

- `KeyedOperationNotStoredError`

## Constructors

### Constructor

> **new Ledger10NotStoredError**(`operation`, `contractAddress`, `signingKey`, `stage`, `cause`, `privateState?`): `Ledger10NotStoredError`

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

`Ledger10NotStoredError`

#### Inherited from

`KeyedOperationNotStoredError.constructor`

### Constructor

> **new Ledger10NotStoredError**(`operation`, `contractAddress`, `signingKey`, `stage`, `cause`): `Ledger10NotStoredError`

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

`Ledger10NotStoredError`

#### Inherited from

`KeyedOperationNotStoredError.constructor`

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

`KeyedOperationNotStoredError.category`

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_LEDGER10_NOT_STORED"`

#### Overrides

`KeyedOperationNotStoredError.code`

***

### contractAddress

> `readonly` **contractAddress**: `string`

#### Inherited from

`KeyedOperationNotStoredError.contractAddress`

***

### name

> **name**: `string`

#### Overrides

`KeyedOperationNotStoredError.name`

***

### operation

> `readonly` **operation**: `"deploy"` \| `"replace-authority"`

#### Inherited from

[`Ledger9NotStoredError`](Ledger9NotStoredError.md).[`operation`](Ledger9NotStoredError.md#operation)

***

### privateState?

> `readonly` `optional` **privateState?**: `unknown`

#### Inherited from

`KeyedOperationNotStoredError.privateState`

***

### signingKey

> `readonly` **signingKey**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

#### Inherited from

`KeyedOperationNotStoredError.signingKey`

***

### stage

> `readonly` **stage**: `"signing-key"` \| `"private-state"`

#### Inherited from

[`Ledger9NotStoredError`](Ledger9NotStoredError.md).[`stage`](Ledger9NotStoredError.md#stage)
