# Migration Guide: v5.0.3 → v6.0.0

## Overview

Most dApps need three steps: a new compiler, a new runtime, and a recompile. Code changes are only
needed in the cases listed in steps 5–7.

**Estimated effort:** under an hour for the upgrade, plus maintenance transactions for contracts
already on chain whose verifier keys changed.

## Step 1: Install compactc 0.37.0

Ledger 9 contracts must be built with compactc 0.37.0. It emits compact-runtime 0.22.0.

## Step 2: Update dependencies

```bash
yarn up @midnightntwrk/midnight-js@6.0.0 @midnight-ntwrk/compact-runtime@0.22.0
```

If you depend on single packages (`@midnightntwrk/midnight-js-contracts`, ...), move all of them to
6.0.0 together.

## Step 3: Recompile ledger 9 contracts

Recompile every ledger 9 contract. Then check the runtime version in its artifacts:

```bash
grep -o '"runtime-version": *"[^"]*"' managed/<contract>/compiler/contract-info.json
# "runtime-version": "0.22.0"
```

Leave ledger 8 artifacts (runtime 0.16) as they are.

**Error if you skip this step:**

```text
EraMismatchError: reason 'unknown-artifact-runtime-version'
The artifacts declare compact-runtime 0.21.0.
```

## Step 4: Contracts already on chain

The recompile can change a circuit's verifier key. If it did, `findDeployedContract` throws
`ContractTypeError` ("Deployed verifier key differs from the local one") and lists the circuits.

For each listed circuit, replace the key with the contract's maintenance authority:

```typescript
await submitRemoveVerifierKeyTx(providers, compiledContract, contractAddress, 'deposit');
await submitInsertVerifierKeyTx(providers, compiledContract, contractAddress, 'deposit', newVerifierKey);
```

`newVerifierKey` is the `.verifier` file of the recompiled circuit. Then attach with
`findDeployedContract` as before.

## Step 5: Do not pass `privateStateId: undefined`

**Before:**

```typescript
await submitCallTx(providers, { ...options, privateStateId: config.privateStateId });
```

**After:**

```typescript
await submitCallTx(providers, {
  ...options,
  ...(config.privateStateId !== undefined ? { privateStateId: config.privateStateId } : {})
});
```

**Error if you skip this step:** `InvalidArgumentError`.

## Step 6: Remove only verifier keys that are on chain

A removal of a key the contract does not hold now fails with `ContractConfigurationError`.

## Step 7: Artifact hosts that answer 401/403

If your ZK artifacts are served behind access control, a 401/403 now throws `ZkArtifactFetchError`.
Before, it looked like a missing file. Fix the host, or catch `ZkArtifactFetchError` where you
caught `EraMismatchError('artifact-era-undeclared')`.

## Optional: replace deprecated names

| Deprecated | Replacement |
|------------|-------------|
| `new LoggerProvider(logger)` from `logger-provider` | `logger` (the pino instance itself) |
| `LogLevel`, `LoggerProvider.isLevelEnabled` | drop them |
| `RetainedLedgerEra` | `Exclude<LedgerEra, CurrentLedgerEra>` |
| `RETAINED_LEDGER_ERAS` | `LEDGER_ERAS.filter(...)`, see [API changes](./api-changes.md) |

Also pass the logger to `indexerPublicDataProvider({ ..., logger })`; `loggerProvider` does not
reach it.

## Verification Checklist

- [ ] `contract-info.json` of every ledger 9 contract says runtime `0.22.x`
- [ ] `yarn build` and TypeScript compilation pass
- [ ] Unit and integration tests pass
- [ ] `findDeployedContract` attaches to every contract already on chain

## Troubleshooting

See the table in [breaking-changes.md](./breaking-changes.md#common-migration-issues).
