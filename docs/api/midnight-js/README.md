**Midnight.js API Reference v7.0.0-rc.1**

***

# Midnight.js

TypeScript framework for building privacy-preserving dApps on the Midnight blockchain.

Midnight.js provides tools for deploying and interacting with smart contracts, managing encrypted private state, generating zero-knowledge proofs, and submitting transactions to the Midnight network.

## Architecture

Midnight.js uses a **modular provider pattern** where each capability is pluggable:

```
MidnightProviders
├── privateStateProvider   — Encrypted local state storage
├── publicDataProvider     — Blockchain data queries via GraphQL
├── zkConfigProvider       — ZK artifact retrieval (prover/verifier keys)
├── proofProvider          — Zero-knowledge proof generation
├── walletProvider         — Transaction balancing and signing
├── midnightProvider       — Transaction submission to the network
├── config                 — Network id and transaction TTL (required)
└── loggerProvider         — Optional diagnostics logging
```

## Packages

### Core

| Package | Purpose |
|---------|---------|
| `@midnightntwrk/midnight-js` | Barrel package re-exporting the framework's public API |
| `@midnightntwrk/midnight-js-types` | Shared types, interfaces, and provider contracts |
| `@midnightntwrk/midnight-js-contracts` | Contract deployment, circuit calls, and transaction submission |
| `@midnightntwrk/midnight-js-protocol` | Era-named re-exports of Midnight protocol packages (`/v8`, `/v9`, `/v9/*`) |
| `@midnightntwrk/midnight-js-utils` | Shared utilities (network endpoints, hex, bech32m, assertions, error codes) |

### Providers

| Package | Purpose |
|---------|---------|
| `@midnightntwrk/midnight-js-indexer-public-data-provider` | GraphQL-based blockchain data provider (queries and subscriptions) |
| `@midnightntwrk/midnight-js-level-private-state-provider` | AES-256-GCM encrypted persistent state storage via [LevelDB](https://github.com/Level/level) |
| `@midnightntwrk/midnight-js-http-client-proof-provider` | HTTP client for the Midnight proof server |
| `@midnightntwrk/midnight-js-dapp-connector-proof-provider` | Proof, wallet and midnight providers delegating to a DApp Connector wallet, and the network endpoints the wallet uses |
| `@midnightntwrk/midnight-js-fetch-zk-config-provider` | Browser-compatible ZK artifact provider using the [Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API) |
| `@midnightntwrk/midnight-js-node-zk-config-provider` | Node.js filesystem-based ZK artifact provider |
| `@midnightntwrk/midnight-js-logger-provider` | Deprecated: pass a [pino](https://github.com/pinojs/pino) instance as `loggerProvider` instead |

### Tooling

| Package | Purpose |
|---------|---------|
| `@midnightntwrk/midnight-js-compact` | Compact compiler manager for contract compilation |

## Quick Start

### 1. Assemble providers

```typescript
import { levelPrivateStateProvider } from '@midnightntwrk/midnight-js-level-private-state-provider';
import { indexerPublicDataProvider } from '@midnightntwrk/midnight-js-indexer-public-data-provider';
import { httpClientProofProvider } from '@midnightntwrk/midnight-js-http-client-proof-provider';
import { fetchZkConfigProvider } from '@midnightntwrk/midnight-js-fetch-zk-config-provider';

const zkConfigProvider = fetchZkConfigProvider({ baseURL: zkArtifactsUrl });

const providers: MidnightProviders = {
  privateStateProvider: levelPrivateStateProvider({
    privateStoragePasswordProvider: () => password,
    accountId: walletProvider.getCoinPublicKey(),
  }),
  publicDataProvider: indexerPublicDataProvider({ queryURL: queryUrl, subscriptionURL: subscriptionUrl }),
  zkConfigProvider,
  proofProvider: httpClientProofProvider({ url: proofServerUrl, zkConfigProvider }),
  walletProvider,    // from @midnight-ntwrk/wallet-sdk
  midnightProvider,  // from @midnight-ntwrk/wallet-sdk
  config: { networkId: 'preview', ttlSeconds: 3600 }, // network and transaction TTL
};
```

### 2. Deploy and interact with a contract

```typescript
import { deployContract, findDeployedContract } from '@midnightntwrk/midnight-js-contracts';

const deployed = await deployContract(providers, {
  compiledContract,
  privateStateId: 'my-state',
  initialPrivateState: { counter: 0n },
});

const result = await deployed.callTx.increment();
```

### 3. Query state

```typescript
import { getStates, getPublicStates } from '@midnightntwrk/midnight-js-contracts';

const states = await getStates(
  providers.publicDataProvider,
  providers.privateStateProvider,
  contractAddress,
  privateStateId
);
const publicStates = await getPublicStates(providers.publicDataProvider, contractAddress);
```

## Key Concepts

### Contract Model

| Term | Description |
|------|-------------|
| **Circuit** | Smart contract function that executes locally and generates a zero-knowledge proof |
| **Witness** | Private computation that runs on the end-user's device |
| **Private state** | User-local state updated by circuits — never stored on-chain |
| **Ledger state** | On-chain public contract state |

### ZK Artifacts

| Artifact | Role |
|----------|------|
| **Prover key** | Binary used to create zero-knowledge proofs |
| **Verifier key** | Binary used for on-chain proof verification |
| **ZKIR** | Zero-Knowledge Intermediate Representation of compiled contracts |

### Transaction Flow

```
1. Execute circuit locally  →  Unproven transaction
2. Generate ZK proofs       →  ProofProvider
3. Balance transaction       →  WalletProvider
4. Submit to network         →  MidnightProvider
5. Wait for finalization     →  PublicDataProvider
```

### Transaction Status

| Status | Meaning |
|--------|---------|
| `SucceedEntirely` | All transaction segments succeeded |
| `FailFallible` | Guaranteed portion succeeded, fallible portion failed |
| `FailEntirely` | Transaction is invalid |

## Private State Security

- **Encryption**: AES-256-GCM at rest
- **Key derivation**: PBKDF2-SHA256 (600,000 iterations)
- **Isolation**: Account-scoped storage keyed by SHA-256 hash of `accountId` (the wallet's coin public key)
- **No built-in recovery**: Production deployments require a backup strategy
