# 0032. Load ledger 9 when wrapping a ledger 8 call

- Status: Accepted
- Date: 2026-12-18
- Related: [ADR 0004](./0004-lazy-v8-era-access-via-protocol-subpath.md), [ADR 0015](./0015-retained-era-execution-on-compact-js.md)

## Context

Only one method on `Ledger8Engine` needs ledger 9. Loading it during engine
construction makes ledger 8 execution depend on a second WASM bundle. A
failure there also looks like a failure to load the ledger 8 engine.

## Decision

`Ledger8Engine.wrapKeepStateCall` returns a promise. It calls
`loadLedger9Protocol()` when asked to build a ledger 9 prototype. The shared
loader caches successful imports and lets callers retry failed imports.

## Consequences

- Ledger 8 execution and maintenance can run without ledger 9.
- Consumers must await the prototype and can handle `Ledger9RuntimeMissingError`
  at the call that needs ledger 9.

## Alternatives considered

Keeping the method synchronous would require loading ledger 9 for every engine
or requiring callers to preload it and manage initialization order.
