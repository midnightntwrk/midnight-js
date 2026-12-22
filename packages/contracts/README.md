# Contracts

Utilities for deploying and interacting with Midnight smart contracts.

## Installation

```bash
yarn add @midnightntwrk/midnight-js-contracts
```

## Quick Start

```typescript
import { deployContract, findDeployedContract } from '@midnightntwrk/midnight-js-contracts';

// Deploy a new contract
const deployed = await deployContract(providers, {
  compiledContract: myContract,
  privateStateId: 'my-state',
  initialPrivateState: { counter: 0n }
});

// Call a circuit on the deployed contract
const result = await deployed.callTx.myCircuit('value'); // circuit arguments, in order

// Find an existing deployed contract
const found = await findDeployedContract(providers, {
  compiledContract: myContract,
  contractAddress: '0x...',
  privateStateId: 'my-state'
});
```

## API

### deployContract

Creates and submits a contract deployment transaction.

```typescript
const deployed = await deployContract(providers, {
  compiledContract,          // Compiled Compact contract
  privateStateId,            // ID for storing private state (optional for stateless contracts)
  initialPrivateState,       // Initial private state (optional for stateless contracts)
  signingKey                 // Contract maintenance authority key (optional, auto-generated if omitted)
});
```

Returns a `DeployedContract` with:
- `deployTxData` - Deployment transaction data
- `callTx` - Interface for calling contract circuits
- `circuitMaintenanceTx` - Interface for circuit maintenance operations
- `contractMaintenanceTx` - Interface for contract maintenance operations

### findDeployedContract

Finds an existing deployed contract by address.

```typescript
const found = await findDeployedContract(providers, {
  compiledContract,          // Compiled Compact contract
  contractAddress,           // Address of deployed contract
  privateStateId,            // ID for retrieving/storing private state (optional)
  initialPrivateState,       // Private state to store (optional, uses existing if omitted)
  signingKey,                // Maintenance authority key (optional, auto-generated on ledger 9 only)
  replaceStoredSigningKey,   // Let signingKey replace a different stored key (optional, default false)
  circuitIds                 // Circuits to check and call (optional, ledger 9 only, all if omitted)
});
```

A contract can have only some of its circuits on chain and receive the rest later through
maintenance updates. To attach to it, name the circuits you will call in `circuitIds`. Only those
are checked, and a call to any other circuit is refused. After a maintenance update adds a circuit,
find the contract again with that circuit in the list.

### Transaction Submission

```typescript
import { submitCallTx, submitDeployTx, submitTx } from '@midnightntwrk/midnight-js-contracts';

// Submit a call transaction
await submitCallTx(providers, callOptions);

// Submit a deploy transaction (routes on the contract's era, like deployContract)
await submitDeployTx(providers, deployOptions);

// Generic transaction submission. Pass a transaction handle; it carries the era
// that wrote the transaction. submitTx reads the network's current ledger version and
// accepts only a transaction of that era.
const unprovenTx = LedgerTransaction.seal('v9', 'Unproven', ledgerUnprovenTx);
const record = await submitTx(providers, { unprovenTx });

// The record's tx is a FinalizedTx handle of the record's era. Decode it with
// your own ledger copy (Transaction from @midnightntwrk/ledger-v9).
if (record.era === 'v9') {
  const finalized = record.tx.deserialize({ v9: Transaction });
}
```

`LedgerTransaction` comes from `@midnightntwrk/midnight-js-types`. A handle you
get from `createUnprovenCallTx` or `createUnprovenDeployTx`
(`result.private.unprovenTx`) is already sealed, so you pass it on as it is.

`submitTx` reads the network's current ledger version once. The transaction's era must match it:

| input | network | what happens |
|---|---|---|
| v9 | v9 | proved, balanced and submitted as v9 handles |
| v8 | v8 | proved, balanced and submitted as v8 handles |
| v8 | v9 | refused with `EraMismatchError` before proving: the v9 ledger cannot read a v8 transaction |
| v9 | v8 | refused with `EraMismatchError` before proving |

It returns `FinalizedTxRead`, tagged with the era of the block that recorded the transaction.

### Low-level functions per ledger era

The low-level functions build a transaction without submitting it, or deploy and wait. Each
unprefixed name routes on the era the contract's artifacts declare; the per-era functions serve
one era only and refuse the other with `EraMismatchError` (`reason: 'contract-era-unsupported'`).

