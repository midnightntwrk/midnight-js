# Fetch ZK Config Provider

ZK configuration provider that retrieves proving keys, verifier keys, and ZK intermediate representation over HTTP/HTTPS. Designed for browser environments.

## Installation

```bash
yarn add @midnightntwrk/midnight-js-fetch-zk-config-provider
```

## Quick Start

```typescript
import { FetchZkConfigProvider } from '@midnightntwrk/midnight-js-fetch-zk-config-provider';

const zkConfigProvider = new FetchZkConfigProvider('https://example.com/zk-artifacts');

const proverKey = await zkConfigProvider.getProverKey('myCircuit');
const verifierKey = await zkConfigProvider.getVerifierKey('myCircuit');
const zkir = await zkConfigProvider.getZKIR('myCircuit');
```

## Configuration

| Parameter | Required | Description                                                  |
| --------- | -------- | ------------------------------------------------------------ |
| `baseURL` | ✓        | Base URL for ZK artifact server (http:// or https://)        |
| `options` |          | `FetchZkConfigProviderOptions` (fields below). Default: `{}` |

`options` fields:

| Field                  | Default        | Description                                                                                                  |
| ---------------------- | -------------- | ------------------------------------------------------------------------------------------------------------ |
| `fetchFunc`            | `cross-fetch`  | Custom fetch function                                                                                        |
| `verify`               | `'require'`    | `'require'`, `'require-if-present'`, `'warn'` or `'off'`. `'require'` refuses a bundle with no manifest.      |
| `expectedManifestHash` |                | SHA-256 hex of `compiler/contract-manifest.json`. Pins the manifest; a missing or different manifest throws. |
| `onWarn`               | `console.warn` | Receives warnings from the `'require-if-present'` and `'warn'` modes.                                        |

The default `'require'` fails closed: every key and ZKIR read throws
`ZkArtifactIntegrityError` when the bundle has no manifest. For bundles from a
`compactc` older than 0.33, which emits no manifest, pass
`{ verify: 'require-if-present' }`.

```typescript
const zkConfigProvider = new FetchZkConfigProvider('https://example.com/zk-artifacts', {
  verify: 'require-if-present'
});
```

## API

### FetchZkConfigProvider

```typescript
class FetchZkConfigProvider<K extends string> extends ZKConfigProvider<K> {
  constructor(baseURL: string, options?: FetchZkConfigProviderOptions);

  getProverKey(circuitId: K): Promise<ProverKey>;
  getVerifierKey(circuitId: K): Promise<VerifierKey>;
  getZKIR(circuitId: K): Promise<ZKIR>;
  getArtifactRuntimeVersion(): Promise<string>;
}

type FetchZkConfigProviderOptions = ZkConfigIntegrityOptions & { readonly fetchFunc?: typeof fetch };
```

The constructor throws `InvalidProtocolSchemeError` when `baseURL` does not use
`http:` or `https:`.

### fetchZkConfigProvider

Factory for `FetchZkConfigProvider` that takes one options object.

```typescript
interface CreateFetchZkConfigProviderOptions extends FetchZkConfigProviderOptions {
  readonly baseURL: string;
}

function fetchZkConfigProvider<K extends string>(
  options: CreateFetchZkConfigProviderOptions
): FetchZkConfigProvider<K>;
```

## Directory Structure

The provider expects the following URL structure on the server:

```
{baseURL}/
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
every era. When the host answers `404` (or an HTML fallback page) for both
files and no `expectedManifestHash` is set, a contract operation is refused with
`EraMismatchError` reason `'artifact-era-undeclared'`. With a pinned hash the
missing manifest gives `ZkArtifactIntegrityError` instead, and any other non-OK
status (for example `403`) gives `ZkArtifactFetchError`. A custom
`ZKConfigProvider` must override `getArtifactRuntimeVersion()` for the same reason.

## Exports

```typescript
import {
  type CreateFetchZkConfigProviderOptions,
  FetchZkConfigProvider,
  fetchZkConfigProvider,
  type FetchZkConfigProviderOptions
} from '@midnightntwrk/midnight-js-fetch-zk-config-provider';
```

## Resources

- [Midnight Network](https://midnight.network)
- [Developer Hub](https://midnight.network/developer-hub)

## Terms & License

By using this package, you agree to [Midnight's Terms and Conditions](https://midnight.network/static/terms.pdf) and [Privacy Policy](https://midnight.network/static/privacy-policy.pdf).

Licensed under [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0).
