# DApp Connector Proof Provider

Providers that delegate to a DApp Connector wallet (for example Lace). Use this package when your dApp runs in a browser and the user's wallet proves, balances and submits transactions.

- `dappConnectorProofProvider` builds the `ProofProvider`.
- `dappConnectorWalletProviders` builds the `WalletProvider` and the `MidnightProvider`.
- `dappConnectorNetwork` reads the network id and the indexer and node URLs the user picked in the wallet.

All three providers serve ledger 8 and ledger 9 transactions.

## Installation

```bash
yarn add @midnightntwrk/midnight-js-dapp-connector-proof-provider \
  @midnightntwrk/midnight-js-protocol @midnightntwrk/midnight-js-types
```

## Quick Start

```typescript
import { dappConnectorProofProvider } from '@midnightntwrk/midnight-js-dapp-connector-proof-provider';
import { LedgerTransaction } from '@midnightntwrk/midnight-js-types';
import { CostModel as CostModel9, Transaction } from '@midnightntwrk/midnight-js-protocol/v9';
import { CostModel as CostModel10 } from '@midnightntwrk/midnight-js-protocol/v10';

const proofProvider = await dappConnectorProofProvider(
  walletConnectedAPI,
  zkConfigProvider,
  { v9: CostModel9.initialCostModel(), v10: CostModel10.initialCostModel() }
);

// A transaction is passed to a provider as a handle that carries its era.
// The proven handle comes back in the same era.
const unprovenTx = LedgerTransaction.seal('v9', 'Unproven', ledgerUnprovenTx);
const provenTx = await proofProvider.proveTx(unprovenTx);
const ledgerProvenTx = provenTx.deserialize({ v9: Transaction });
```

### Wallet and midnight providers

```typescript
import { dappConnectorWalletProviders } from '@midnightntwrk/midnight-js-dapp-connector-proof-provider';

const { walletProvider, midnightProvider } = await dappConnectorWalletProviders(walletConnectedAPI);
```

`walletConnectedAPI` is the `ConnectedAPI` the wallet returned from `connect`. The factory reads the shielded keys once, from `getShieldedAddresses`. `balanceTx` calls `balanceUnsealedTransaction` and `submitTx` calls `submitTransaction`.

The wallet runs its own copy of the ledger, so the transaction crosses as bytes: each handler serializes the transaction for the wallet, and `balanceTx` decodes the wallet's answer into the framework's ledger copy with `deserializeTransactionAtStage`. The era for that decode is the era of the handle you passed in, never a guess from the bytes.

