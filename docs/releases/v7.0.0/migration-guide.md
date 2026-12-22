# Migration Guide: v6.0.0 → v7.0.0

## Overview

v7.0.0 binds **ledger 10** as the current era. `LEDGER_ERAS` becomes `['v8', 'v9', 'v10']` and
`CURRENT_LEDGER_ERA` becomes `'v10'`.

TypeScript flags missing `'v10'` cases in exhaustive era switches and missing `v10` entries
in provider tables. Even if the build passes, check your custom proving cost models
(step 5) and the recovery handlers for deployments and authority replacements (step 9).

**Estimated effort:** under an hour for a dApp that already handles two eras.

## Step 1: Update dependencies

```bash
yarn up @midnightntwrk/midnight-js@7.0.0
```

If you depend on single packages (`@midnightntwrk/midnight-js-contracts`, ...), move all of them to
7.0.0 together.

## Step 2: Handle `'v10'` wherever you switch on an era

`LedgerEra` gained a member, so an exhaustive `switch` that closes with `assertNever` stops
compiling until it has a `'v10'` arm. That is the intended signal: an era switch that silently fell
through would route a ledger 10 record into a ledger 9 path.

```ts
import { types, utils } from '@midnightntwrk/midnight-js';

declare const describeNative: (tx: types.LedgerTransaction<'Finalized', 'v10'>) => string;
declare const describeLedger9: (tx: types.LedgerTransaction<'Finalized', 'v9'>) => string;
declare const describeRetained: (tx: types.LedgerTransaction<'Finalized', 'v8'>) => string;

const summarize = (record: types.FinalizedTxRead): string => {
  switch (record.era) {
    case 'v10':
      return `native ${record.txId}: ${describeNative(record.tx)}`;
    case 'v9':
      return `ledger 9 ${record.txId}: ${describeLedger9(record.tx)}`;
    case 'v8':
      return `retained ${record.txId}: ${describeRetained(record.tx)}`;
    default:
      return utils.assertNever(record, 'summarize');
  }
};
```

### Contract handles and call results

For a `CompiledContract`, `deployContract` and `findDeployedContract` now return a union of
ledger 9 and ledger 10 handles. Narrow on `handle.era` before passing a handle to an
era-specific helper. An unscoped `handle.callTx` result also has a `'v9' | 'v10'` union.
Its `era` identifies the execution runtime. The transaction follows the network head.

For example, when a ledger 9 counter is called after the fork, `result.era` is `'v9'`
and `result.public.era` is `'v10'`. Select the decoder using the public record.

```ts
import { Transaction as Transaction9 } from '@midnightntwrk/ledger-v9';
import { Transaction as Transaction10 } from '@midnightntwrk/ledger-v10';

const result = await counter.callTx.increment();
const record = result.public;
const tx = record.era === 'v10'
  ? record.tx.deserialize({ v10: Transaction10 })
  : record.tx.deserialize({ v9: Transaction9 });
```

## Step 3: Add a `v10` handler wherever you build a provider

The per-era handler tables gained a **required** `v10` key: `createProofProviderFromHandlers`,
`createWalletProviderFromHandlers` and `createMidnightProviderFromHandlers`.

```ts
import { types } from '@midnightntwrk/midnight-js';

declare const proveOnLedger8: (unproven: Uint8Array) => Promise<Uint8Array>;
declare const proveOnLedger9: (unproven: Uint8Array) => Promise<Uint8Array>;
declare const proveOnLedger10: (unproven: Uint8Array) => Promise<Uint8Array>;

const buildProofProvider = (): types.ProofProvider =>
  types.createProofProviderFromHandlers({
    v8: (tx) => proveOnLedger8(tx.serialize()),
    v9: (tx) => proveOnLedger9(tx.serialize()),
    v10: (tx) => proveOnLedger10(tx.serialize())
  });
```

Pass `v10: undefined` to declare that your provider does **not** serve ledger 10. That is a
deliberate, checked refusal: `supportedEras` then omits `'v10'`, and a ledger 10 operation is
refused before it starts rather than failing part-way through.

