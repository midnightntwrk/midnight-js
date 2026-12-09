# Node ZK Config Provider

ZK configuration provider that reads prover keys, verifier keys, and ZK intermediate representation from the local filesystem. Designed for Node.js environments.

## Installation

```bash
yarn add @midnightntwrk/midnight-js-node-zk-config-provider
```

## Quick Start

```typescript
import { NodeZkConfigProvider } from '@midnightntwrk/midnight-js-node-zk-config-provider';

const zkConfigProvider = new NodeZkConfigProvider('/path/to/zk-artifacts');

const proverKey = await zkConfigProvider.getProverKey('myCircuit');
const verifierKey = await zkConfigProvider.getVerifierKey('myCircuit');
const zkir = await zkConfigProvider.getZKIR('myCircuit');
```

## Configuration

| Parameter          | Required | Description                                                                 |
| ------------------ | -------- | --------------------------------------------------------------------------- |
| `directory`        | ✓        | Base directory path for ZK artifact files                                   |
| `integrityOptions` |          | Integrity checks against the `compactc` manifest (see below). Default: `{}` |

`integrityOptions` fields:

| Field                  | Default         | Description                                                                                                  |
| ---------------------- | --------------- | ------------------------------------------------------------------------------------------------------------ |
| `verify`               | `'require'`     | `'require'`, `'require-if-present'`, `'warn'` or `'off'`. `'require'` refuses a bundle with no manifest.      |
| `expectedManifestHash` |                 | SHA-256 hex of `compiler/contract-manifest.json`. Pins the manifest; a missing or different manifest throws. |
| `onWarn`               | `console.warn`  | Receives warnings from the `'require-if-present'` and `'warn'` modes.                                        |

The default `'require'` fails closed: every key and ZKIR read throws
`ZkArtifactIntegrityError` when the bundle has no manifest. For bundles from a `compactc` older than 0.33,
which emits no manifest, pass `{ verify: 'require-if-present' }`.

```typescript
const zkConfigProvider = new NodeZkConfigProvider('/path/to/zk-artifacts', {
  verify: 'require-if-present'
});
```

## API

### NodeZkConfigProvider

```typescript
class NodeZkConfigProvider<K extends string> extends ZKConfigProvider<K> {
  constructor(directory: string, integrityOptions?: ZkConfigIntegrityOptions);

  getProverKey(circuitId: K): Promise<ProverKey>;
  getVerifierKey(circuitId: K): Promise<VerifierKey>;
  getZKIR(circuitId: K): Promise<ZKIR>;
  getArtifactRuntimeVersion(): Promise<string>;
}
```

### nodeZkConfigProvider

Factory for `NodeZkConfigProvider` that takes one options object.

```typescript
interface NodeZkConfigProviderOptions extends ZkConfigIntegrityOptions {
  readonly directory: string;
}

function nodeZkConfigProvider<K extends string>(options: NodeZkConfigProviderOptions): NodeZkConfigProvider<K>;
```

### nodeZkConfigRegistry

Builds a `ZKConfigRegistry` from every artifact bundle (a directory with `keys/`
and `zkir/`) found under `artifactRoot`. Use it for transactions that make
cross-contract calls. Each bundle gets a provider with the default integrity
options (`verify: 'require'`). Throws `ConfigurationError` when no bundle is found.

```typescript
function nodeZkConfigRegistry(artifactRoot: string): Promise<ZKConfigRegistry>;
```

## Directory Structure

The provider expects the following directory structure:

```
{directory}/
├── compiler/
│   ├── contract-manifest.json  # Integrity manifest (compactc 0.33 and later)
│   └── contract-info.json      # Compiler description, carries runtime-version
├── keys/
│   ├── {circuitId}.prover      # Prover key (binary)
│   └── {circuitId}.verifier    # Verifier key (binary)
└── zkir/
    └── {circuitId}.bzkir       # ZK intermediate representation (binary)
```

`compiler/` is what lets the framework establish which ledger era a contract's
artifacts belong to. The integrity manifest is preferred, because
`expectedManifestHash` pins it to a digest the application controls.
`contract-info.json` is the fallback, used when there is no manifest or the
manifest has no `runtimeVersion`. It is verified against the manifest like any
other artifact, so under the default `'require'` a bundle without a manifest is
refused with `ZkArtifactIntegrityError`; reading `contract-info.json` alone needs
`verify: 'require-if-present'`, `'warn'` or `'off'`.
Every contract operation reads the declared `runtime-version`, for contracts of
every era. When neither file declares it, this provider throws
`ZkArtifactContractInfoError`; the `contracts` package turns that into
`EraMismatchError` reason `'artifact-era-undeclared'`. With `expectedManifestHash`
set, a missing manifest throws `ZkArtifactIntegrityError` instead. A custom
`ZKConfigProvider` must override `getArtifactRuntimeVersion()` for the same reason.

## Exports

```typescript
import {
  NodeZkConfigProvider,
  nodeZkConfigProvider,
  type NodeZkConfigProviderOptions,
  nodeZkConfigRegistry
} from '@midnightntwrk/midnight-js-node-zk-config-provider';
```

## Resources

- [Midnight Network](https://midnight.network)
- [Developer Hub](https://midnight.network/developer-hub)

## Terms & License

By using this package, you agree to [Midnight's Terms and Conditions](https://midnight.network/static/terms.pdf) and [Privacy Policy](https://midnight.network/static/privacy-policy.pdf).

Licensed under [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0).
