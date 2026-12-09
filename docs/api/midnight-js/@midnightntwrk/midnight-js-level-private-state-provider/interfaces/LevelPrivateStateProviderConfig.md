[**Midnight.js API Reference v6.0.0**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-level-private-state-provider](../README.md) / LevelPrivateStateProviderConfig

# Interface: LevelPrivateStateProviderConfig

Configuration properties for the LevelDB based private state provider.

## Properties

### accountId

> `readonly` **accountId**: `string`

Account identifier that scopes storage, so accounts sharing one database stay apart.

For a new store, use the wallet's coin public key, `walletProvider.getCoinPublicKey()`, as it
is. For an existing store, keep the value it was created with: another value opens another,
empty store, and the private states and signing keys stored under the old value are no longer
read. The value is hashed before it is used in storage paths.

#### Example

```typescript
{ accountId: walletProvider.getCoinPublicKey() }
```

***

### cryptoBackend?

> `readonly` `optional` **cryptoBackend?**: [`CryptoBackendType`](../type-aliases/CryptoBackendType.md)

***

### levelFactory?

> `readonly` `optional` **levelFactory?**: [`LevelFactory`](../type-aliases/LevelFactory.md)

***

### midnightDbName

> `readonly` **midnightDbName**: `string`

The name of the LevelDB database used to store all Midnight related data.

***

### privateStateStoreName

> `readonly` **privateStateStoreName**: `string`

The name of the object store containing private states.

***

### privateStoragePasswordProvider

> `readonly` **privateStoragePasswordProvider**: [`PrivateStoragePasswordProvider`](../type-aliases/PrivateStoragePasswordProvider.md)

Returns the password used to encrypt private state.

The password must pass `validatePassword` from `@midnightntwrk/midnight-js-utils`: at least
16 characters, at least 3 of uppercase, lowercase, digits and special characters, no more than
3 identical characters in a row, and no sequence of 4 or more (`1234`, `abcd`). Custom export
and import passwords follow the same policy. A violation is `PasswordValidationError` on
storage, `PrivateStateExportError` / `SigningKeyExportError` (with `cause`) on export, and
`ImportPasswordValidationError` (with `passwordError`) on import.

SECURITY: use a strong, secret password, never public key material or another non-secret value.

Private state is stored with `superjson`. Plain objects, arrays, `string`, `number`, `boolean`,
`null`, `undefined`, `bigint`, `NaN`, `Infinity`, `Date`, `RegExp`, `URL`, `Map`, `Set`,
`Buffer` and the nine built-in typed arrays read back unchanged, with shared references and
cycles kept. Anything else (`Error`, `ArrayBuffer`, `DataView`, `BigInt64Array`, any subclass of
the above) is refused by [ContractPrivateStates.set](../../midnight-js/types/interfaces/ContractPrivateStates.md#set) with `PrivateStateSerializationError`,
because storage would drop it, empty it or read it back as a different value.

#### Example

```typescript
{ privateStoragePasswordProvider: async () => await getSecretPassword() }
```

***

### signingKeyStoreName

> `readonly` **signingKeyStoreName**: `string`

The name of the object store containing signing keys.
