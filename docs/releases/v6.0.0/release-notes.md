# Release Notes v6.0.0

**Release Date:** TBD
**Previous Version:** v5.0.3
**Node.js Requirement:** >=22.12

v6.0.0 is a major release. It moves to the new Compact toolchain (compactc 0.37.0, compact-runtime
0.22.0, compact-js 6.1.0), so ledger 9 contracts must be recompiled. It also adds partial circuit
checks to `findDeployedContract`, checks a ledger 9 call with the ledger before proving, lets you
pass pino directly as the logger, and fixes error reporting in several places.

## Breaking Changes

### Compact toolchain 0.37.0 / runtime 0.22.0 (#1784)

| Tool | v5.0.3 | v6.0.0 |
|------|--------|--------|
| `compactc` | 0.36.1 | 0.37.0 |
| `@midnight-ntwrk/compact-runtime` | 0.21.0 | 0.22.0 |
| `@midnightntwrk/compact-js` | 3.0.2 (`@midnight-ntwrk` scope) | 6.1.0 |
| `@midnightntwrk/platform-js` | 3.0.0 (`@midnight-ntwrk` scope) | 4.0.0 |

The framework maps the runtime version in a contract's artifacts to a ledger era. Runtime 0.22 is
now ledger 9; runtime 0.21 is no longer known. A ledger 9 contract compiled with compactc 0.36 is
refused with `EraMismatchError`, reason `'unknown-artifact-runtime-version'`.

- **Before:** runtime `0.16` → ledger 8, `0.21` → ledger 9
- **After:** runtime `0.16` → ledger 8, `0.22` → ledger 9

Recompile every ledger 9 contract with compactc 0.37.0. Ledger 8 artifacts are not affected.

compactc 0.37 can emit a different program for the same source (in our tests: `deposit`), so that
circuit's verifier key changes too. `findDeployedContract` compares local and on-chain keys and
throws `ContractTypeError` ("Deployed verifier key differs from the local one") for an already
deployed contract whose keys changed. Replace those keys first (`submitRemoveVerifierKeyTx` +
`submitInsertVerifierKeyTx`, or `createCircuitMaintenanceTxInterface`), then attach with the new
build.

### Removing a verifier key the contract does not hold fails (#1784)

From compact-js 5.0.0 on, a maintenance update that removes the verifier key of a circuit the
contract state does not hold fails with `ContractConfigurationError`. Before, it was accepted
silently. In 6.0.0 the operation must actually hold a key for the removal to pass.

### `privateStateId: undefined` is refused (#1797)

A ledger 8 call took `privateStateId: undefined` (key present) as "no private state" and ran the
circuit without it. Now every call entry point, in both eras, refuses it with
`InvalidArgumentError`. On ledger 9, `createUnprovenCallTx` / `createLedger9UnprovenCallTx` failed
with a misleading `PrivateStateNotFoundError: ID 'undefined'`; they now also throw
`InvalidArgumentError`. A present key without a `privateStateProvider` throws
`IncompleteCallTxPrivateStateConfig` first.

Omitting the key still runs a call with no private state.

### ZK artifact permission errors are errors (#1785)

`FetchZkConfigProvider` treated a 401/403 on `compiler/contract-info.json` as a missing file, which
became `EraMismatchError('artifact-era-undeclared')`. A 401/403 on `contract-manifest.json` was
cached as "no manifest". Now only 404 (and the HTML fallback page) means missing. Every other
non-OK status throws `ZkArtifactFetchError`, and a refused manifest read is not cached.

## Security

### testkit-js: stop logging wallet seed material (#1763)

`MidnightWalletProvider.build()` logged the wallet master seed in plain text at INFO, and
`FluentWalletBuilder.withRandomSeed()` logged the generated seed. Both now log no seed value. The
seed is still returned in `seeds` from `build()` and `buildWithoutStarting()`.

## Features

### `findDeployedContract` checks only named circuits (#1743)

A ledger 9 contract could not be found unless every circuit had a verifier key on chain. A new
optional `circuitIds` field limits the check to the named circuits. This lets a dApp attach to a
contract that deploys some circuits now and adds the rest later through maintenance.

```typescript
const found = await findDeployedContract(providers, {
  contractAddress,
  compiledContract,
  circuitIds: ['increment']
});
await found.callTx.increment();
```

`callTx` for a circuit not in the list throws `InvalidArgumentError` before proving. An empty list
or an unknown circuit id is refused before any chain read. Without the field, nothing changes.

### A ledger 9 call is checked by the ledger before proving (#1803)

Before a ledger 9 call is proven, the ledger itself checks its unproven transaction
(`Transaction.wellFormed` with the chain's ledger parameters; balancing, proofs, signatures and size
limits are skipped). A call the ledger would refuse now fails before its proof is paid for, with the
new `TxNotWellFormedError` (`MIDNIGHT_JS_C_TX_NOT_WELL_FORMED`, category `REJECTED`). The ledger's
error is on `cause`. The check costs about 10 ms per call.

