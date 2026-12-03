# midnight-js v6.0.0 Release Documentation

**Release Date:** TBD
**Previous Version:** v5.0.3
**Node.js Requirement:** >=22.12
**Migration Complexity:** Medium. Recompile every ledger 9 contract with compactc 0.37.0 and move
to `@midnight-ntwrk/compact-runtime` 0.22.0. Most code needs no change.

## Quick Links

- [Release Notes](./release-notes.md): a one-page summary.
- [Breaking Changes](./breaking-changes.md): the new Compact toolchain and three behaviour changes.
- [New Features](./new-features.md): `circuitIds` in `findDeployedContract`, ledger check before
  proving, private state on `TxFailedError`, pass pino directly.
- [API Changes](./api-changes.md): added, deprecated and changed names.
- [Migration Guide](./migration-guide.md): the upgrade step by step.

## Breaking Changes (4)

1. **Compact toolchain: compactc 0.37.0, compact-runtime 0.22.0.** Ledger 9 contracts compiled
   with compactc 0.36 (runtime 0.21) are refused with
   `EraMismatchError('unknown-artifact-runtime-version')`. Recompile them (#1784).
2. **Removing a verifier key the contract does not hold fails** with `ContractConfigurationError`.
   Before, it was accepted (#1784).
3. **`privateStateId: undefined` is refused** in a ledger 8 call and in `createUnprovenCallTx` on
   ledger 9 with `InvalidArgumentError`. Before, a ledger 8 call ran with no private state (#1797).
4. **401/403 on ZK artifacts is an error, not "missing".** `FetchZkConfigProvider` throws
   `ZkArtifactFetchError` instead of reporting the file as absent (#1785).

## New Features (4)

1. `findDeployedContract` can check only the circuits you name, with `circuitIds` (#1743).
2. Pass a pino instance (or any `MidnightLogger`) directly as the logger. The indexer provider
   takes an optional `logger` (#1778).
3. A ledger 9 call is checked by the ledger before proving; a call it would refuse fails early with
   `TxNotWellFormedError` (#1803).
4. `TxFailedError` carries the private state the failed operation computed, on `privateState`
   (#1806).

## Key Fixes

- `logger-provider` sends log lines to pino correctly: messages, errors and `redact` work again (#1778).
- `TxFailedError` on `FailFallible` says a deploy or maintenance update was not applied only when
  the record proves it; otherwise it says it may have landed (#1769, #1806).
- testkit-js no longer logs the wallet seed (#1763).

## Quick Migration

1. Install `compactc` 0.37.0.
2. Update the dependencies:

   ```bash
   yarn up @midnightntwrk/midnight-js@6.0.0 @midnight-ntwrk/compact-runtime@0.22.0
   ```

3. Recompile every ledger 9 contract. Ledger 8 artifacts (runtime 0.16) stay as they are.

See [migration-guide.md](./migration-guide.md) for the details.

## Testing Checklist

- [ ] Every contract recompiled with compactc 0.37.0; `contract-info.json` says runtime `0.22.x`
- [ ] TypeScript compilation passes
- [ ] Unit and integration tests pass
- [ ] No call passes `privateStateId: undefined`
- [ ] No maintenance update removes a verifier key the contract does not hold

---

**Last Updated:** December 3, 2026
**License:** Apache-2.0
