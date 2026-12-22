[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / ZKConfigRegistry

# Class: ZKConfigRegistry

Resolves contract key locations to ZK artifacts across a set of compiled-contract sources, as
needed for a cross-contract call (one proof per contract in the call tree).

Pass one [ZKConfigProvider](ZKConfigProvider.md) per compiled contract the application can call to the
constructor; no addresses. A location names the hash of the deployed verifier key, and the registry picks the
source whose verifier key for the circuit matches, so redeploys, several deployments of one
contract and circuit-name collisions all resolve correctly. Bindings and key hashes are
memoized; artifacts are fetched again from the bound source, not kept. See ADR 0030.

## Constructors

### Constructor

> **new ZKConfigRegistry**(`sources`): `ZKConfigRegistry`

#### Parameters

##### sources

`Iterable`\<[`ZKConfigProvider`](ZKConfigProvider.md)\<`string`\>\>

The compiled-contract artifact sources to resolve against — one per compiled
contract the application can call (its own contracts and any cross-contract call targets).

#### Returns

`ZKConfigRegistry`

## Methods

### asKeyMaterialProvider()

> **asKeyMaterialProvider**(): [`KeyMaterialProvider`](../type-aliases/KeyMaterialProvider.md)

Adapts this registry to the DApp connector's [KeyMaterialProvider](../type-aliases/KeyMaterialProvider.md), allowing a wallet
to resolve the key locations of a transaction assembled by this application.

#### Returns

[`KeyMaterialProvider`](../type-aliases/KeyMaterialProvider.md)

***

### get()

> **get**(`location`): `Promise`\<[`ZKConfig`](../interfaces/ZKConfig.md)\<`string`\>\>

Resolves the ZK artifacts for a structured contract key.

#### Parameters

##### location

[`ContractKeyLocation`](https://github.com/midnightntwrk/compact-js)

The contract address, circuit, and deployed verifier key hash to resolve.

#### Returns

`Promise`\<[`ZKConfig`](../interfaces/ZKConfig.md)\<`string`\>\>

#### Throws

ZKArtifactNotFoundError If no source's verifier key for the circuit matches.

***

### resolveKeyLocation()

> **resolveKeyLocation**(`keyLocation`): `Promise`\<[`ZKConfig`](../interfaces/ZKConfig.md)\<`string`\> \| `undefined`\>

Resolves the ZK artifacts for a key-location string from a proof preimage.

#### Parameters

##### keyLocation

`string`

The key-location string.

#### Returns

`Promise`\<[`ZKConfig`](../interfaces/ZKConfig.md)\<`string`\> \| `undefined`\>

The matched artifacts, or `undefined` if `keyLocation` is not a contract key
location (for example, a `midnight/` protocol builtin, which provers resolve elsewhere).

#### Throws

ZKArtifactNotFoundError If `keyLocation` is a contract key location but no source's
verifier key for the circuit matches the embedded hash.

#### Throws

The INTEGRITY error, or else the TRANSIENT error, a source raised while probing, when no
source matches and one of them failed that way.
