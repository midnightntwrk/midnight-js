# Midnight.js

[![CI](https://github.com/midnightntwrk/midnight-js/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/midnightntwrk/midnight-js/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](http://www.apache.org/licenses/LICENSE-2.0)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-green?logo=node.js&logoColor=white)](https://nodejs.org/)
[![GitHub Release](https://img.shields.io/github/v/release/midnightntwrk/midnight-js?logo=github)](https://github.com/midnightntwrk/midnight-js/releases)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/midnightntwrk/midnight-js/pulls)

TypeScript application development framework for the Midnight blockchain. Similar to [Web3.js](https://web3js.org/) for Ethereum or [polkadot.js](https://polkadot.js.org/) for Polkadot.

## Installation

```bash
yarn add @midnightntwrk/midnight-js
```

The barrel package covers contracts, types, utilities and the protocol re-exports, through the subpaths `@midnightntwrk/midnight-js/contracts`, `/types`, `/utils`, `/protocol/v9` and `/protocol/v10`. Providers are separate packages. Add the ones you use, for example those in the Quick Start below:

```bash
yarn add @midnightntwrk/midnight-js-level-private-state-provider \
  @midnightntwrk/midnight-js-indexer-public-data-provider \
  @midnightntwrk/midnight-js-http-client-proof-provider \
  @midnightntwrk/midnight-js-fetch-zk-config-provider
```

## Quick Start

This example deploys a ledger 9 contract on a ledger 9 network. See [Ledger eras](#ledger-eras) for other targets.

```typescript
import { deployContract } from '@midnightntwrk/midnight-js/contracts';
import { createLedger9MidnightProvider, createLedger9WalletProvider } from '@midnightntwrk/midnight-js/types';
import { createMidnightProviders } from '@midnightntwrk/midnight-js/utils';
import { levelPrivateStateProvider } from '@midnightntwrk/midnight-js-level-private-state-provider';
import { indexerPublicDataProvider } from '@midnightntwrk/midnight-js-indexer-public-data-provider';
import { httpClientProofProvider } from '@midnightntwrk/midnight-js-http-client-proof-provider';
import { fetchZkConfigProvider } from '@midnightntwrk/midnight-js-fetch-zk-config-provider';

const password = process.env.PRIVATE_STATE_PASSWORD;
if (!password) {
  throw new Error('Set PRIVATE_STATE_PASSWORD');
}

const zkConfigProvider = fetchZkConfigProvider({ baseURL: 'https://artifacts.example.com' });

const providers = createMidnightProviders({
  privateStateProvider: levelPrivateStateProvider({
    privateStoragePasswordProvider: () => password,
    accountId: myWallet.getCoinPublicKey()
  }),
  publicDataProvider: indexerPublicDataProvider({
    queryURL: 'https://indexer.example.com/graphql',
    subscriptionURL: 'wss://indexer.example.com/graphql'
  }),
  zkConfigProvider,
  proofProvider: httpClientProofProvider({ url: 'https://proof-server.example.com', zkConfigProvider }),
  walletProvider: createLedger9WalletProvider(myWallet),
  midnightProvider: createLedger9MidnightProvider((tx) => myWallet.submitTx(tx)),
  config: { networkId: 'preview', ttlSeconds: 3600 }
});

// Deploy a contract
const deployed = await deployContract(providers, {
  compiledContract: myContract,
  privateStateId: 'my-state',
  initialPrivateState: { counter: 0n }
});

// Call a circuit
const result = await deployed.callTx.increment();
```

What the snippet expects from you:

- `myWallet` is your wallet integration. It implements `balanceTx`, `getCoinPublicKey` and `getEncryptionPublicKey`, and submits finalized transactions. For one built on `@midnightntwrk/wallet-sdk`, see [`MidnightWalletProvider`](testkit-js/testkit-js/src/wallet/midnight-wallet-provider.ts) in testkit-js. In a browser with a wallet extension, see [In a browser](#in-a-browser).
- `myContract` is your compiled Compact contract. See [Contracts](#contracts).
- `PRIVATE_STATE_PASSWORD` encrypts private state at rest. It needs at least 16 characters, at least 3 of uppercase, lowercase, digits and special characters, no more than 3 identical characters in a row, and no sequences such as `1234` or `abcd`.
- `createMidnightProviders` checks at start-up that every required provider and the `config` are present.

### In a browser

In a browser dApp, the user's wallet extension (for example Lace) proves, balances and submits. Build those three providers from the wallet's `ConnectedAPI` with `@midnightntwrk/midnight-js-dapp-connector-proof-provider`. Add the packages this needs:

```bash
yarn add @midnightntwrk/midnight-js-dapp-connector-proof-provider
```

```typescript
import {
  dappConnectorProofProvider,
  dappConnectorWalletProviders
} from '@midnightntwrk/midnight-js-dapp-connector-proof-provider';

const connectedAPI = await initialAPI.connect('preview');

const proofProvider = await dappConnectorProofProvider(connectedAPI, zkConfigProvider, {});
const { walletProvider, midnightProvider } = await dappConnectorWalletProviders(connectedAPI);
```

`initialAPI` is the wallet's entry in `window.midnight`. Pass the three providers to `createMidnightProviders` in place of `httpClientProofProvider`, `createLedger9WalletProvider` and `createLedger9MidnightProvider` above. The adapters support ledger 8, 9 and 10. The connected wallet must support the transaction's era. Passing `{}` uses each ledger's default cost model. The connector takes no TTL, so the wallet picks the expiry and `config.ttlSeconds` has no effect on balancing ([midnight-dapp-connector-api#102](https://github.com/midnightntwrk/midnight-dapp-connector-api/issues/102)).

### Ledger eras

`httpClientProofProvider` supports ledger 8, 9 and 10. The quick start's `createLedger9WalletProvider` and `createLedger9MidnightProvider` only handle ledger 9 transactions. For a ledger 10 head, supply wallet and submission handlers for `v10` with `createWalletProviderFromHandlers` and `createMidnightProviderFromHandlers`. A ledger 9 contract called on that head also produces a ledger 10 transaction. See the [v7 migration guide](./docs/releases/v7.0.0/migration-guide.md).

## Examples

Complete dApps live in separate repositories:

- [create-mn-app](https://github.com/midnightntwrk/create-mn-app): scaffolds a new Midnight project
- [midnight-examples](https://github.com/midnightntwrk/midnight-examples)
- [example-hello-world](https://github.com/midnightntwrk/example-hello-world), [example-bboard](https://github.com/midnightntwrk/example-bboard) and [example-battleship](https://github.com/midnightntwrk/example-battleship)

These repositories may track the latest stable release of Midnight.js rather than `main`, so their API calls can differ from the Quick Start above.

## Features

### Standard Blockchain Operations

- Creating and submitting transactions
- Interacting with wallets
- Querying block and contract state
- Subscribing to chain events

### Privacy-Preserving Utilities

- Executing smart contracts locally
- Incorporating private state into contract execution
- Persisting, querying, and updating private state
- Creating and verifying zero-knowledge proofs

## Packages

| Package | Description |
| ------- | ----------- |
| [@midnightntwrk/midnight-js](packages/midnight-js) | Barrel package for Midnight.js core framework |
| [@midnightntwrk/midnight-js-types](packages/types) | Shared types, interfaces, and provider contracts |
| [@midnightntwrk/midnight-js-contracts](packages/contracts) | Contract deployment and interaction utilities |
| [@midnightntwrk/midnight-js-dapp-connector-proof-provider](packages/dapp-connector-proof-provider) | Proof, wallet and midnight providers delegating to a DApp Connector wallet |
| [@midnightntwrk/midnight-js-indexer-public-data-provider](packages/indexer-public-data-provider) | GraphQL-based blockchain data provider |
| [@midnightntwrk/midnight-js-level-private-state-provider](packages/level-private-state-provider) | Encrypted LevelDB private state storage |
| [@midnightntwrk/midnight-js-http-client-proof-provider](packages/http-client-proof-provider) | HTTP client for proof server |
| [@midnightntwrk/midnight-js-fetch-zk-config-provider](packages/fetch-zk-config-provider) | Browser-based ZK artifact retrieval |
| [@midnightntwrk/midnight-js-node-zk-config-provider](packages/node-zk-config-provider) | Node.js filesystem-based ZK artifact retrieval |
| [@midnightntwrk/midnight-js-bundled-contract-module-provider](packages/bundled-contract-module-provider) | Resolves cross-contract callees to the contract modules bundled with the application |
| [@midnightntwrk/midnight-js-logger-provider](packages/logger-provider) | Deprecated: pass a pino instance as `loggerProvider` instead |
| [@midnightntwrk/midnight-js-compact](packages/compact) | Compact compiler manager |
| [@midnightntwrk/midnight-js-protocol](packages/protocol) | Era-named re-exports of Midnight protocol packages (`/v8`, `/v9`, `/v9/*`) |
| [@midnightntwrk/midnight-js-utils](packages/utils) | Shared utilities (network endpoints, hex, bech32m, assertions, error codes) |

## Architecture

### Deployment Diagram

![](./docs/image/deployment-diagram.png)

| Element | Package |
| ------- | ------- |
| Contracts | @midnightntwrk/midnight-js-contracts |
| PublicDataProvider | @midnightntwrk/midnight-js-indexer-public-data-provider |
| PrivateStateProvider | @midnightntwrk/midnight-js-level-private-state-provider |
| ProofProvider | @midnightntwrk/midnight-js-http-client-proof-provider or @midnightntwrk/midnight-js-dapp-connector-proof-provider |
| WalletProvider, MidnightProvider | your wallet integration, or @midnightntwrk/midnight-js-dapp-connector-proof-provider |
| ZKConfigProvider | @midnightntwrk/midnight-js-fetch-zk-config-provider |
| ContractModuleProvider | @midnightntwrk/midnight-js-bundled-contract-module-provider |
| DappConnector | @midnightntwrk/dapp-connector-api |
| Wallet | @midnightntwrk/wallet-sdk |
| Ledger | @midnightntwrk/ledger-v10 (ledger 10), @midnightntwrk/ledger-v9 (ledger 9), @midnightntwrk/ledger-v8 (ledger 8) |
| Compact Runtime | @midnightntwrk/compact-runtime-v2 (ledger 10), @midnightntwrk/compact-runtime-v1 (ledger 9) |
| Impact VM | @midnightntwrk/onchain-runtime-v5 (ledger 10), @midnightntwrk/onchain-runtime-v4 (ledger 9), @midnight-ntwrk/onchain-runtime-v3 (ledger 8) |

### Transaction Flow

![](./docs/image/call-tx-build-sequence-diagram.png)

## Providers

Midnight.js uses a provider pattern for modularity. Each provider implements an interface from `@midnightntwrk/midnight-js-types`:

```typescript
interface MidnightProviders {
  readonly privateStateProvider: PrivateStateProvider;      // Private state storage
  readonly publicDataProvider: PublicDataProvider;          // Blockchain queries
  readonly zkConfigProvider: ZKConfigProvider;              // ZK artifact retrieval
  readonly proofProvider: ProofProvider;                    // ZK proof generation
  readonly walletProvider: WalletProvider;                  // Transaction balancing
  readonly midnightProvider: MidnightProvider;              // Transaction submission
  readonly config: MidnightConfig;                          // Network ID and transaction TTL
  readonly contractModuleProvider?: ContractModuleProvider; // Cross-contract call modules
  readonly loggerProvider?: LoggerProvider;                 // Optional logging, e.g. a pino instance
}
```

## Contracts

Compiling a Compact smart contract with `compactc` produces a JavaScript file (circuit execution logic) and a TypeScript declaration file (type definitions). Midnight.js uses these to execute circuits locally and create type-safe transactions. See [Contract Compilation Details](#contract-compilation-details) for more.

## Security

The `LevelPrivateStateProvider` encrypts all private state data at rest using:

| Parameter | Value |
| --------- | ----- |
| Algorithm | AES-256-GCM |
| Key Derivation | PBKDF2-SHA256 |
| Iterations | 600,000 |
| Password Minimum | 16 characters |

## Supported runtimes

A runtime is listed as tested only when CI runs the code on it. See
[ADR 0031](docs/adr/0031-declare-runtime-support-in-tiers.md).

| Runtime | Status | What CI runs |
| --- | --- | --- |
| Node.js 24 (the `.nvmrc` version) | Tested | Unit and end-to-end tests |
| Node.js 22.12 (the minimum in `engines`) | Tested | Unit tests of `packages/*` |
| Chromium, Firefox, WebKit | Tested | Every browser entry point of the built packages loads; the ledger WebAssembly, private state storage and subscription decompression run |
| Mobile profiles of Chromium and WebKit | Emulated | The same tests with a mobile viewport, user agent and touch. Not a mobile browser |
| Anything else, including browsers on real mobile devices | Unverified | Nothing |

In a browser:

- Bundle with WebAssembly support. CI uses Vite with `vite-plugin-wasm`. See the
  [Vite and WASM guide](docs/guides/vite-wasm-resolution.md).
- The browser must provide WebAssembly, `DecompressionStream` and IndexedDB. Web Crypto is used when
  present; without it (a page not served over HTTPS) private state encryption runs in JavaScript.
- Known gap: a Bech32m coin or encryption public key fails to decode unless the dApp
  defines `globalThis.Buffer` (from the `buffer` package). The cause is in
  `@midnightntwrk/wallet-sdk-address-format` and its dependencies
  ([midnight-wallet#1000](https://github.com/midnightntwrk/midnight-wallet/issues/1000)).

`@midnightntwrk/midnight-js-compact`, `@midnightntwrk/midnight-js-node-zk-config-provider`
and `@midnightntwrk/testkit-js` are for Node.js only.

Run the browser checks locally with `yarn build:core`, `yarn playwright install chromium firefox webkit`
and `yarn test:browser-e2e`.

## Development

### Prerequisites

- [nvm](https://github.com/nvm-sh/nvm) - Node.js version management
- [direnv](https://direnv.net) (optional) - Automatically sets `COMPACTC_VERSION`, activates Node via nvm, and configures GPG signing

### Setup

```bash
# If using direnv (sets environment automatically)
direnv allow

# Install dependencies
yarn install

# Build
yarn build

# Test
yarn test

# Lint
yarn lint:fix
```

### Available Scripts

#### Build

| Script | Description |
| ------ | ----------- |
| `yarn build` | Build all packages |
| `yarn build:core` | Build everything except `testkit-*` |
| `yarn build:testkit` | Build only `testkit-*` |
| `yarn clean` | Clean all build outputs |
| `yarn clean-build` | Clean then rebuild |

#### Test

| Script | Description |
| ------ | ----------- |
| `yarn test` | Run all tests |
| `yarn test:unit` | Run unit tests (excludes testkit) |
| `yarn it` | Run integration tests |
| `yarn e2e` | Run e2e tests |
| `yarn e2e-single` | Run a single e2e test file. Set `MN_TEST_FILE` to its file name under `testkit-js/testkit-js-e2e/test/`, e.g. `MN_TEST_FILE=contracts.blocktime.it.test.ts yarn e2e-single` |

#### Lint & Check

| Script | Description |
| ------ | ----------- |
| `yarn lint` | Run ESLint |
| `yarn lint:fix` | Fix linting issues |
| `yarn check` | Type-check + lint + workspace constraints |
| `yarn check:core` | Same as `check` but excludes testkit |
| `yarn typecheck:tests` | Type-check test files |

#### Release

| Script | Description |
| ------ | ----------- |
| `yarn changelog` | Generate/update `CHANGELOG.md` |
| `yarn build:markdown-docs` | Generate API docs via TypeDoc |

### Further Reading

- **[DEVELOPMENT.md](./DEVELOPMENT.md)** - Detailed guide for working on packages, debugging, and Turborepo commands
- **[TROUBLESHOOTING.md](./TROUBLESHOOTING.md)** - Common issues and solutions
- **[Vite + WASM Resolution](./docs/guides/vite-wasm-resolution.md)** — Fixing duplicate WASM copies in Vite monorepo setups
- **[Submitting Transactions and Handling Failure](./docs/guides/submitting-transactions-and-handling-failure.md)** — Transaction phases, what is stored on each status, blocking vs non-blocking submission
- **[Handling Privacy-Sensitive Results](./docs/guides/privacy-sensitive-results.md)** — Which result members are private and what is safe to log

## Contributing

Branch off `main` for all new features. Use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>[optional scope]: <description>
```

**Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `ci`, `build`, `revert`

**Scopes:** `midnight-js`, `testkit-js`, `deps`, `deps-dev`, `config`, `release`

New functionality must include unit and integration tests (TDD — tests first). See [CONTRIBUTING.md](./CONTRIBUTING.md) for full guidelines.

### Git Hooks

- `pre-commit`: Runs lint-staged
- `commit-msg`: Validates commit message format
- `pre-push`: Runs `yarn lint` and `yarn typecheck:tests`

## Glossary

| Term | Description |
| ---- | ----------- |
| Witness | Private computation performed on the end user's device |
| Private State | State updated by witnesses, stored on user's device |
| Circuit | Smart contract function that can be executed and proven |
| ZKIR | Zero-Knowledge Intermediate Representation |
| Current era | The latest ledger supported by this build, ledger 10 (`v10`). Use `latestNetworkLedgerVersion` to check the network head |
| `Ledger8*` / `Ledger9*` / `Ledger10*` | Names bound to one ledger. They never change meaning at a fork |

## Detailed

### Design Objectives

#### Type-Safety

- Preserves contract circuit argument/return types and user-defined types (`PS`, `Witnesses`) throughout the data model
- Infers types using `infer` instead of introducing additional generic parameters
- Uses least restrictive generic constraints necessary for type safety
- Uses `any` only for truly unconstrained user-supplied types, not to fix compilation issues
- Does not require manual specification of concrete types for generic parameters in most scenarios
- Employs branded types to distinguish domain concepts sharing the same representation (e.g., `HexString` vs `string`)

#### Modularity

- Allows custom implementations of API clients via the "provider" pattern
- Collects commonly used types in `@midnightntwrk/midnight-js-types` to standardize across applications

#### Interoperability

- Runs on Node.js and in browsers; see [Supported runtimes](#supported-runtimes)
- Supports different Midnight networks (TestNet, MainNet)

#### Reusability

- Builds high-level features from low-level utility functions, exporting both
- Provides default implementation for each API client
- Places each API client in a separate package for selective installation

#### Usability

- Minimizes boilerplate required to set up a dApp
- Supplies common sense defaults to avoid application errors

### Contract Compilation Details

> This section assumes familiarity with the Compact language.

When compiling a Compact smart contract with `compactc`, the **JavaScript file** contains:

- Execution logic for each circuit in the source contract
- Logic for constructing the contract's initial state
- Utilities for converting on-chain contract state into JavaScript representation

The **TypeScript declaration file** contains:

- Type definition for the contract (`Contract`)
- Type definitions for circuits defined within the contract
- Type definition for required witnesses (`Witnesses`)
- Type definition for on-chain state (`Ledger`)

If the Compact source includes `witness` declarations, the `Witnesses` type is a non-empty object with a generic type parameter `PS` representing the private state that witnesses modify during circuit execution.

> The term _runtime_ describes the JS executable for a contract, distinct from `@midnight-ntwrk/compact-runtime` which provides utilities each executable uses.

### Architecture Details

The `Contracts` element contains utilities for creating and submitting transactions. All clients are concrete instances of provider interfaces defined in `@midnightntwrk/midnight-js-types`.

Key relationships:
- `Ledger` and `Compact Runtime` both depend on `Impact VM` (on-chain runtime)
- `Midnight.js` and `Substrate Node` both depend on `Ledger`

This allows "rehearsing" circuit calls (running Impact VM) such that execution can be replayed on the node, and creating transactions from rehearsal results that the node accepts.

### Release Process

Releases are prepared by the **Release (prepare PR)** GitHub Actions workflow
([`.github/workflows/release-prepare.yml`](./.github/workflows/release-prepare.yml)).
Trigger it manually from the Actions tab with the target `version`; it bumps versions in
all workspaces, regenerates `CHANGELOG.md`, and opens a `release/v<version>` PR. Full CI
runs on that PR and gates the merge. Merging it to `main` triggers the `publish` job in the
[CI workflow](./.github/workflows/ci.yml): once the build, unit, integration, and e2e jobs
pass, it publishes packages to npmjs as `@midnightntwrk/*` (via OIDC trusted publishing) and the
transitional `@midnight-ntwrk/*` alias to GitHub Packages,
then creates the GitHub Release (which creates the `v<version>` tag on the main merge commit). Publishing is gated on the same test run, so
no release can ship ahead of its e2e.

#### Preparing a release

1. Actions tab → **Release (prepare PR)** → **Run workflow**, from `main`.
2. Enter the `version` (e.g. `5.1.0` or `5.1.0-beta.1`).
3. Review the opened `release/v<version>` PR (version bumps + changelog), wait for CI, merge.

#### Local fallback

If CI is unavailable, `scripts/release.sh` performs the same preparation locally:

```bash
# Dry-run (default): updates files only, no git operations — review with `git diff`
./scripts/release.sh 5.1.0

# Only file changes (bump + changelog), no git — what CI runs
./scripts/release.sh 5.1.0 --files-only

# Full local release: bump + changelog + branch + commit + push
./scripts/release.sh 5.1.0 --execute

# Full local release with build and tests beforehand
./scripts/release.sh 5.1.0 --execute --with-tests
```

Prerequisites for the local path: on `main` with a clean working tree, all previous release
PRs merged, and GPG signing configured. After pushing, open a PR to `main`; merging it
publishes the release.

#### Retry a stable publish

To finish a release after its automatic publish fails, open **Actions → CI → Run workflow**,
select `main`, and enable **Publish the current main version**. The dispatch runs all release tests, then uses their results to publish under the
`npm-publish-stable` environment. Already-published package versions are skipped, and an
existing GitHub Release receives the new evidence.

Leave the option disabled to run CI without publishing.

#### What happens on merge to `main`

When the release PR is merged, the version bump on `main` triggers the `publish` job in the CI workflow. Once the build, unit, integration, and e2e jobs pass in the same run, it:

1. Extracts release notes from `CHANGELOG.md` (section `## [<VERSION>]`)
2. Validates and publishes `packages/*` with [`publish-packages.mjs`](./.github/scripts/publish-packages.mjs): `@midnightntwrk/*` to npmjs, the `@midnight-ntwrk/*` alias to GitHub Packages. Versions already published are skipped, so re-running a failed job finishes it.
3. Creates a GitHub Release with the extracted notes (creating the `v<VERSION>` tag on the merge commit)
4. Publishes `testkit-js/*` if those paths changed

## Resources

- [Midnight Network](https://midnight.network)
- [Developer Hub](https://midnight.network/developer-hub)

## Terms & License

By using this package, you agree to [Midnight's Terms and Conditions](https://midnight.network/static/terms.pdf) and [Privacy Policy](https://midnight.network/static/privacy-policy.pdf).

Licensed under [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0).
