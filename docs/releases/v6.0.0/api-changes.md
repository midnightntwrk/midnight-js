# API Changes v6.0.0

## Added

| Name | Package | Kind |
|------|---------|------|
| `MidnightLogger` | `@midnightntwrk/midnight-js-types` | interface (#1778) |
| `LogMethod` | `@midnightntwrk/midnight-js-types` | type (#1778) |
| `IndexerProviderConfig.logger` | `@midnightntwrk/midnight-js-indexer-public-data-provider` | optional field, `MidnightLogger` (#1778) |
| `TxNotWellFormedError` (`MIDNIGHT_JS_C_TX_NOT_WELL_FORMED`) | `@midnightntwrk/midnight-js-contracts` | error class (#1803) |
| `TxFailedError.privateState` | `@midnightntwrk/midnight-js-contracts` | optional, non-enumerable field, `unknown` (#1806) |
| `circuitIds` in the ledger 9 `findDeployedContract` options | `@midnightntwrk/midnight-js-contracts` | optional field, `readonly Contract.ProvableCircuitId<C>[]` (#1743) |

## Removed

Nothing.

## Deprecated

Removed in the next major release.

| Name | Package | Use instead |
|------|---------|-------------|
| `RetainedLedgerEra` | `@midnightntwrk/midnight-js-protocol/version` | `Exclude<LedgerEra, CurrentLedgerEra>` |
| `RETAINED_LEDGER_ERAS` | `@midnightntwrk/midnight-js-protocol/version` | ``LEDGER_ERAS.filter((era): era is Exclude<LedgerEra, CurrentLedgerEra> => era !== CURRENT_LEDGER_ERA)`` |
| `LogLevel` | `@midnightntwrk/midnight-js-types` | nothing; the framework does not read log levels |
| `LoggerProvider.isLevelEnabled` | `@midnightntwrk/midnight-js-types` | nothing; the framework never calls it |
| `@midnightntwrk/midnight-js-logger-provider` | whole package | a pino instance, or your own object implementing the `LoggerProvider` interface from `@midnightntwrk/midnight-js-types` |

## Changed behaviour (no signature change)

### Era resolution (`@midnightntwrk/midnight-js-contracts`)

| Artifact runtime | v5.0.3 | v6.0.0 |
|------------------|--------|--------|
| `0.16.x` | ledger 8 | ledger 8 |
| `0.21.x` | ledger 9 | `EraMismatchError('unknown-artifact-runtime-version')` |
| `0.22.x` | `EraMismatchError('unknown-artifact-runtime-version')` | ledger 9 |

### Calls with `privateStateId: undefined` (`@midnightntwrk/midnight-js-contracts`)

| Entry point | v5.0.3 | v6.0.0 |
|-------------|--------|--------|
| any ledger 8 call | runs with no private state | `InvalidArgumentError` |
| ledger 9 `createUnprovenCallTx`, `createLedger9UnprovenCallTx` | `PrivateStateNotFoundError` | `InvalidArgumentError` |

### Verifier key removal (`@midnightntwrk/midnight-js-contracts`)

Removing a key the contract state does not hold: accepted in v5.0.3, `ContractConfigurationError`
in v6.0.0.

### `TxFailedError` messages (`@midnightntwrk/midnight-js-contracts`)

On `FailFallible`, deploy and maintenance messages say the deploy or update was not applied when the
record holds exactly one fallible segment, and that it may have landed otherwise (#1769, #1806). When
the operation computed a private state, the message says it is on `privateState` (#1806). Error
class and code are unchanged.

### Ledger 9 calls (`@midnightntwrk/midnight-js-contracts`)

A call the ledger would refuse throws `TxNotWellFormedError` before proving, instead of failing
later. A `ttlSeconds` above the chain's `global_ttl` is now refused before proving (#1803).

### `FetchZkConfigProvider` (`@midnightntwrk/midnight-js-fetch-zk-config-provider`)

| Answer | v5.0.3 | v6.0.0 |
|--------|--------|--------|
| 404 / HTML fallback | missing | missing |
| 401 / 403 on `contract-info.json` | missing → `EraMismatchError('artifact-era-undeclared')` | `ZkArtifactFetchError` |
| 401 / 403 on `contract-manifest.json` | cached as "no manifest" | `ZkArtifactIntegrityError` on key and ZKIR reads (none with `verify: 'off'` and no `expectedManifestHash`: the manifest is not read), `ZkArtifactFetchError` on the runtime-version read; not cached |

### `logger-provider` (`@midnightntwrk/midnight-js-logger-provider`)

Arguments are forwarded to pino as given, not as one array. Log lines get their `msg`, errors are
serialised, `redact` applies.

## Dependencies

`@midnightntwrk/midnight-js-protocol`:

- `@midnight-ntwrk/compact-runtime` `0.21.0` → `0.22.0`
- `@midnight-ntwrk/compact-js` `3.0.2` → `@midnightntwrk/compact-js` `6.1.0`
- `@midnight-ntwrk/platform-js` `3.0.0` → `@midnightntwrk/platform-js` `4.0.0`

The `midnight-js-protocol` sub-paths that re-export them (`./v9/compact-js`,
`./v9/compact-js/effect`, `./platform-js*`, ...) are unchanged.