**Known limit: no TTL.** The connector takes no TTL, so the `ttl` argument of `balanceTx` is not forwarded. The wallet picks the expiry, and `config.ttlSeconds` has no effect on the intents it adds. See [midnight-dapp-connector-api#102](https://github.com/midnightntwrk/midnight-dapp-connector-api/issues/102).

A wallet rejection (for example, the user declined) leaves `balanceTx` and `submitTx` unchanged, with the connector's own `code`. `deployContract` and the `callTx` functions wrap it in `ProviderFailedError`, and that copy does not keep the connector's `code`; it keeps only this framework's own codes.

These cases are refused:

- the wallet answer is not even-length hex without a `0x` prefix: `InvalidArgumentError`;
- the wallet answer is not a balanced transaction of the requested ledger: `PayloadNotATransactionError` (`MIDNIGHT_JS_P_PAYLOAD_NOT_A_TRANSACTION`);
- `submitTx` gets a transaction without an identifier: `InvalidArgumentError`. This is checked before anything is submitted.

### Network configuration

```typescript
import { dappConnectorNetwork } from '@midnightntwrk/midnight-js-dapp-connector-proof-provider';

const network = await dappConnectorNetwork(walletConnectedAPI);
```

`dappConnectorNetwork` calls `getConfiguration` and returns a `MidnightNetwork` with the wallet's `networkId`, indexer URLs and node URLs. It throws `InvalidArgumentError` when `networkId` is empty or has whitespace around it, or when a URI is not a URL of the expected scheme with a host.

## Configuration

| Parameter          | Required | Description                                                         |
| ------------------ | -------- | ------------------------------------------------------------------- |
| `api`              | ✓        | DApp Connector wallet API with proving capabilities                 |
| `zkConfigProvider` | ✓        | `ZKConfigProvider`, or `ZKConfigRegistry` for cross-contract calls  |
| `costModels`       | ✓        | Cost model per era, `{ v9?, v10? }`. An era omitted uses that ledger's initial cost model; ledger 8 proves without one |

## Architecture

This package provides two abstraction levels for wallet-delegated proof generation:

```
ProofProvider (dappConnectorProofProvider) - Transaction-level
    ↓ uses internally
ProvingProvider (dappConnectorProvingProvider) - Circuit-level
    ↓ delegates to
DApp Connector Wallet (getProvingProvider)
```

### High-Level: Transaction Proving

Use `dappConnectorProofProvider` for most use cases. It wraps the wallet's proving capabilities with a cost model to handle complete transactions.

```typescript
import { dappConnectorProofProvider } from '@midnightntwrk/midnight-js-dapp-connector-proof-provider';
import { CostModel as CostModel9 } from '@midnightntwrk/midnight-js-protocol/v9';
import { CostModel as CostModel10 } from '@midnightntwrk/midnight-js-protocol/v10';

const proofProvider = await dappConnectorProofProvider(
  walletConnectedAPI,
  zkConfigProvider,
  { v9: CostModel9.initialCostModel(), v10: CostModel10.initialCostModel() }
);

const provenTx = await proofProvider.proveTx(unprovenTx);
```

### Low-Level: Circuit Proving

Use `dappConnectorProvingProvider` for advanced scenarios requiring direct access to the wallet's proving provider without cost model integration.

```typescript
import { dappConnectorProvingProvider } from '@midnightntwrk/midnight-js-dapp-connector-proof-provider';

const provingProvider = await dappConnectorProvingProvider(
  walletConnectedAPI,
  zkConfigProvider
);
```

## API

### ProofProvider (High-Level)

```typescript
dappConnectorProofProvider<K extends string>(
  api: DAppConnectorProvingAPI,
  zkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry,
  costModels: DAppConnectorCostModels
): Promise<ProofProvider>
```

```typescript
interface DAppConnectorCostModels {
  readonly v9?: CostModel9;
  readonly v10?: CostModel10;
}
```

Creates a `ProofProvider` that delegates proving to the wallet. Cost models are keyed by era because each ledger publishes its own `CostModel` class and the two are structurally identical: a single shared parameter accepted the wrong era's model with no compile error, and the mistake surfaced only inside WASM at proving time. An era omitted proves with that ledger's own initial cost model; ledger 8 has no entry and proves without one. The wallet's proving provider is obtained once during initialization and reused for all subsequent `proveTx` calls.

Pass a `ZKConfigRegistry` to prove transactions that make cross-contract calls. `proveTx` throws `InvalidArgumentError` when `proveTxConfig.timeout` is set (including `0`).

### ProvingProvider (Low-Level)

```typescript
dappConnectorProvingProvider<K extends string>(
  api: DAppConnectorProvingAPI,
  zkConfigProvider: ZKConfigProvider<K> | ZKConfigRegistry
): Promise<ProvingProvider>
```

Obtains a `ProvingProvider` directly from the DApp Connector wallet. Extracts key material from the ZK config provider and passes it to the wallet's `getProvingProvider` method.

### Wallet and midnight providers

```typescript
dappConnectorWalletProviders(
  api: DAppConnectorWalletAPI
): Promise<{ walletProvider: WalletProvider; midnightProvider: MidnightProvider }>
```

Creates a `WalletProvider` and a `MidnightProvider` that balance and submit through the wallet. Both have `supportedEras` `['v8', 'v9']`.

### Network

```typescript
dappConnectorNetwork(api: DAppConnectorNetworkAPI): Promise<MidnightNetwork>
```

Reads the network id and endpoints from the wallet's `getConfiguration`.

### DAppConnectorNetworkAPI

```typescript
type DAppConnectorNetworkAPI = Pick<WalletConnectedAPI, 'getConfiguration'>
```

The method `dappConnectorNetwork` needs.

### DAppConnectorWalletAPI

```typescript
type DAppConnectorWalletAPI = Pick<
  WalletConnectedAPI,
  'getShieldedAddresses' | 'balanceUnsealedTransaction' | 'submitTransaction'
>
```

The methods `dappConnectorWalletProviders` needs. A test can pass an object with only these three.

### DAppConnectorProvingAPI

```typescript
type DAppConnectorProvingAPI = Pick<WalletConnectedAPI, 'getProvingProvider'>
```

Minimal interface required from the DApp Connector wallet. Only the `getProvingProvider` method is needed, allowing loose coupling to the full wallet API.

`WalletConnectedAPI` comes from `@midnightntwrk/dapp-connector-api`. The `ConnectedAPI` that the wallet's `connect` returns is `WalletConnectedAPI & HintUsage`, so you can pass it to every function in this package.

## Exports

```typescript
import {
  // High-level: Transaction proving
  dappConnectorProofProvider,

  // Low-level: Circuit proving
  dappConnectorProvingProvider,
  type DAppConnectorProvingAPI,

  // Transaction balancing and submission
  dappConnectorWalletProviders,
  type DAppConnectorWalletAPI,

  // Network configuration from the wallet
  dappConnectorNetwork,
  type DAppConnectorNetworkAPI
} from '@midnightntwrk/midnight-js-dapp-connector-proof-provider';
```

## Resources

- [Midnight Network](https://midnight.network)
- [Developer Hub](https://midnight.network/developer-hub)

## Terms & License

By using this package, you agree to [Midnight's Terms and Conditions](https://midnight.network/static/terms.pdf) and [Privacy Policy](https://midnight.network/static/privacy-policy.pdf).

Licensed under [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0).
