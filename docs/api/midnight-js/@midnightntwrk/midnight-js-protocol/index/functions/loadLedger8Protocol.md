[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / loadLedger8Protocol

# Function: loadLedger8Protocol()

> **loadLedger8Protocol**(): `Promise`\<[`__module`](https://github.com/midnightntwrk/midnight-ledger)\>

The only sanctioned runtime path to the v8 ledger era.

The v8 WASM loads on the first call and not before.

A failed load is not memoised: the rejection propagates as
[Ledger8RuntimeMissingError](../classes/Ledger8RuntimeMissingError.md) and the next call retries the import.

## Returns

`Promise`\<[`__module`](https://github.com/midnightntwrk/midnight-ledger)\>

The v8 ledger module, memoised after the first successful load.

## Throws

Ledger8RuntimeMissingError If the `./v8` chunk cannot be imported.
  The returned promise rejects with it, carrying the underlying failure on
  `cause`.

## See

 - [ModuleGraphAndLazyLoading](../../documents/ModuleGraphAndLazyLoading.md)
 - [EraBoundary](../../documents/EraBoundary.md)
