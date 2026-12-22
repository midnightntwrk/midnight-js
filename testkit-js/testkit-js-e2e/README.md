# E2E Testing Strategy & Guidelines

End-to-End testing strategy for Midnight.JS applications, covering complete blockchain workflows and system interactions.

## Table of Contents

1. [Overview](#overview)
2. [Test Architecture](#test-architecture)
3. [Environment Configuration](#environment-configuration)
4. [Writing E2E Tests](#writing-e2e-tests)
5. [Test Execution](#test-execution)
6. [Debugging](#debugging)

---

## Overview

### What We Test

E2E tests validate complete user workflows across the blockchain stack:

- **Smart Contract Lifecycles**: Deployment, circuit execution, state management
- **Component Integration**: Wallet ↔ Node ↔ Indexer ↔ Proof Server interactions  
- **Network Operations**: Real blockchain network interactions
- **Error Scenarios**: Invalid inputs, network failures, edge cases

### Core Principles

1. **Test Real Scenarios**: Focus on actual user workflows
2. **Environment Isolation**: Clean state per test
3. **Clear Documentation**: Self-documenting tests with Given-When-Then

---

## Test Architecture

### Components

```
Test Environment Manager
├── Local (Docker Compose)
├── Remote (Devnet/Testnet) 
└── Custom (Environment Variables)

Infrastructure Components
├── Wallet Management
├── Proof Server Container
├── Node/Indexer/Faucet Clients
└── Contract Testing Framework
```

### Test Categories

#### 1. **Contract Tests**
- Contract deployment and validation
- Circuit execution
- State consistency (private and public)
- Transaction lifecycle

#### 2. **Infrastructure Tests** 
- Proof server integration
- Component communication
- Network reliability
- State synchronization

#### 3. **Error Handling Tests**
- Invalid input validation
- Network failure recovery
- Timeout scenarios
- Edge case handling

---

## Environment Configuration

> **Two independent axes.** Don't conflate them:
> - `MN_TEST_ENVIRONMENT` — **where** tests run (`undeployed` local stack, or a live network: `qanet` / `preview` / `preprod` / `env-var-remote`). Matching ignores case; any other value silently selects the local stack.
> - `TESTKIT_DOCKER_ENV` — **which docker image versions** the local stack uses (`qanet` / `preview` / `preprod` / `mainnet` / `devnet` / `v8era`). The image-version sets `mainnet`, `devnet` and `v8era` exist only as version bundles; the test framework does not run against live mainnet or devnet.

### Environment Types

| Environment | Use Case | Infrastructure | Limitations |
|-------------|----------|----------------|-------------|
| `undeployed` (default) | Development | Local Docker Compose stack | 4 wallets max |
| `qanet` | Integration | Live QA network | Network dependent |
| `preview` | Integration | Live preview network | Network dependent |
| `preprod` | Integration | Live preprod network | Network dependent |
| `env-var-remote` | Custom | User-defined endpoints | Requires `MN_TEST_INDEXER` / `MN_TEST_INDEXER_WS` / `MN_TEST_NODE` / `MN_TEST_NODE_WS` / `MN_TEST_NETWORK_ID` |

### Environment Variables

```bash
# Primary Configuration
MN_TEST_ENVIRONMENT=undeployed|qanet|preview|preprod|env-var-remote
MN_TEST_WALLET_SEED="<hex-seed>[,<hex-seed>...]"   # optional; remote environments only, the local stack uses its genesis seeds

# Custom Environment (when env-var-remote)
# Required
MN_TEST_NETWORK_ID="custom-network-id"
MN_TEST_INDEXER="https://custom-indexer:3085/api/"
MN_TEST_INDEXER_WS="wss://custom-indexer:3085/ws/"
MN_TEST_NODE="https://custom-node:3086"
MN_TEST_NODE_WS="wss://custom-node:3086"
# Optional
MN_TEST_FAUCET="https://custom-faucet:3087"
MN_TEST_WALLET_NETWORK_ID="preview"   # network id given to the wallet (undeployed, preview, preprod, qanet, ...); not checked at startup
```

`MN_TEST_WALLET_SEED` is a comma-separated list of hex master seeds, not a seed phrase.

### Docker image versions

`compose.yml` and `proof-server.yml` resolve their image tags from env vars sourced from `testkit-js/env/<TESTKIT_DOCKER_ENV>.env`:

```bash
TESTKIT_DOCKER_ENV     # qanet|preview|preprod|mainnet|devnet|v8era (default: devnet)
PROOF_SERVER_VERSION   # proof-server image tag
INDEXER_VERSION        # indexer-standalone image tag
MIDNIGHT_NODE_VERSION  # midnight-node image tag
```

With direnv these are exported automatically. To switch envs: `export TESTKIT_DOCKER_ENV=qanet && direnv reload`. See [DEVELOPMENT.md](../../DEVELOPMENT.md#testkit-environment-selection) for details.

### Usage Examples

```bash
# Local development
yarn e2e

# Live network integration (preview / preprod / qanet)
MN_TEST_ENVIRONMENT=preview yarn e2e

# Custom environment
MN_TEST_ENVIRONMENT=env-var-remote \
MN_TEST_NETWORK_ID="custom-network-id" \
MN_TEST_WALLET_NETWORK_ID="custom-network-id" \
MN_TEST_INDEXER="https://custom-indexer/api/v4/graphql" \
MN_TEST_INDEXER_WS="wss://custom-indexer/api/v4/graphql/ws" \
MN_TEST_NODE="https://custom-node" \
MN_TEST_NODE_WS="wss://custom-node" \
yarn e2e
```

### Ledger 8 (pre-fork) tests

A file named `*.v8era.it.test.ts` is excluded from the default matrix and run by
its own CI lane against `testkit-js/env/v8era.env` — node 2.1.101 on a genesis
written by node 1.0.1, indexer 4.4.101, proof server 8.1.3, which is a real
ledger-v8 network.

Only CI excludes these files. `yarn e2e` runs every file, so on the default
`devnet` images the `*.v8era.*` files fail by design. To run one locally, load
the `v8era` image set and run the file on its own:

```bash
export TESTKIT_DOCKER_ENV=v8era && direnv reload   # or: set -a; . ../env/v8era.env; set +a
MN_TEST_FILE=deploy.v8era.it.test.ts yarn e2e-single
```

Contracts for those tests are **ledger 8 twins**: the same `.compact` sources,
compiled with `compactc` 0.31.1 so the framework routes them to the ledger 8
pipeline. They are committed under `src/contract/compiled-ledger8/`, apart from
the current-era artifacts.

```bash
yarn compact-ledger8   # rebuild the twins (committed, so rarely needed)
```

Which contracts earn a twin, why the directory is separate, why the emitted
runtime import is rewritten, and which `ledger-v8` instance the wallet provider uses:
`docs/architecture/ledger8-coverage.md`.

### Ledger 10 tests

A file named `*.v10era.it.test.ts` is likewise excluded from the default matrix and run by
its own CI lane against `testkit-js/env/ledger10.env`: node 3.0.0-beta.1, indexer 4.5.0-rc.0
and proof server 10.0.0-rc.1, a chain born on the ledger-v10 runtime. That image set runs
`testkit-js/compose-ledger10.yml`, which it names through `TESTKIT_COMPOSE_FILE`, because
indexer 4.5 is a different image with different settings.

```bash
export TESTKIT_DOCKER_ENV=ledger10 && direnv reload   # or: set -a; . ../env/ledger10.env; set +a
MN_TEST_FILE=contracts.v10era.it.test.ts yarn e2e-single
```

Contracts for those tests are compiled with the current `compactc` and its
`--feature-ledger-10` flag, and committed under `src/contract/compiled-ledger10/`.
`yarn compact` rebuilds them with the rest; `yarn compact-ledger10` rebuilds them alone.

`contracts.verify-proof.v10era.it.test.ts` covers recursive proof verification: the circuit in
`src/contract/verify-proof.compact` verifies an inner proof with `verifyProof`. The inner proof
and its verifier key are fixtures in `src/contract/inner-proofs/`, copied from compact-js. The
key is compiled into the contract, so replacing either file means recompiling it.

---

## Writing E2E Tests

### Test Template

```typescript
import { createLogger, getTestEnvironment, initializeMidnightProviders } from '@midnightntwrk/testkit-js';

const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `feature_${new Date().toISOString()}.log`)
);

describe('Feature Name', () => {
  let testEnvironment: TestEnvironment;
  let environmentConfiguration: EnvironmentConfiguration;
  let wallet: MidnightWalletProvider;
  let providers: YourProviders;

  beforeEach(() => {
    logger.info(`Running test=${expect.getState().currentTestName}`);
  });

  beforeAll(async () => {
    testEnvironment = getTestEnvironment(logger);
    environmentConfiguration = await testEnvironment.start();
    wallet = await testEnvironment.getMidnightWalletProvider();
    providers = initializeMidnightProviders(wallet, environmentConfiguration, configuration);
  });

  afterAll(async () => {
    await testEnvironment.shutdown();
  });

  /**
   * Test documentation with Given-When-Then structure
   *
   * @given Initial system state and preconditions
   * @when Action or operation being tested
   * @then Expected outcome and validation criteria
   */
  it('should perform expected behavior', async () => {
    // Arrange
    const initialState = await getInitialState();
    
    // Act
    const result = await performOperation();
    
    // Assert
    expect(result).toBeDefined();
    await expectSuccessfulOperation(result);
  });
});
```

### Best Practices

#### Test Documentation
```typescript
/**
 * @given Deployed contract with initial state
 * @when Executing increment circuit
 * @then Should update both ledger and private state
 */
it('should execute increment circuit', async () => {
  // Implementation
});
```

#### Error Testing
```typescript
await expect(invalidOperation()).rejects.toThrow('Expected error message');
```

#### State Validation
```typescript
const stateBefore = await getContractState();
await performOperation();
const stateAfter = await getContractState();
expect(stateAfter.value).toEqual(stateBefore.value + 1);
```

#### Annotations
- Gherkin comments - Clear test intent documentation

---

## Test Execution

### Commands

```bash
yarn e2e              # Run all E2E tests locally
yarn e2e-debug        # Run with debug output  
yarn e2e-single       # Run single test file (requires MN_TEST_FILE environment variable)
```

`MN_TEST_FILE` is a file name relative to `test/`, for example
`MN_TEST_FILE=contracts.blocktime.it.test.ts yarn e2e-single`.

### Configuration

#### Timeouts
`vitest.config.ts` sets `testTimeout` and `hookTimeout` to 5 minutes. `vite.setup.mjs`
then sets `testTimeout` to 3 minutes when `MN_TEST_ENVIRONMENT` is unset, empty or exactly `undeployed`,
and to 10 minutes for any other value.
`hookTimeout` stays at 5 minutes.

```typescript
// A longer timeout for one test
const SLOW_TEST_TIMEOUT = 15 * 60_000;
it('long operation', async () => {}, SLOW_TEST_TIMEOUT);
```

#### Parallel Execution
Tests run safely in parallel with:
- Isolated test environments
- Unique resource naming (`counter-private-store-${Date.now()}`)
- Proper cleanup in afterAll hooks

### Reports

Generated reports (`yarn e2e`):
- **JUnit XML**: `./reports/test-report.xml` (CI/CD integration)
- **HTML**: `./reports/html/index.html` (interactive results)
- **CTRF JSON**: `./reports/ctrf-report.json` (programmatic analysis)
- **Allure**: `./reports/allure-results/` (rich reporting with history)

`yarn e2e-single` names each report after the test file (`<name>` is the file name without
`.test.ts`) and writes no HTML report:
- `./reports/test-report-<name>.xml`
- `./reports/ctrf-report-<name>.json`
- `./reports/allure-results-<name>/`

---

## Debugging

### Logging

```typescript
// Test-specific logs
const logger = createLogger(
  path.resolve(`${process.cwd()}`, 'logs', 'tests', `feature_${new Date().toISOString()}.log`)
);

beforeEach(() => {
  logger.info(`Running test=${expect.getState().currentTestName}`);
});
```

### Debug Commands

```bash
# Enable container debugging
DEBUG='testcontainers:compose' yarn e2e
DEBUG='testcontainers:containers' yarn e2e-debug

# View logs
tail -f logs/tests/<log-file>.log   # written under testkit-js/testkit-js-e2e

# Check container status (requires PROOF_SERVER_VERSION / INDEXER_VERSION / MIDNIGHT_NODE_VERSION
# to be exported — direnv handles this; otherwise source the relevant env file first)
docker compose -f ../compose.yml ps
docker compose -f ../compose.yml logs proof-server
```

### Common Issues

#### Test Timeouts
```typescript
// Use appropriate timeouts for slow operations
it('should complete operation', async () => {
  // Implementation
}, SLOW_TEST_TIMEOUT);
```

#### Environment Setup
```bash
# Ensure Docker is running and image-version env vars are set
# (direnv exports them from testkit-js/env/<TESTKIT_DOCKER_ENV>.env; otherwise source manually)
docker compose -f ../compose.yml pull
yarn e2e
```

#### State Synchronization
```typescript
// Wait for state synchronization
await waitForFullSync(wallet);
const state = await getContractState();
expect(state).toBeDefined();
```

---

## Quick Reference

### Essential Commands
```bash
yarn e2e                    # Local E2E tests
yarn e2e-debug             # Debug output
```

### Key Environment Variables  
```bash
MN_TEST_ENVIRONMENT        # Optional network id: undeployed|qanet|preview|preprod|env-var-remote
MN_TEST_WALLET_SEED        # Optional comma-separated hex master seeds (remote environments only)
```

### Test Annotations
- `@given/@when/@then` - Gherkin-style documentation
