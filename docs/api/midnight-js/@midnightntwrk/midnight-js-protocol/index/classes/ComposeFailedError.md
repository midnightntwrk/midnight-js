[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / ComposeFailedError

# Class: ComposeFailedError

Thrown when a transaction cannot be composed at one composition step. The
message names the entry point and renders no hex or byte dump.

## Param

**version**

The ledger era the composition was running against.

## Param

**stage**

Which composition step failed — see [ComposeStage](../type-aliases/ComposeStage.md). A
  closed union, so a consumer can `switch` on it exhaustively.

## Param

**circuitId**

The entry-point name, already decoded, or [NO\_CIRCUIT](../variables/NO_CIRCUIT.md).

## Param

**cause**

The refusing library's own failure, for the stages
  [ComposeStage](../type-aliases/ComposeStage.md) marks "cause".

## See

 - [ComposeRefusalOrder](../../documents/ComposeRefusalOrder.md)
 - [VerifierKeys](../../documents/VerifierKeys.md)

## Extends

- [`MidnightJsError`](MidnightJsError.md)

## Constructors

### Constructor

> **new ComposeFailedError**(`version`, `stage`, `circuitId`, `cause?`): `ComposeFailedError`

#### Parameters

##### version

`"v8"` \| `"v9"` \| `"v10"`

##### stage

[`ComposeStage`](../type-aliases/ComposeStage.md)

##### circuitId

`string`

##### cause?

`unknown`

#### Returns

`ComposeFailedError`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`constructor`](MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`category`](MidnightJsError.md#category)

***

### circuitId

> `readonly` **circuitId**: `string`

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_P_COMPOSE_FAILED"` = `PROTOCOL_ERROR_CODES.COMPOSE_FAILED`

#### Overrides

[`MidnightJsError`](MidnightJsError.md).[`code`](MidnightJsError.md#code)

***

### stage

> `readonly` **stage**: [`ComposeStage`](../type-aliases/ComposeStage.md)

***

### version

> `readonly` **version**: `"v8"` \| `"v9"` \| `"v10"`
