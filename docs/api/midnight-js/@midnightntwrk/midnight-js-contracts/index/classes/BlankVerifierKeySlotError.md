[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / BlankVerifierKeySlotError

# Class: BlankVerifierKeySlotError

An error indicating that a contract's on-chain entry point declares no verifier key at all.

An absent key means that entry point was never deployed — the shape a constructor-built state
has before a deploy fills it in — rather than a key that happens to be empty
(`packages/protocol/docs/fail-closed-decoding.md`). There is nothing for a proof to be verified
against, so the call is refused before any proving happens.

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new BlankVerifierKeySlotError**(`circuitId`): `BlankVerifierKeySlotError`

#### Parameters

##### circuitId

`string`

The entry point whose slot is blank.

#### Returns

`BlankVerifierKeySlotError`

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

The entry point whose slot is blank.

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_BLANK_VERIFIER_KEY_SLOT"` = `CONTRACTS_ERROR_CODES.BLANK_VERIFIER_KEY_SLOT`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)
