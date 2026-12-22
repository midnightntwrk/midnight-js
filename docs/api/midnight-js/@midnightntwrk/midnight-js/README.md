[**Midnight.js API Reference v7.0.0-rc.1**](../../README.md)

***

[Midnight.js API Reference](../../packages.md) / @midnightntwrk/midnight-js

# Midnight.js

Barrel package that provides a single entry point to the core components of Midnight.js. Import all core modules from one package instead of installing them individually.

## Installation

```bash
yarn add @midnightntwrk/midnight-js
```

## Quick Start

```typescript
import { contracts, types, utils } from '@midnightntwrk/midnight-js';

// providers.config carries the network id: { networkId: 'preview', ttlSeconds: 3600 }
const deployed = await contracts.deployContract(providers, {
  compiledContract: myContract,
  privateStateId: 'my-state',
  initialPrivateState: { counter: 0n }
});
```

## Modules

| Module       | Package                                  | Description                                    |
| ------------ | ---------------------------------------- | ---------------------------------------------- |
| `contracts`  | `@midnightntwrk/midnight-js-contracts`  | Contract deployment and interaction utilities   |
| `types`      | `@midnightntwrk/midnight-js-types`      | Shared types, interfaces, and provider contracts|
| `utils`      | `@midnightntwrk/midnight-js-utils`      | Hex encoding, address validation, and utilities |
| `ledger9Protocol` | `@midnightntwrk/midnight-js-protocol/v9/compact-js` (part) | Ledger 9 `CompiledContract`, `ContractExecutable` and the `Contract` type |
| `ledger10Protocol` | `@midnightntwrk/midnight-js-protocol/v10/compact-js` (part) | Ledger 10 `CompiledContract`, `ContractExecutable` and the `Contract` type |

The two protocol namespaces carry the same names. Choose the namespace for
the contract's compilation target. A ledger 9 contract still uses `ledger9Protocol`
after the network moves to ledger 10.

## Ledger Era Vocabulary

The network runs one of three ledger eras, `v8`, `v9` or `v10`. The names for
saying which era produced a payload or a record are re-exported from the barrel
directly, alongside the namespaces above:

```typescript
import {
  LEDGER_ERAS,    // ['v8', 'v9', 'v10']
  CURRENT_LEDGER_ERA, // 'v10'
  type LedgerEra, // 'v8' | 'v9' | 'v10'
  versionOfRecord,    // a record carrying protocolVersion -> LedgerEra
  latestNetworkLedgerVersion  // asks a source for the network's current ledger era -> LedgerEra
} from '@midnightntwrk/midnight-js';
```

Use `versionOfRecord` for a `protocolVersion` read off an existing record, and
`latestNetworkLedgerVersion` for the era a transaction built now would land in. Each
tags its failures with the path it was called on, so a handler can tell the two
apart.

Both refuse rather than guess. They raise `UnknownProtocolVersionError` when a
`protocolVersion` is malformed (not a non-negative integer) or is well-formed
but maps to no era this build knows. `versionOfRecord` throws;
`latestNetworkLedgerVersion` is `async`, so it rejects instead, and a rejection from
the source itself propagates unchanged.

```typescript
import {
  type ProtocolVersionUnknownReason,
  UnknownProtocolVersionError,
  versionOfRecord,
  type VersionResolutionPath
} from '@midnightntwrk/midnight-js';

// Any record carrying a raw protocolVersion -- e.g. a transaction or block
// already read from the indexer. Node major 9 is one this build has no era
// for, so this record takes the failure path.
const record = { protocolVersion: 9_000_000 };

try {
  const era = versionOfRecord(record);
  console.log(`this record was written under ledger ${era}`);
} catch (error) {
  // Anything that is not ours is not ours to interpret. Never swallow it.
  if (!(error instanceof UnknownProtocolVersionError)) {
    throw error;
  }

  const path: VersionResolutionPath = error.path;            // 'read' | 'construct'
  const reason: ProtocolVersionUnknownReason = error.reason; // 'unknown' | 'malformed'

  throw new Error(
    reason === 'unknown'
      ? `This record is from a ledger era this build does not know (${path} path). Upgrade midnight-js.`
      : `The protocolVersion handed to versionOfRecord was malformed (${path} path). Check the source record.`,
    { cause: error }
  );
}
```

Both reasons are worth handling explicitly, because the two reasons need different
responses: `'unknown'` means this framework build predates the network, and
`'malformed'` means the wrong field was wired into the resolver.

