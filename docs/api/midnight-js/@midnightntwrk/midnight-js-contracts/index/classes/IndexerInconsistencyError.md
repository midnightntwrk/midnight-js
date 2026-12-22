[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / IndexerInconsistencyError

# Class: IndexerInconsistencyError

An error indicating that the read surface reported a network ledger version and a contract state whose eras
disagree, and that the disagreement survived a fresh read of the network's ledger version.

Unlike [NetworkVersionStateMismatchError](NetworkVersionStateMismatchError.md), the network version is confirmed, so this is a fault
in the served data that this client cannot correct: retry later, and check the indexer if it
persists. See [EraDispatch](../../documents/EraDispatch.md).

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new IndexerInconsistencyError**(`networkVersion`, `stateEra`): `IndexerInconsistencyError`

#### Parameters

##### networkVersion

`"v9"` \| `"v10"` \| `"v8"`

The ledger version the network reported, confirmed by a second read.

##### stateEra

`"v9"` \| `"v10"` \| `"v8"`

The ledger era that wrote the fetched state.

#### Returns

`IndexerInconsistencyError`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`constructor`](../../../midnight-js/index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`category`](../../../midnight-js/index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_INDEXER_INCONSISTENCY"` = `CONTRACTS_ERROR_CODES.INDEXER_INCONSISTENCY`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)

***

### networkVersion

> `readonly` **networkVersion**: `"v9"` \| `"v10"` \| `"v8"`

The ledger version the network reported, confirmed by a second read.

***

### stateEra

> `readonly` **stateEra**: `"v9"` \| `"v10"` \| `"v8"`

The ledger era that wrote the fetched state.
