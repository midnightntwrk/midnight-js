[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-fetch-zk-config-provider](../README.md) / FetchZkConfigProvider

# Class: FetchZkConfigProvider\<K\>

Retrieves ZK artifacts from a remote source and verifies them against the `compactc` integrity manifest.

The serving host must answer `404` for compiler files it does not have. Some hosts answer
`403` for a missing object instead — S3 without `s3:ListBucket`, or CloudFront in front of S3
with origin access control — and that answer cannot be told apart from a genuine refusal, so
it is treated as one: a bundle with no manifest on such a host fails integrity verification
rather than being read as unmanifested. Give the bucket list permission, or front it with a
host that answers 404, for manifest-less bundles.

## Extends

- [`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md)\<`K`\>

## Type Parameters

### K

`K` *extends* `string`

## Constructors

### Constructor

> **new FetchZkConfigProvider**\<`K`\>(`baseURL`, `options?`): `FetchZkConfigProvider`\<`K`\>

#### Parameters

##### baseURL

`string`

The endpoint to query for ZK artifacts.

##### options?

[`FetchZkConfigProviderOptions`](../type-aliases/FetchZkConfigProviderOptions.md) = `{}`

Custom fetch and integrity-verification options.

#### Returns

`FetchZkConfigProvider`\<`K`\>

#### Throws

InvalidProtocolSchemeError if `baseURL` does not use `http:` or `https:`.

#### Overrides

[`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md).[`constructor`](../../midnight-js/types/classes/ZKConfigProvider.md#constructor)

## Properties

### baseURL

> `readonly` **baseURL**: `string`

The endpoint to query for ZK artifacts.

## Methods

### asKeyMaterialProvider()

> **asKeyMaterialProvider**(): [`KeyMaterialProvider`](../../midnight-js/types/type-aliases/KeyMaterialProvider.md)

#### Returns

[`KeyMaterialProvider`](../../midnight-js/types/type-aliases/KeyMaterialProvider.md)

#### Inherited from

[`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md).[`asKeyMaterialProvider`](../../midnight-js/types/classes/ZKConfigProvider.md#askeymaterialprovider)

***

### get()

> **get**(`circuitId`): `Promise`\<[`ZKConfig`](../../midnight-js/types/interfaces/ZKConfig.md)\<`K`\>\>

Retrieves all zero-knowledge artifacts produced by `compactc` compiler for the given circuit.

#### Parameters

##### circuitId

`K`

The circuit ID of the artifacts to retrieve.

#### Returns

`Promise`\<[`ZKConfig`](../../midnight-js/types/interfaces/ZKConfig.md)\<`K`\>\>

#### Inherited from

[`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md).[`get`](../../midnight-js/types/classes/ZKConfigProvider.md#get)

***

### getArtifactOnchainRuntimeVersion()

> **getArtifactOnchainRuntimeVersion**(): `Promise`\<`string` \| `undefined`\>

Reports the on-chain runtime line declared in `compiler/contract-manifest.json`.

Read from the manifest only: unlike the runtime version, there is no fallback to
`contract-info.json`, which does not carry the field in either ledger mode.

#### Returns

`Promise`\<`string` \| `undefined`\>

The declared on-chain runtime line, or `undefined` when this artifact set serves no
manifest or its manifest omits the field — every bundle built before compactc 0.38.

#### Overrides

[`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md).[`getArtifactOnchainRuntimeVersion`](../../midnight-js/types/classes/ZKConfigProvider.md#getartifactonchainruntimeversion)

***

### getArtifactRuntimeVersion()

> **getArtifactRuntimeVersion**(): `Promise`\<`string`\>

Reports the `compact-runtime` this bundle was built against, preferring the source an
application can anchor to a hash it controls.

The INTEGRITY MANIFEST is consulted first; `compiler/contract-info.json` is the fallback, for
bundles that carry no manifest or whose manifest has no `runtimeVersion`. The fallback goes
through the same integrity gate as every key and ZKIR, so under the default `require` an
unvouched-for description is refused.

Cached per provider instance. A FAILED fetch is not cached.

The reasoning behind that ordering is in
`packages/utils/docs/artifact-runtime-version.md`.

#### Returns

`Promise`\<`string`\>

The declared runtime version, verbatim.

#### Throws

ZkArtifactContractInfoError if the location does not serve the description (a 404 or
an SPA fallback page), or serves something that is not a compiler description.

#### Throws

ZkArtifactFetchError if the manifest or the description is answered with any other
non-OK status; a refused manifest stops the read before the description is requested.

#### Throws

ZkArtifactIntegrityError if the description is not covered by the manifest under a mode
that requires it, or if `expectedManifestHash` is set and the manifest is not available or does
not match it.

#### Overrides

[`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md).[`getArtifactRuntimeVersion`](../../midnight-js/types/classes/ZKConfigProvider.md#getartifactruntimeversion)

***

### getProverKey()

> **getProverKey**(`circuitId`): `Promise`\<[`ProverKey`](../../midnight-js/types/type-aliases/ProverKey.md)\>

Retrieves the prover key produced by `compactc` compiler for the given circuit.

#### Parameters

##### circuitId

`K`

The circuit ID of the prover key to retrieve.

#### Returns

`Promise`\<[`ProverKey`](../../midnight-js/types/type-aliases/ProverKey.md)\>

#### Overrides

[`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md).[`getProverKey`](../../midnight-js/types/classes/ZKConfigProvider.md#getproverkey)

***

### getVerifierKey()

> **getVerifierKey**(`circuitId`): `Promise`\<[`VerifierKey`](../../midnight-js/types/type-aliases/VerifierKey.md)\>

Retrieves the verifier key produced by `compactc` compiler for the given circuit.

#### Parameters

##### circuitId

`K`

The circuit ID of the verifier key to retrieve.

#### Returns

`Promise`\<[`VerifierKey`](../../midnight-js/types/type-aliases/VerifierKey.md)\>

#### Overrides

[`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md).[`getVerifierKey`](../../midnight-js/types/classes/ZKConfigProvider.md#getverifierkey)

***

### getVerifierKeys()

> **getVerifierKeys**(`circuitIds`): `Promise`\<\[`K`, [`VerifierKey`](../../midnight-js/types/type-aliases/VerifierKey.md)\][]\>

Retrieves the verifier keys produced by `compactc` compiler for the given circuits.

#### Parameters

##### circuitIds

`K`[]

The circuit IDs of the verifier keys to retrieve.

#### Returns

`Promise`\<\[`K`, [`VerifierKey`](../../midnight-js/types/type-aliases/VerifierKey.md)\][]\>

#### Inherited from

[`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md).[`getVerifierKeys`](../../midnight-js/types/classes/ZKConfigProvider.md#getverifierkeys)

***

### getZKIR()

> **getZKIR**(`circuitId`): `Promise`\<[`ZKIR`](../../midnight-js/types/type-aliases/ZKIR.md)\>

Retrieves the zero-knowledge intermediate representation produced by `compactc` compiler for the given circuit.

#### Parameters

##### circuitId

`K`

The circuit ID of the ZKIR to retrieve.

#### Returns

`Promise`\<[`ZKIR`](../../midnight-js/types/type-aliases/ZKIR.md)\>

#### Overrides

[`ZKConfigProvider`](../../midnight-js/types/classes/ZKConfigProvider.md).[`getZKIR`](../../midnight-js/types/classes/ZKConfigProvider.md#getzkir)
