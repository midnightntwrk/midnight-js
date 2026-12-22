[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / IndexerInconsistencyError

# Class: IndexerInconsistencyError

An error indicating that the read surface reported a network ledger version and a contract state whose eras
disagree, and that the disagreement survived a fresh read of the network's ledger version.

Unlike [NetworkVersionStateMismatchError](NetworkVersionStateMismatchError.md), the network version is confirmed, so this is a fault
in the served data that this client cannot correct: retry later, and check the indexer if it
persists. See [EraDispatch](../../documents/EraDispatch.md).

## Extends

- [`MidnightJsError`](../../index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new IndexerInconsistencyError**(`networkVersion`, `stateEra`): `IndexerInconsistencyError`

#### Parameters

##### networkVersion

`"v8"` \| `"v9"` \| `"v10"`

The ledger version the network reported, confirmed by a second read.

##### stateEra

`"v8"` \| `"v9"` \| `"v10"`

The ledger era that wrote the fetched state.

#### Returns

`IndexerInconsistencyError`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`constructor`](../../index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`category`](../../index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_INDEXER_INCONSISTENCY"`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`code`](../../index/classes/MidnightJsError.md#code)

***

### networkVersion

> `readonly` **networkVersion**: `"v8"` \| `"v9"` \| `"v10"`

***

### stateEra

> `readonly` **stateEra**: `"v8"` \| `"v9"` \| `"v10"`
