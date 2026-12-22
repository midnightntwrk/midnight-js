[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / loadLedger9Protocol

# Function: loadLedger9Protocol()

> **loadLedger9Protocol**(): `Promise`\<[`__module`](https://github.com/midnightntwrk/midnight-ledger)\>

The only sanctioned runtime path to the v9 ledger era.

The v9 WASM loads on the first call and not before — ledger 9 is a RETAINED era since ledger 10
was bound, so a consumer that only ever touches the current era never pays for it.

A failed load is not memoised: the rejection propagates as [Ledger9RuntimeMissingError](../classes/Ledger9RuntimeMissingError.md) and
the next call retries the import.

## Returns

`Promise`\<[`__module`](https://github.com/midnightntwrk/midnight-ledger)\>

The v9 ledger module, memoised after the first successful load.

## Throws

Ledger9RuntimeMissingError If the `./v9` chunk cannot be imported. The returned promise
  rejects with it, carrying the underlying failure on `cause`.

## See

 - [ModuleGraphAndLazyLoading](../../documents/ModuleGraphAndLazyLoading.md)
 - [EraBoundary](../../documents/EraBoundary.md)