If you would rather discriminate on a stable string than on a class, every
error here also carries a `code`. `PROTOCOL_ERROR_CODES` names them and
`utils.hasErrorCode` is the guard:

```typescript
import { PROTOCOL_ERROR_CODES, utils } from '@midnightntwrk/midnight-js';

if (utils.hasErrorCode(error, PROTOCOL_ERROR_CODES.UNKNOWN_PROTOCOL_VERSION_READ)) {
  // the era of an existing record could not be resolved
}
```

### Protocol errors

The package exports these error classes so applications can inspect the
failure and its payload.

| Class | Payload | Means |
| ----- | ------- | ----- |
| `Ledger8RuntimeMissingError` | `subpath` | the ledger 8 runtime chunk could not be loaded at all |
| `Ledger9RuntimeMissingError` | `subpath` | the ledger 9 runtime could not be loaded from `/v9` |
| `ComposeFailedError` | `version`, `stage`, `circuitId` | a circuit operation is missing or under-registered |
| `ComposeOptionError` | `version`, `option` | one composition option cannot be used |
| `StateDecodeFailedError` | `version` | contract-state bytes could not be read as that era |
| `StateInconsistentError` | `version` | contract-state bytes were read as that era, but the state is internally inconsistent |
| `UnknownLedgerEraError` | `requestedVersion` | the value names an era outside `LEDGER_ERAS`, or carries no era (`requestedVersion` is `undefined`: a pre-5.0.0 provider) |
| `PayloadNotATransactionError` | none | bytes were not a transaction of the requested era and stage |
| `ContractExecutionError` | `cause`, `errors` | a circuit or constructor execution failed, usually on a Compact `assert` |

### What importing the barrel loads

The root package exports `ledger9Protocol` and `ledger10Protocol` and loads both
runtimes. Each of `/contracts`, `/types` and `/utils` also loads both on its own.
For a single executable, import `/protocol/v9` or `/protocol/v10` directly.
Importing `/contracts` alongside `/protocol/v10` still loads ledger 9.
Ledger 8 loads on demand.

## Sub-path Imports

Each module is also available as a sub-path import for tree-shaking:

```typescript
import { deployContract, findDeployedContract } from '@midnightntwrk/midnight-js/contracts';
import { type ProofProvider, type WalletProvider } from '@midnightntwrk/midnight-js/types';
import { toHex, fromHex } from '@midnightntwrk/midnight-js/utils';
import { CompiledContract } from '@midnightntwrk/midnight-js/protocol/v10';
```

## Exports

```typescript
// Namespace imports (all modules)
import { contracts, ledger9Protocol, ledger10Protocol, types, utils } from '@midnightntwrk/midnight-js';

// Ledger era vocabulary (named, not namespaced)
import { LEDGER_ERAS, type LedgerEra } from '@midnightntwrk/midnight-js';

// Sub-path imports (individual modules)
import { ... } from '@midnightntwrk/midnight-js/contracts';
import { ... } from '@midnightntwrk/midnight-js/types';
import { ... } from '@midnightntwrk/midnight-js/utils';
import { ... } from '@midnightntwrk/midnight-js/protocol/v9';
import { ... } from '@midnightntwrk/midnight-js/protocol/v10';
```

## Resources

- [Midnight Network](https://midnight.network)
- [Developer Hub](https://midnight.network/developer-hub)

## Terms & License

By using this package, you agree to [Midnight's Terms and Conditions](https://midnight.network/static/terms.pdf) and [Privacy Policy](https://midnight.network/static/privacy-policy.pdf).

Licensed under [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0).

## Documents

- [BarrelPublishedSurface](documents/BarrelPublishedSurface.md)
- [Breadcrumbs](documents/Breadcrumbs.md)
- [CrossContractOffers](documents/CrossContractOffers.md)
- [EraDispatch](documents/EraDispatch.md)
- [ErrorTaxonomy](documents/ErrorTaxonomy.md)
- [KeepStatePipeline](documents/KeepStatePipeline.md)
- [Ledger9OnANewerHead](documents/Ledger9OnANewerHead.md)
- [OverloadTyping](documents/OverloadTyping.md)
- [PrivateStatePairing](documents/PrivateStatePairing.md)
- [ForkCrossedRemediation](documents/ForkCrossedRemediation.md)
- [VerificationPath](documents/VerificationPath.md)

## Modules

- [contracts](contracts/README.md)
- [index](index/README.md)
- [protocol/v10](protocol/v10/README.md)
- [protocol/v9](protocol/v9/README.md)
- [types](types/README.md)
- [utils](utils/README.md)