Changed behaviour: a call whose `ttlSeconds` is above the chain's `global_ttl` is now refused before
proving. Ledger 8 calls and a scope's merged transaction are not checked yet.

### Pass a pino logger directly (#1778)

- `types` adds `MidnightLogger` and `LogMethod`: `(fields: object, message: string) => void`. A pino
  instance fits `MidnightLogger` as it is.
- `indexer-public-data-provider` takes an optional `logger` in `IndexerProviderConfig`. WebSocket
  deflate warnings go there.
- A logger that throws no longer replaces the original failure in `contracts`, and no longer stops
  the indexer socket from closing.

## Bug Fixes

### `logger-provider` forwards arguments to pino correctly (#1778)

The wrapper passed all arguments to pino as one array. Log lines had no `msg`, errors were logged
as `{}`, and `redact` did not apply. It now forwards them as given and follows level changes.

### `TxFailedError` on `FailFallible`: honest outcome and the lost private state (#1769, #1806)

A `FailFallible` record keeps every guaranteed effect, and each fallible segment commits or rolls
back on its own.

- Deploy and maintenance messages say the operation was not applied only when the record holds
  exactly one fallible segment. Otherwise (several segments, or no segment map) they say it may
  have landed and ask you to read the chain. The "retry leaves two copies" warning is gone (#1769,
  #1806).
- The "store the signing key, it may be the only copy" advice now applies only to
  `Ledger8UnconfirmedError` and `Ledger8NotStoredError`, where the outcome is really unknown (#1769).
- `TxFailedError` now carries the private state the operation computed on `privateState`: the next
  private state for a call or scope, the constructor's private state for a deploy. Before, it was
  dropped, and for a call it existed nowhere else. It is hidden like `signingKey` (not in the
  message, not enumerable, not in JSON) and never stored. Read the chain, then decide whether to
  store it (#1806).

### Era read works with two installed copies of a package (#1785)

`resolveArtifactEra` used `instanceof`. An error from another installed copy of
`midnight-js-utils` or `midnight-js-types` was rethrown raw instead of mapped to an
`EraMismatchError`. It now matches on error codes. The original error stays on `cause`.

## Deprecations

Removed in the next major release:

| Name | Package | Use instead |
|------|---------|-------------|
| `RetainedLedgerEra` | `midnight-js-protocol/version` | `Exclude<LedgerEra, CurrentLedgerEra>` |
| `RETAINED_LEDGER_ERAS` | `midnight-js-protocol/version` | `LEDGER_ERAS.filter(...)`, see [API changes](./api-changes.md) |
| `LogLevel` | `midnight-js-types` | nothing; the framework does not read log levels |
| `LoggerProvider.isLevelEnabled` | `midnight-js-types` | nothing; the framework never calls it |
| `@midnightntwrk/midnight-js-logger-provider` | whole package | pass a pino instance directly |

## Refactoring

- Drop the "retained era" term; code and docs say "ledger 8" (#1672, ADR 0026). No API removed.
- Era lists in error messages are tested against the era tables (#1620). Message text unchanged.
- `compact-js` moves to the `@midnightntwrk` npm scope (#1759). The `midnight-js-protocol`
  sub-paths that re-export it are unchanged.

## Dependencies

### Runtime

| Package | v5.0.3 | v6.0.0 | Used by |
|---------|--------|--------|---------|
| `@midnight-ntwrk/compact-runtime` | `0.21.0` | `0.22.0` | `protocol` |
| `@midnight-ntwrk/compact-js` | `3.0.2` | removed | `protocol` |
| `@midnightntwrk/compact-js` | — | `6.1.0` | `protocol` |
| `@midnight-ntwrk/platform-js` | `3.0.0` | removed | `protocol` |
| `@midnightntwrk/platform-js` | — | `4.0.0` | `protocol` |
| `graphql-ws` | `^6.4.2` | `^6.4.3` | `indexer-public-data-provider` |

### Development and tooling

- `@graphql-codegen/cli` 8.0.0 and its presets (#1750); `indexer-public-data-provider` tests now run
  `graphql-codegen --check` first.
- `commit-and-tag-version` 13.3.0 (#1752), `pnpm` 12.22.0 (#1751),
  `eslint-plugin-simple-import-sort` 14.0.0 (#1753).
- Minor and patch bumps of 12 tools, among them `vitest` 5.1.1, `turbo` 2.11.13,
  `typescript-eslint` 8.73.0 (#1773).

## Tests

- Era-table and keep-state registry gaps closed with the real ledger-v8 decoder (#1762).

## Documentation

- Wallet provider examples use the current wallet API (#1765).
- Protocol design decisions moved from source comments to docs (#1770).
- Release notes for v5.0.2 and v5.0.3 (#1737, #1739).
- API documentation regenerated (#1741, #1760, #1761, #1766, #1775, #1788).

## Links

- [Breaking Changes Details](./breaking-changes.md)
- [New Features Guide](./new-features.md)
- [Migration Guide](./migration-guide.md)
- [API Changes Reference](./api-changes.md)
