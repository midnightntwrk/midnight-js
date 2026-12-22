[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / ZKConfigProvider

# Abstract Class: ZKConfigProvider\<K\>

A provider for zero-knowledge intermediate representations, prover keys, and verifier keys. All
three are used by the [ProofProvider](../interfaces/ProofProvider.md) to create a proof for a call transaction. The implementation
of this provider depends on the runtime environment, since each environment has different conventions
for accessing static artifacts.

## Extended by

- [`FetchZkConfigProvider`](../../../midnight-js-fetch-zk-config-provider/classes/FetchZkConfigProvider.md)
- [`NodeZkConfigProvider`](../../../midnight-js-node-zk-config-provider/classes/NodeZkConfigProvider.md)

## Type Parameters

### K

`K` *extends* `string`

The type of the circuit ID used by the provider.

## Constructors

### Constructor

> **new ZKConfigProvider**\<`K`\>(): `ZKConfigProvider`\<`K`\>

#### Returns

`ZKConfigProvider`\<`K`\>

## Methods

### asKeyMaterialProvider()

> **asKeyMaterialProvider**(): [`KeyMaterialProvider`](../type-aliases/KeyMaterialProvider.md)

#### Returns

[`KeyMaterialProvider`](../type-aliases/KeyMaterialProvider.md)

***

### get()

> **get**(`circuitId`): `Promise`\<[`ZKConfig`](../interfaces/ZKConfig.md)\<`K`\>\>

Retrieves all zero-knowledge artifacts produced by `compactc` compiler for the given circuit.

#### Parameters

##### circuitId

`K`

The circuit ID of the artifacts to retrieve.

#### Returns

`Promise`\<[`ZKConfig`](../interfaces/ZKConfig.md)\<`K`\>\>

***

### getArtifactOnchainRuntimeVersion()

> **getArtifactOnchainRuntimeVersion**(): `Promise`\<`string` \| `undefined`\>

Reports the on-chain runtime line the artifact set this provider serves targets, as `compactc`
recorded it in `compiler/contract-manifest.json` under `onchain-runtime-version` (for example
`'4.0'` or `'5.0'`).

Needed because `getArtifactRuntimeVersion` alone no longer identifies an era: compactc 0.38
declares runtime line `0.23` for ledger 9 and ledger 10 alike, and only this field separates
them — it tracks the on-chain runtime package the artifact imports one-to-one
(`'4.0'` ↔ `compact-runtime-v1` ↔ ledger 9, `'5.0'` ↔ `compact-runtime-v2` ↔ ledger 10).

OPTIONAL, and separate from [ZKConfigProvider.getArtifactRuntimeVersion](#getartifactruntimeversion) rather than
widening its return: a provider written before ledger 10 keeps working unchanged, and an
artifact set that cannot report this line resolves from its `runtime-version` exactly as it did
before. Override it to have ledger 10 artifacts recognised — without it, a `0.23` bundle reads
as ledger 9, which is what that line has always meant.

#### Returns

`Promise`\<`string` \| `undefined`\>

The declared on-chain runtime line, verbatim, or `undefined` when the artifact set
declares none — which is every bundle built before compactc 0.38. This base implementation
declares none, which is what keeps it optional to override.

***

### getArtifactRuntimeVersion()

> **getArtifactRuntimeVersion**(): `Promise`\<`string`\>

Reports the `compact-runtime` version the artifact set this provider serves was compiled
against, as `compactc` recorded it in `compiler/contract-info.json` (for example `'0.16.0'`).
The contract's ledger era is read from it (see ADR 0012).

Every contract operation consults it, for artifacts of every era, so every provider used for
contract operations must override it; both providers this framework ships do. A provider that
serves keys only to a proof provider may leave the base implementation, which throws.

#### Returns

`Promise`\<`string`\>

The declared runtime version, verbatim.

#### Throws

ArtifactRuntimeVersionUnavailableError from this base implementation, which has no
artifact location to read and must not guess one.

***

### getProverKey()

> `abstract` **getProverKey**(`circuitId`): `Promise`\<[`ProverKey`](../type-aliases/ProverKey.md)\>

Retrieves the prover key produced by `compactc` compiler for the given circuit.

#### Parameters

##### circuitId

`K`

The circuit ID of the prover key to retrieve.

#### Returns

`Promise`\<[`ProverKey`](../type-aliases/ProverKey.md)\>

***

### getVerifierKey()

> `abstract` **getVerifierKey**(`circuitId`): `Promise`\<[`VerifierKey`](../type-aliases/VerifierKey.md)\>

Retrieves the verifier key produced by `compactc` compiler for the given circuit.

#### Parameters

##### circuitId

`K`

The circuit ID of the verifier key to retrieve.

#### Returns

`Promise`\<[`VerifierKey`](../type-aliases/VerifierKey.md)\>

***

### getVerifierKeys()

> **getVerifierKeys**(`circuitIds`): `Promise`\<\[`K`, [`VerifierKey`](../type-aliases/VerifierKey.md)\][]\>

Retrieves the verifier keys produced by `compactc` compiler for the given circuits.

#### Parameters

##### circuitIds

`K`[]

The circuit IDs of the verifier keys to retrieve.

#### Returns

`Promise`\<\[`K`, [`VerifierKey`](../type-aliases/VerifierKey.md)\][]\>

***

### getZKIR()

> `abstract` **getZKIR**(`circuitId`): `Promise`\<[`ZKIR`](../type-aliases/ZKIR.md)\>

Retrieves the zero-knowledge intermediate representation produced by `compactc` compiler for the given circuit.

#### Parameters

##### circuitId

`K`

The circuit ID of the ZKIR to retrieve.

#### Returns

`Promise`\<[`ZKIR`](../type-aliases/ZKIR.md)\>