| Router | Ledger 9 | Ledger 8 |
|---|---|---|
| `createUnprovenCallTx` | `createLedger9UnprovenCallTx` | `createLedger8UnprovenCallTx` |
| `createUnprovenCallTxFromInitialStates` | `createLedger9UnprovenCallTxFromInitialStates` | `createLedger8UnprovenCallTxFromInitialStates` |
| `createUnprovenDeployTx` | `createLedger9UnprovenDeployTx` | `createLedger8UnprovenDeployTx` |
| `createUnprovenDeployTxFromVerifierKeys` | `createLedger9UnprovenDeployTxFromVerifierKeys` | `createLedger8UnprovenDeployTxFromVerifierKeys` |
| `submitDeployTx` | `submitLedger9DeployTx` | `submitLedger8DeployTx` |

A builder stores nothing. Submit what it built with `submitTx`, and store the private state
yourself once the transaction is final:

```typescript
const built = await createUnprovenCallTx(providers, callOptions);
// After the fork a ledger 8 call builds a ledger 9 transaction; the handle says which.
const record = await submitTx(providers, { unprovenTx: built.private.unprovenTx });
if (record.status === 'SucceedEntirely') {
  await providers.privateStateProvider
    .forContract(callOptions.contractAddress)
    .set(privateStateId, built.private.nextPrivateState);
}
```

Ledger 8 differences: a ledger 8 deploy works only before the fork; a ledger 8 call joins a scoped
transaction only before the fork; `createLedger8UnprovenCallTxFromInitialStates` takes the head era as well as
the states, because the fork translates a ledger 8 contract's state into a ledger 9 one.

Both eras' `FromInitialStates` builders take the states as a read returns them. Pass
`read.contractState`, `read.zswapChainState` (ledger 9 only) and `read.ledgerParameters` as they
are; do not decode them first. Each is a serialized state that carries the `era` of the ledger that
wrote it:

```typescript
const read = await providers.publicDataProvider.queryZSwapAndContractState(contractAddress);
if (read !== null) {
  const built = await createUnprovenCallTxFromInitialStates(
    providers.zkConfigProvider,
    {
      compiledContract,
      contractAddress,
      circuitId: 'increment',
      coinPublicKey,
      initialContractState: read.contractState,
      initialZswapChainState: read.zswapChainState,
      ledgerParameters: read.ledgerParameters,
      config: providers.config
    },
    walletEncryptionPublicKey
  );
}
```

A ledger 9 call refuses a contract state the v8 ledger wrote (`EraMismatchError`, reason
`'ledger8-contract-state-unsupported'`), and v8 ledger parameters or a v8 zswap chain state, or a
value that is not a serialized state (`InvalidArgumentError`).

### Maintenance Operations

```typescript
import {
  submitInsertVerifierKeyTx,
  submitRemoveVerifierKeyTx,
  submitReplaceAuthorityTx
} from '@midnightntwrk/midnight-js-contracts';

// Remove the verifier key a circuit holds, then insert one
await submitRemoveVerifierKeyTx(providers, compiledContract, contractAddress, 'increment');
const inserted = await submitInsertVerifierKeyTx(providers, compiledContract, contractAddress, 'increment', newVk);
inserted.public.status; // every result is { era, public }

// Replace contract maintenance authority; the new key is stored once the chain records it
await submitReplaceAuthorityTx(providers, compiledContract, contractAddress)(newSigningKey);
```

All three take either era's artifact. A ledger 8 artifact maintains a contract
only before the fork and answers `{ era: 'v8', public: Ledger8FinalizedTxData }`;
after the fork it is refused with `EraMismatchError` (reason `'ledger8-maintenance-on-ledger9-network'`), and the
same function with the recompiled ledger 9 artifact maintains the migrated
contract with the same stored key.

### State Queries

```typescript
import { getPublicStates, getStates, getUnshieldedBalances } from '@midnightntwrk/midnight-js-contracts';

// Get contract states (public + private)
const states = await getStates(
  providers.publicDataProvider,
  providers.privateStateProvider,
  contractAddress,
  privateStateId
);

// Get public states only
const publicStates = await getPublicStates(providers.publicDataProvider, contractAddress);

// Get unshielded token balances
const balances = await getUnshieldedBalances(providers.publicDataProvider, contractAddress);
```

`getStates` and `getPublicStates` return the public states as bytes: each of
`contractState`, `zswapChainState` and `ledgerParameters` is a serialized state
(`SerializedContractState`, `SerializedZswapChainState`, `SerializedLedgerParameters`)
with the `era` of the ledger that wrote it. Decode one with your own
runtime — the one your contract was compiled against — so your contract's
`ledger()` accepts the result:

