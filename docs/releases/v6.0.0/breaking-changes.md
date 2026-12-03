# Breaking Changes v6.0.0

v6.0.0 removes and renames no public name. It breaks in four places: the Compact toolchain it
accepts, and three cases that used to pass and now throw.

## 1. Compact toolchain 0.37.0 / runtime 0.22.0 (#1784)

### Reason

compact-js 6.0.0 fixes midnightntwrk/compact-js#111: 5.0.0 removed a verifier key in every operation
version, so a removal landed `FailFallible` on chain. compact-js 6.0.0 requires compact-runtime
0.22.0, which compactc 0.37.0 emits.

### Impact

The framework reads the compact-runtime version from a contract's artifacts and maps it to a ledger
era:

| Runtime | v5.0.3 | v6.0.0 |
|---------|--------|--------|
| `0.16.x` | ledger 8 | ledger 8 |
| `0.21.x` | ledger 9 | refused |
| `0.22.x` | refused | ledger 9 |

A ledger 9 contract compiled with compactc 0.36 fails at deploy, find or call with:

```text
EraMismatchError: reason 'unknown-artifact-runtime-version'
The artifacts declare compact-runtime 0.21.0.
```

Ledger 8 artifacts (runtime 0.16) are not affected.

compactc 0.37 can emit a different program for the same source, so a circuit's verifier key can
change. For a contract already on chain, `findDeployedContract` then throws `ContractTypeError`
("Deployed verifier key differs from the local one").

### Migration Steps

1. Install `compactc` 0.37.0.
2. Set `@midnight-ntwrk/compact-runtime` to `0.22.0` in your dApp.
3. Recompile every ledger 9 contract.
4. For a contract already deployed whose keys changed: replace each changed key
   (`submitRemoveVerifierKeyTx`, then `submitInsertVerifierKeyTx` with the new key), then attach
   with `findDeployedContract`.

---

## 2. Removing a verifier key the contract does not hold fails (#1784)

### Before

A maintenance update that removed the key of a circuit the contract state did not hold was accepted.

### After

It fails with `ContractConfigurationError`. The operation must actually hold a key.

### Migration Steps

Remove only keys that are on chain. Read the contract state first if you are not sure.

---

## 3. `privateStateId: undefined` is refused (#1797)

### Reason

`privateStateId: cfg.someId` with an undefined `someId` looks like a named id. A ledger 8 call ran
the circuit with no private state instead, which hid the configuration error. Ledger 9 calls,
deploy and find already refused it.

### Impact

| Entry point | v5.0.3 | v6.0.0 |
|-------------|--------|--------|
| ledger 8 `submitCallTx`, `submitCallTxAsync`, `createUnprovenCallTx`, `createLedger8UnprovenCallTx`, scoped calls | runs with no private state | `InvalidArgumentError` |
| ledger 9 `createUnprovenCallTx`, `createLedger9UnprovenCallTx` | `PrivateStateNotFoundError: ID 'undefined'` | `InvalidArgumentError` |

A present `privateStateId` key without a `privateStateProvider` throws
`IncompleteCallTxPrivateStateConfig` (checked first).

### Before

```typescript
await submitCallTx(providers, {
  compiledContract,
  contractAddress,
  circuitId: 'increment',
  privateStateId: config.privateStateId // may be undefined
});
```

### After

```typescript
await submitCallTx(providers, {
  compiledContract,
  contractAddress,
  circuitId: 'increment',
  ...(config.privateStateId !== undefined ? { privateStateId: config.privateStateId } : {})
});
```

---

## 4. ZK artifact permission errors are errors (#1785)

### Before

In `FetchZkConfigProvider`:

- 401/403 on `compiler/contract-info.json` → treated as missing → `EraMismatchError('artifact-era-undeclared')`.
- 401/403 on `compiler/contract-manifest.json` → cached as "no manifest".

### After

- Only 404 (and the HTML fallback page) means missing.
- Every other non-OK status throws `ZkArtifactFetchError`.
- A refused manifest read is not cached; the next call reads it again.

### Migration Steps

If you caught `EraMismatchError('artifact-era-undeclared')` to detect an access problem, catch
`ZkArtifactFetchError` instead. Check that your artifact host does not answer 401/403 for files it
serves.

---

## Common Migration Issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| `EraMismatchError` `'unknown-artifact-runtime-version'`, runtime 0.21 | contract built with compactc 0.36 | recompile with compactc 0.37.0 |
| `ContractTypeError` "Deployed verifier key differs from the local one" | key changed by the recompile | replace the key on chain (step 1.4) |
| `InvalidArgumentError` on a call | `privateStateId: undefined` | omit the key |
| `ZkArtifactFetchError` with status 401/403 | artifact host refuses access | fix host permissions |
