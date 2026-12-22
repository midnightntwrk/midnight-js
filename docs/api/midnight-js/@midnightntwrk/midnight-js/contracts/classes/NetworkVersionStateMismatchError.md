[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / NetworkVersionStateMismatchError

# Class: NetworkVersionStateMismatchError

An error indicating that the contract state this operation fetched was written by a newer ledger era than the
ledger version it read from the network, and that a fresh read of the network's ledger version, no longer older
than the state, confirms the first reading was the stale half.

During the fork window an operation can start from a reading already behind the state it
fetches. Re-running the operation fixes it.

## See

[EraDispatch](../../documents/EraDispatch.md) for the check that produces this error, and why the message names no
direction.

## Extends

- [`MidnightJsError`](../../index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new NetworkVersionStateMismatchError**(`networkVersion`, `stateEra`): `NetworkVersionStateMismatchError`

#### Parameters

##### networkVersion

`"v8"` \| `"v9"` \| `"v10"`

The ledger version the network reported when the operation started.

##### stateEra

`"v8"` \| `"v9"` \| `"v10"`

The ledger era that wrote the fetched state.

#### Returns

`NetworkVersionStateMismatchError`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`constructor`](../../index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`category`](../../index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_NETWORK_VERSION_STATE_MISMATCH"`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`code`](../../index/classes/MidnightJsError.md#code)

***

### networkVersion

> `readonly` **networkVersion**: `"v8"` \| `"v9"` \| `"v10"`

***

### stateEra

> `readonly` **stateEra**: `"v8"` \| `"v9"` \| `"v10"`