```typescript
import { ContractState } from '@midnight-ntwrk/compact-runtime';
import { ledger } from './managed/counter/contract/index.js';

// Throws SerializedStateDecoderMissingError if the state was written by the v8 ledger.
const counter = ledger(publicStates.contractState.deserialize({ v9: ContractState }).data);
```

A contract that may predate the fork passes a decoder per era: `v8` with the
`ContractState` of the ledger 8 runtime, `v9` with the current one. See the indexer provider's
README, "Reading a contract that may predate the fork", for a contract compiled
with the ledger 8 toolchain.

### Transaction Interfaces

```typescript
import {
  createCircuitCallTxInterface,
  createCircuitMaintenanceTxInterface,
  createContractMaintenanceTxInterface
} from '@midnightntwrk/midnight-js-contracts';
```

Each factory takes a ledger 8 or a ledger 9 contract and builds the interface for that contract's era:

```typescript
const callTx = createCircuitCallTxInterface(providers, compiledContract, contractAddress, privateStateId);
await callTx.increment();
```

### Utility Functions

```typescript
import { verifierKeysEqual, verifyContractState } from '@midnightntwrk/midnight-js-contracts';

// Compare verifier keys
const equal = verifierKeysEqual(keyA, keyB);

// Verify contract state matches expected verifier keys. It takes the state a read returns,
// of either era, and is async: a v8 state loads the ledger 8 runtime to be decoded.
const read = await providers.publicDataProvider.queryContractState(contractAddress);
if (read !== null) {
  await verifyContractState(verifierKeys, read.contractState, contractAddress);
}
```

A mismatch throws `ContractTypeError`. Its message lists the circuits; the deployed state is on
`error.contractState`, a `SerializedContractState` of either era. Decode it with your own runtime of
`error.contractState.era` to inspect it.

The deploy and found handles carry the deploy-time state the same way, in both eras:
`deployTxData.public.initialContractState` is a `SerializedContractState`. Decode it with your own
runtime, for example `deployTxData.public.initialContractState.deserialize({ v9: ContractState })`,
and use `serialize()` for the bytes.

## Providers