```ts
import { types } from '@midnightntwrk/midnight-js';

declare const proveOnLedger8: (unproven: Uint8Array) => Promise<Uint8Array>;
declare const proveOnLedger9: (unproven: Uint8Array) => Promise<Uint8Array>;

const ledger10UnsupportedProofProvider = (): types.ProofProvider =>
  types.createProofProviderFromHandlers({
    v8: (tx) => proveOnLedger8(tx.serialize()),
    v9: (tx) => proveOnLedger9(tx.serialize()),
    v10: undefined
  });
```

## Step 4: `dappConnectorProofProvider` takes a cost model per era

**TypeScript finds this one for you.** The old call fails with
`TS2559: Type 'CostModel' has no properties in common with type 'DAppConnectorCostModels'`, shown
below. What it cannot warn is a plain-JavaScript caller: there the custom model is accepted and
silently replaced by the ledger's initial one. See
[Why this is keyed by era](#why-this-is-keyed-by-era) for why a single value could not tell the
eras apart.

### Before

```ts
import { CostModel } from '@midnightntwrk/midnight-js-protocol/v9';

const proofProvider = await dappConnectorProofProvider(
  walletConnectedAPI,
  zkConfigProvider,
  CostModel.initialCostModel()
);
```

### After

```ts
import { CostModel as CostModel9 } from '@midnightntwrk/midnight-js-protocol/v9';
import { CostModel as CostModel10 } from '@midnightntwrk/midnight-js-protocol/v10';

const proofProvider = await dappConnectorProofProvider(
  walletConnectedAPI,
  zkConfigProvider,
  { v9: CostModel9.initialCostModel(), v10: CostModel10.initialCostModel() }
);
```

Both keys are optional. An era you leave out proves with that ledger's own initial cost model, the
same default `createLedger9ProofProvider` and `createLedger10ProofProvider` apply. Ledger 8 has no
key: it proves without a cost model.

### Why this is keyed by era

Each ledger publishes its own `CostModel` class, and they are **structurally identical**. A single
parameter therefore accepted the wrong era's model with no compile error, and the mistake surfaced
only inside WASM at proving time:

```text
expected instance of CostModel
```

Naming the era at the call site is what turns that into a type error. A bare `CostModel` now fails
to compile:

```text
error TS2559: Type 'CostModel' has no properties in common with type 'DAppConnectorCostModels'.
```

## Step 5: `ProvingProvidersByEra` takes a cost model per era too

Check existing calls even if they compile. A custom ledger 9 cost model passed through
the old `costModel` field can be silently ignored.

`costModel` was a single value meaning "the current era's". When ledger 10 became current, that
value started reaching the v10 `prove` and ledger 9 reverted to its initial model, with nothing
raised. Because the two eras' `CostModel` classes are structurally identical, a ledger 9 model
passed to the old field still type-checked.

It is now keyed, for the same reason as Step 4, and an omitted era proves with that ledger's own
initial model.

### Before

```ts
createProofProviderFromProvingProviders({
  v8: undefined,
  v9: provingProvider,
  v10: undefined,
  costModel: myCostModel
});
```

### After

```ts
createProofProviderFromProvingProviders({
  v8: undefined,
  v9: provingProvider,
  v10: undefined,
  costModels: { v9: myCostModel }
});
```

A model that is not a cost model is now refused when the provider is BUILT, naming the era
(`costModels.v9 must be a CostModel object`), rather than at the first `proveTx`.

## Step 6: Era-pair refusals now name the pair that produced them

`EraMismatchError.reason` gained six members, so a refusal names the artifact era **and** the head
era that refused it, instead of reporting every mismatch as a ledger 8 / ledger 9 one:

| artifact → head | deploy | maintenance |
|---|---|---|
| v8 → v9 | `ledger8-deploy-on-ledger9-network` | `ledger8-maintenance-on-ledger9-network` |
| v8 → v10 | `ledger8-deploy-on-ledger10-network` | `ledger8-maintenance-on-ledger10-network` |
| v9 → v10 | `ledger9-deploy-on-ledger10-network` | `ledger9-maintenance-on-ledger10-network` |

An artifact newer than the head reports `ledger9-artifact-on-ledger8-network`,
`ledger10-artifact-on-ledger8-network` or `ledger10-artifact-on-ledger9-network`.

Every one of these also carries both eras on `detail`, so code that only logs the message still
learns which pair failed:

```text
Artifact era: 'v9'. Network head era: 'v10'.
```

If you match on `reason`, the three pre-existing members still mean exactly the pairs they name, so
a handler for them keeps working. Add arms for the new members where you want ledger 10 covered.

## Step 7: `httpClientProvingProvider` takes the ledger era first

Only the low-level, circuit-level provider. `httpClientProofProvider` is unchanged — it reads each
handle's own era and frames accordingly, so if that is what you use, there is nothing to do here.

### Before

```ts
const provingProvider = httpClientProvingProvider('http://localhost:6300', zkConfigProvider);
```

### After

```ts
const provingProvider = httpClientProvingProvider('v9', 'http://localhost:6300', zkConfigProvider);
```

### Why

Ledger 10 changed the proof-server wire format: it frames a preimage `midnight:proof-preimage[v2]:`
where ledger 9 uses `midnight:proof-preimage:`, and each era's payload builders refuse the other's
bytes outright. The provider previously built every payload with ledger 9's builders, which is
correct for `'v8'` and `'v9'` — those two share one framing — and fails for every ledger 10 proof:

```text
expected header tag 'midnight:proof-preimage:', got 'midnight:proof-preimage['
```

That is a raw ledger error, raised by the payload builder on the first `check` or `prove` call,
before any request reaches the proof server. It carries no midnight-js error code, so searching the
proof server's logs for it will turn up nothing.

The era is a required argument rather than an inferred one because the eras' `ProvingProvider` and
preimage types are structurally identical. Nothing at compile time can tell a ledger 9 preimage
from a ledger 10 one, so an era defaulted or guessed here would compile and then raise that same
error at the first call. Pass the era of the runtime that produced your preimages; `'v8'` and
`'v9'` are interchangeable.

## Step 8: Await ledger 9 wrapping and narrow call results

If you use the ledger 8 engine directly, await the call that creates a
ledger 9 prototype. This is the point where the engine loads ledger 9.
A missing runtime rejects with `Ledger9RuntimeMissingError`.

```typescript
const prototype = await engine.wrapKeepStateCall(options);
```

For a compiled container, `submitDeployTx` and the standalone maintenance
functions return a `v9 | v10` result. Narrow on `result.era`. When
you already have a found or deployed handle, narrow on `handle.era` before
calling `circuitMaintenanceTx` or `contractMaintenanceTx` to get that era's
maintenance result.

For unscoped `submitCallTx` and `submitCallTxAsync` with a compiled container,
narrow the result on `era` to distinguish ledger 9 and ledger 10 execution.
Use the transaction handle's own era to choose a decoder. A ledger 9 call
on a ledger 10 head has a ledger 10 transaction.

## Step 9: Handle ledger 10 recovery errors

Use `isContractRecoveryError` from `@midnightntwrk/midnight-js-contracts` to narrow
a caught error to `ContractRecoveryError` across ledgers 8, 9 and 10. A handler that
checks only ledger 9 codes misses `MIDNIGHT_JS_C_LEDGER10_UNCONFIRMED` and
`MIDNIGHT_JS_C_LEDGER10_NOT_STORED` after the fork.

If `isContractRecoveryError(error)` returns true, save `error.signingKey` and any
`error.privateState` securely. The error may hold the only copy of the key.
If `'stage' in error`, restore the missing local data starting at `error.stage`.
Otherwise, check the chain before retrying.
See [transaction recovery](../../guides/submitting-transactions-and-handling-failure.md).

## Step 10: `findDeployedContract` no longer replaces a stored signing key

`findDeployedContract` with a `signingKey` used to store that key over whatever was stored for the
contract address. It now throws `StoredSigningKeyConflictError`
(`MIDNIGHT_JS_C_STORED_SIGNING_KEY_CONFLICT`) when a different key is stored, and writes nothing.
Passing the key that is already stored is unchanged.

To keep the old behavior where the replacement is intended, pass `replaceStoredSigningKey: true`:

```typescript
await findDeployedContract(providers, {
  compiledContract,
  contractAddress,
  signingKey,
  replaceStoredSigningKey: true
});
```

A replaced key cannot be recovered. With `levelPrivateStateProvider`, stores that differ only in
`privateStateStoreName` share one signing key store: give each its own `signingKeyStoreName` to keep
their keys apart.

## Reading records of the retained eras

Ledger 9 is now a retained era. Reading one of its records is unchanged: narrow on `era` first, then
decode with your own copy of that ledger.

```ts
import { types } from '@midnightntwrk/midnight-js';
import { Transaction } from '@midnightntwrk/ledger-v9';

declare const publicDataProvider: types.PublicDataProvider;

const readIdentifiers = async (txId: string): Promise<string[]> => {
  const record = await publicDataProvider.watchForTxData(txId);
  if (record.era !== 'v9') {
    throw new Error(`Expected a ledger 9 record, got ${record.era}`);
  }
  return record.tx.deserialize({ v9: Transaction }).identifiers();
};
```

Submitting a transaction you built yourself is likewise unchanged:

```ts
import { contracts, types } from '@midnightntwrk/midnight-js';

declare const providers: types.MidnightProviders;
declare const ledgerUnprovenTx: types.LedgerTransactionTypes['v9']['Unproven'];

const submitBuiltTransaction = async (): Promise<types.FinalizedTxRead> => {
  const unprovenTx = types.LedgerTransaction.seal('v9', 'Unproven', ledgerUnprovenTx);
  return contracts.submitTx(providers, { unprovenTx });
};
```

So is reaching the unproven transaction inside a call result:

```ts
import { contracts, type ledger9Protocol, types } from '@midnightntwrk/midnight-js';
import { Transaction, type UnprovenTransaction } from '@midnightntwrk/ledger-v9';

declare const callTx: contracts.UnsubmittedCallTxData<
  contracts.Ledger9Contract,
  ledger9Protocol.Contract.ProvableCircuitId<contracts.Ledger9Contract>
>;
declare const proofProvider: types.ProofProvider;
declare const inspect: (tx: UnprovenTransaction) => void;

const proveCall = async (): Promise<types.UnboundTx> => {
  const { unprovenTx } = callTx.private;
  if (unprovenTx.era === 'v9') {
    inspect(unprovenTx.deserialize({ v9: Transaction }));
  }
  return proofProvider.proveTx(unprovenTx);
};
```

## Verification Checklist

- [ ] `yarn build` and TypeScript compilation pass — every era `switch` and handler table is complete
- [ ] `dappConnectorProofProvider` is passed `{ v9, v10 }` rather than a bare `CostModel`
- [ ] Every provider you build either serves `v10` or declares `v10: undefined` deliberately
- [ ] Every `httpClientProvingProvider` call names the era of the preimages it will be handed
- [ ] Direct callers await `engine.wrapKeepStateCall` and decode transactions using the handle's era
- [ ] Deployment and authority-replacement handlers use `isContractRecoveryError` and securely save `signingKey` and any `privateState`
- [ ] Every `findDeployedContract` call that passes a `signingKey` either expects no different stored key or passes `replaceStoredSigningKey: true`
- [ ] Unit and integration tests pass
- [ ] `findDeployedContract` attaches to every contract already on chain

## Troubleshooting

See the `MIDNIGHT_JS_C_ERA_MISMATCH` row of [TROUBLESHOOTING.md](../../../TROUBLESHOOTING.md) for
every `reason` and its remedy.
