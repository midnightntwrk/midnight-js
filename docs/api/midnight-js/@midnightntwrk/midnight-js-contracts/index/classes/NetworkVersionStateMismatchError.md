[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / NetworkVersionStateMismatchError

# Class: NetworkVersionStateMismatchError

An error indicating that the contract state this operation fetched was written by a newer ledger era than the
ledger version it read from the network, and that a fresh read of the network's ledger version, no longer older
than the state, confirms the first reading was the stale half.

The two are read at separate moments, so during the fork window an operation can start from a
network version reading that is already behind the state it goes on to fetch.

The message deliberately does NOT claim which of the two readings moved: the check establishes
that they disagree and that a fresh read is no longer older than the state, never a direction. Do not add
one.

## See

[EraDispatch](../../documents/EraDispatch.md) for the five-step check that produces this error.

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new NetworkVersionStateMismatchError**(`networkVersion`, `stateEra`): `NetworkVersionStateMismatchError`

#### Parameters

##### networkVersion

`"v9"` \| `"v8"`

The ledger version the network reported when the operation started.

##### stateEra

`"v9"` \| `"v8"`

The ledger era that wrote the fetched state.

#### Returns

`NetworkVersionStateMismatchError`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`constructor`](../../../midnight-js/index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`category`](../../../midnight-js/index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_NETWORK_VERSION_STATE_MISMATCH"` = `CONTRACTS_ERROR_CODES.NETWORK_VERSION_STATE_MISMATCH`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)

***

### networkVersion

> `readonly` **networkVersion**: `"v9"` \| `"v8"`

The ledger version the network reported when the operation started.

***

### stateEra

> `readonly` **stateEra**: `"v9"` \| `"v8"`

The ledger era that wrote the fetched state.