For cross-contract calls, type the providers as `Ledger9ContractProviders<C>` or
`Ledger10ContractProviders<C>` to match the caller's compiled artifacts. A ledger 9 contract
keeps its ledger 9 modules after the network upgrades. The
[bundled provider](../bundled-contract-module-provider/README.md#ledger-10) accepts either
runtime's module table.

`callTx`, `submitCallTx`, `submitCallTxAsync` and `createUnprovenCallTx` use the same optional
`contractModuleProvider`. On ledger 10, load the complete generated module, including its
`ledger` export. A module that cannot bind the callee's state raises `EraMismatchError` with
reason `incompatible-callee-module` and the callee's `contractAddress` before submission.

The provider set has the following members.

```typescript
type ContractProviders = {
  privateStateProvider: PrivateStateProvider;  // Private state storage
  publicDataProvider: PublicDataProvider;      // Blockchain data queries
  zkConfigProvider: ZKConfigProvider;          // ZK proving configuration
  proofProvider: ProofProvider;                // ZK proof generation
  walletProvider: WalletProvider;              // Transaction balancing
  midnightProvider: MidnightProvider;          // Transaction submission
  config: MidnightConfig;                      // Network id and transaction TTL
  contractModuleProvider?: ContractModuleProvider;  // Optional, resolves cross-contract callees
  loggerProvider?: LoggerProvider;             // Optional logging, e.g. a pino instance
};
```

## Type Names and Ledger Eras

For a raw ledger 8 contract, `FoundContract<C>` selects `Ledger8FoundContract<C>`.
Ledger 9 and ledger 10 share a compiled contract container. For that container,
narrow the result on `era` to distinguish `Ledger9FoundContract<C>` and `Ledger10FoundContract<C>`.

In generic code the contract is unknown, so name the era:

```typescript
const read = <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  data: Ledger9FinalizedCallTxData<C, PCK>
) => data.public;
```

To accept a call of any contract in either era, use `AnyFinalizedCallTxData`
or `AnySubmittedCallTx`. Their `result` and `nextPrivateState` are `unknown`;
narrow on `era` or with `isLedger8Result`:

```typescript
const onCall = (result: AnyFinalizedCallTxData) =>
  isLedger8Result(result) ? result.public.txId : result.public.logEvents;
```

A flat name with no contract parameter is the union of every era:
`FinalizedMaintenanceTxData`, `AnyContract`. For a handle, name both contracts: `FoundContract<MyContract | MyLedger8Contract>`.

## Exports

```typescript
import {
  // Deployment
  deployContract,
  DeployContractOptions,
  DeployedContract,

  // Finding contracts
  findDeployedContract,
  FindDeployedContractOptions,
  FoundContract,

  // Transaction submission
  submitCallTx,
  submitDeployTx,
  submitTx,
  submitInsertVerifierKeyTx,
  submitRemoveVerifierKeyTx,
  submitReplaceAuthorityTx,

  // State queries
  getStates,
  getPublicStates,
  getUnshieldedBalances,

  // Transaction interfaces
  createCircuitCallTxInterface,
  createCircuitMaintenanceTxInterface,
  createContractMaintenanceTxInterface,
  CircuitCallTxInterface,
  Ledger9CircuitMaintenanceTxInterface,
  Ledger9ContractMaintenanceTxInterface,

  // Utilities
  verifierKeysEqual,
  verifyContractState,

  // Types
  ContractProviders,
  Ledger9CallOptions,
  Ledger9CallResult,
  FinalizedDeployTxData,
  UnsubmittedCallTxData,
  Ledger9UnsubmittedDeployTxData,

  // Errors
  ContractTypeError,
  EraInvariantViolationError,
  TxFailedError
} from '@midnightntwrk/midnight-js-contracts';
```

## Handling Errors

One class covers one fault. A field on it says which case it was.

```typescript
import { EraMismatchError, TxFailedError } from '@midnightntwrk/midnight-js-contracts';

try {
  await submitCallTx(providers, options);
} catch (error) {
  if (error instanceof TxFailedError) {
    // error.operation is 'call', 'deploy', 'insert-verifier-key', 'remove-verifier-key' or 'replace-authority'.
    // error.record is what the chain recorded, in either era. The message names the status,
    // the transaction and the failed segments; read every other field from the record.
  } else if (error instanceof EraMismatchError) {
    // error.reason says which era mistake it was.
  }
  throw error;
}
```

`TxFailedError.signingKey` is set after a failed deploy or replacement, and
`TxFailedError.privateState` after a failed call or deploy. Nothing stores either. Read the chain
first, and store them only if the operation landed. Both are not enumerable, so object spread,
`JSON.stringify` and a logger that serializes the properties of an error leave them out. They do not
survive `structuredClone` either.

## Architecture Documents

The reasoning behind this package's shape lives in `docs/`, not in the source
docstrings. Each file is registered with TypeDoc through `projectDocuments`, so
it is a page in the generated API reference and `@see {@link Title}` in a
docstring resolves to it.

| Document | What it explains |
|---|---|
| [Overload typing](./docs/overload-typing.md) | Why the ledger 8 contract types are hand-written, what discriminates the two toolchain eras, how openness is expressed without `any`, and why overload order is load-bearing |
| [Era dispatch](./docs/era-dispatch.md) | How an operation's pipeline era and the network's ledger version are each established, why the artifact check is structural rather than branded, and which pairings may run |
| [Verification path](./docs/verification-path.md) | What the pre-proving verifier-key check buys, and why routing on key generation is unavailable rather than unimplemented |
| [Keep-state pipeline](./docs/keep-state-pipeline.md) | The order one ledger 8 operation runs in, the two composition paths, per-recipient shielded encryption, provider-failure sanitization, and why a ledger 8 deploy is refused |
| [Fork crossed during an operation](./docs/stale-head-remediation.md) | How a submit rejection is told apart from a fork crossing, the two-step remediation it carries, and which scope a contract-scoped transaction runs on each side of the fork |
| [Breadcrumbs](./docs/breadcrumbs.md) | Which era decisions reach the log and which deliberately do not, the four network version readings and their provenance, the privacy rule, and the one fault that is swallowed |
| [Private state pairing](./docs/private-state-pairing.md) | When deploy, find and call refuse a half-given private state id and initial private state, and why a property counts as given even when its value is `undefined` |
| [Cross-contract offers](./docs/cross-contract-offers.md) | How the coin offers of a transaction are built from every call in a cross-contract call tree |
| [Error taxonomy](./docs/error-taxonomy.md) | Which class to catch across both eras, how the ledger 8 names are used, the code every class registers, the four refusals that fire before a caller pays, and the after-submission region the signing key rides through |

Docstrings in `src/` carry the API contract: what a symbol does, its
parameters, what it returns and what it throws. Anything that answers "why is
it built this way" belongs in a document above, stated once.

## Resources

- [Midnight Network](https://midnight.network)
- [Developer Hub](https://midnight.network/developer-hub)

## Terms & License

By using this package, you agree to [Midnight's Terms and Conditions](https://midnight.network/static/terms.pdf) and [Privacy Policy](https://midnight.network/static/privacy-policy.pdf).

Licensed under [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0).
