[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / loadLedger8Engine

# Function: loadLedger8Engine()

> **loadLedger8Engine**(): `Promise`\<[`Ledger8Engine`](../interfaces/Ledger8Engine.md)\>

Loads the ledger 8 engine on the first call, never as a side effect of
importing the package root.

A failed load is not memoised: the next call retries the import.

## Returns

`Promise`\<[`Ledger8Engine`](../interfaces/Ledger8Engine.md)\>

The engine's public surface, memoised after the first successful
  load.

## Throws

Ledger8RuntimeMissingError If the `./v8/engine` chunk cannot be
  loaded. The import failure is on `cause`.

## See

 - [ModuleGraphAndLazyLoading](../../documents/ModuleGraphAndLazyLoading.md)
 - [EraBoundary](../../documents/EraBoundary.md)
