# ⚠️ WARNING

> RISK: This provider lacks a recovery mechanism.
> Clearing browser cache or deleting local files permanently destroys the private state (contract state/keys).
> For assets with real-world value, this may result in irreversible financial loss.
> DO NOT use for production applications requiring data persistence.
---

# Level Private State Provider

Encrypted LevelDB storage for Midnight private states and signing keys.

## Installation

```bash
yarn add @midnightntwrk/midnight-js-level-private-state-provider
```

## Quick Start

```typescript
import { levelPrivateStateProvider } from '@midnightntwrk/midnight-js-level-private-state-provider';

const provider = levelPrivateStateProvider({
  privateStoragePasswordProvider: () => 'Your-Secure-Passw0rd!',
  accountId: walletProvider.getCoinPublicKey()
});

const states = provider.forContract(contractAddress);
await states.set('stateId', privateStateData);
const state = await states.get('stateId');
```

## Configuration

| Option                           | Required | Default             | Description                            |
| -------------------------------- | -------- | ------------------- | -------------------------------------- |
| `privateStoragePasswordProvider` | ✓        | -                   | Function returning encryption password |
| `accountId`                      | ✓        | -                   | The wallet's coin public key, `walletProvider.getCoinPublicKey()`, for a new store. Keep an existing store's value |
| `midnightDbName`                 |          | `midnight-level-db` | Database name                          |
| `privateStateStoreName`          |          | `private-states`    | Store name for states                  |
| `signingKeyStoreName`            |          | `signing-keys`      | Store name for keys. Shared by every `privateStateStoreName`, see [Account Isolation](#account-isolation) |
| `cryptoBackend` | | auto-detected (`'webcrypto'` if available, else `'noble'`) | `'webcrypto' \| 'noble'`. Auto-detects Web Crypto availability; set explicitly to force a backend (e.g. `'noble'` in Node.js tests, or `'webcrypto'` for explicit browser intent). Added in #827. |
| `levelFactory` | | `(dbName) => new Level(dbName, { createIfMissing: true })` | `LevelFactory`. Custom storage factory. The `level` package auto-selects `browser-level` (IndexedDB) or `classic-level` (Node.js) based on bundler target. |

## Security

### Encryption

All data is encrypted using **AES-256-GCM** with **PBKDF2-SHA256** key derivation (600,000 iterations).

### Password Requirements

- Minimum 16 characters
- At least 3 character types (uppercase, lowercase, digits, special)
- No more than 3 consecutive identical characters
- No sequential patterns (e.g., `1234`, `abcd`)

### Account Isolation

Each `accountId` creates isolated storage namespaces. The ID is SHA-256 hashed before use in storage paths.

For a new store, use the wallet's coin public key, `walletProvider.getCoinPublicKey()`, as it is.
For an existing store, keep the `accountId` it was created with: another value opens another,
empty store. The private states and signing keys stored under the old value stay in the database,
but this provider no longer reads them.

Contract addresses are compared in lower case, for private states and for signing keys.

The signing key store is not scoped by `privateStateStoreName`. Two providers with the same
`midnightDbName`, `accountId` and `signingKeyStoreName` hold one signing key per contract address
between them, even when their `privateStateStoreName` differs: a key one of them stores replaces
the key the other stored. Give each its own `signingKeyStoreName` to keep the keys apart.
`findDeployedContract` refuses to replace a stored key with a different one unless
`replaceStoredSigningKey: true` is passed.

### Concurrency

Within one JavaScript process, operations on the same `midnightDbName` run one at a time, in call order.
This is what keeps a password rotation from racing a write.

An operation that needs the password holds its place in that order until `privateStoragePasswordProvider`
resolves, so a slow provider (for example, one waiting for user input) delays every later operation on
the database. The provider must not call this provider itself: the call waits behind the operation that
asked for the password and never completes.

Use one database from **one process or one browser tab only**:

- **Node.js** — a second process opening the same database fails with a LevelDB lock error.
- **Browser** — IndexedDB takes no lock, so a second tab is not refused. Two tabs writing to one
  database while either rotates the password can store data that can no longer be decrypted.

## API

### Private States

Private states are reached per contract. A view is fixed to one contract address, so operations
for different contracts never mix, even when they run at the same time.

```typescript
const states = provider.forContract(contractAddress);
await states.get(privateStateId);        // Read state
await states.set(privateStateId, state); // Write state
await states.remove(privateStateId);     // Delete state
await states.clear();                    // Clear all states of this contract

await provider.clearAll();               // Clear the states of every contract of this account
```

States are stored with `superjson`. Plain objects, arrays, `string`, `number`, `boolean`, `null`,
`undefined`, `bigint`, `NaN`, `Infinity`, `Date`, `RegExp`, `URL`, `Map`, `Set`, `Buffer` and the nine
built-in typed arrays read back unchanged. `set` refuses anything else (for example `Error`,
`ArrayBuffer`, `DataView`, `BigInt64Array`, or a subclass of the types above) with
`PrivateStateSerializationError`.

### Signing Keys

```typescript
await provider.getSigningKey(contractAddress);
await provider.setSigningKey(contractAddress, key);
await provider.removeSigningKey(contractAddress);
await provider.clearSigningKeys();
```

`getSigningKey`, `setSigningKey` and `removeSigningKey` throw `InvalidArgumentError` for a value that is
not a contract address. `getSigningKey` and `exportSigningKeys` throw `StoredSigningKeyFormatError` when
the stored entry is not a valid signing key. `importSigningKeys` refuses an export that holds such an address with
`InvalidExportFormatError` and imports nothing.

### Password Rotation

```typescript
// Rotate the private state password of every contract of this account
await provider.changePassword(
  () => 'Old-Secret-Passw0rd!',
  () => 'New-Secret-Passw0rd!'
);

// Rotate the signing keys password of every contract of this account
await provider.changeSigningKeysPassword(
  () => 'Old-Secret-Passw0rd!',
  () => 'New-Secret-Passw0rd!'
);
```

Password rotation is atomic—all data is re-encrypted or none is.

Both methods return `{ entriesMigrated }` and take an optional third argument, `{ maxEntries }`
(default `10000`). A store with more entries than `maxEntries` fails with
`PrivateStateLimitExceededError`, and nothing is changed.

Each of the two stores, private states and signing keys, keeps a key check: a known value encrypted
with the store's password. Every read, write, remove and clear checks the password against it first.
A password that does not match fails with `PrivateStateDecryptionError` (reason `wrong-key`), and nothing
is changed. A rotation whose old password does not match fails with `InvalidArgumentError`.
`clearAll` and `clearSigningKeys` need the password too, so a store whose password is lost can only be
reset by deleting the database.

Both stores read the same `privateStoragePasswordProvider`, and each has its own rotation. Run
`changePassword` and `changeSigningKeysPassword`, then make the provider return the new password.
Until then, operations on a store that is already rotated fail with `wrong-key`; run them again once
the provider returns the new password.

A store written before the key check gets one on its first operation:

- if the store holds an encrypted record, only after the password has opened that record;
- if the store holds no encrypted record, with the password of that first operation.

A store that already holds records encrypted under two passwords is not repaired.

### Export/Import

```typescript
// Export the states of one contract
const statesExport = await provider.forContract(contractAddress).exportPrivateStates({ password: 'Export-Secret-Passw0rd!' });
const keysExport = await provider.exportSigningKeys({ password: 'Export-Secret-Passw0rd!' });

// Import
await provider.forContract(contractAddress).importPrivateStates(statesExport, {
  password: 'Export-Secret-Passw0rd!',
  conflictStrategy: 'skip' // 'skip' | 'overwrite' | 'error'
});
await provider.importSigningKeys(keysExport, {
  password: 'Export-Secret-Passw0rd!',
  conflictStrategy: 'skip'
});
```

### Cache Management

Encryption keys are cached to avoid repeated PBKDF2 derivation. Invalidate manually when needed:

```typescript
await provider.invalidateEncryptionCache();
```

Cache is automatically invalidated after password rotation.

How the cache works, and why:

- Deriving the key with PBKDF2 at 600,000 iterations takes long enough that doing it on every
  read and write would make the provider unusable, so the key is derived once and kept in
  process memory. A bounded cache was not chosen: an evicted entry pays a full derivation again,
  and an application typically opens a handful of sublevels.
- There is one entry per database and sublevel (`${dbName}:${levelName}`), and the cache has no
  size limit. An application that opens many differently named databases or sublevels should
  call `invalidateEncryptionCache()`.
- The password provider is still called on every operation. A cached key is reused only when
  the store's salt and an HMAC fingerprint of the password and salt, taken under a random
  per-process key, both match the ones it was derived from.
- After the first derivation, records in the current encryption version cost no further
  derivation. A record in an older version derives its key again. A record written under a
  different salt is refused as a wrong key.
- The key stays in memory until it is invalidated, and JavaScript cannot guarantee that the
  memory is erased afterwards.

## Migration

### From Unscoped Storage

```typescript
import { migrateToAccountScoped } from '@midnightntwrk/midnight-js-level-private-state-provider';

const result = await migrateToAccountScoped({ accountId: walletProvider.getCoinPublicKey() });
// Original data is preserved for rollback
```

### From Unencrypted Storage

Unencrypted data is automatically encrypted on first read. No action required.

## Exports

```typescript
import {
  levelPrivateStateProvider,
  migrateToAccountScoped,
  StorageEncryption,
  decryptValue,
  DEFAULT_CONFIG,
  StoredSigningKeyFormatError,
  type LevelPrivateStateProviderConfig,
  type PrivateStoragePasswordProvider,
  type StorageEncryptionOptions,
  type PasswordRotationOptions,
  type PasswordRotationResult,
  type MigrationResult,
  type DatabaseLevel,
  type LevelFactory,
  type CryptoBackend,
  type CryptoBackendType
} from '@midnightntwrk/midnight-js-level-private-state-provider';
```

## Detailed

### Storage Structure

```
LevelDB (midnight-level-db)
├── private-states:{hashedAccountId}
│   ├── __midnight_encryption_metadata__  (salt, version, keyCheck)
│   └── {contractAddress}:{privateStateId}  (encrypted state)
│
└── signing-keys:{hashedAccountId}
    ├── __midnight_encryption_metadata__  (salt, version, keyCheck)
    └── {contractAddress}  (encrypted signing key)
```

### Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                levelPrivateStateProvider()                      │
│                                                                 │
│  ┌──────────────┐    ┌──────────────────┐    ┌───────────────┐  │
│  │ Password     │───►│ StorageEncryption│◄───│ Encryption    │  │
│  │ Provider     │    │ (PBKDF2 + AES)   │    │ Cache         │  │
│  └──────────────┘    └──────────────────┘    └───────────────┘  │
│          │                    │                     ▲           │
│          │                    ▼                     │           │
│          │           ┌──────────────────┐           │           │
│          │           │ withSubLevel()   │───────────┘           │
│          │           │ (LevelDB wrapper)│                       │
│          │           └──────────────────┘                       │
│          │                    │                                 │
│          ▼                    ▼                                 │
│  ┌──────────────┐    ┌──────────────────┐                       │
│  │ DB access    │    │ Account-scoped   │                       │
│  │ queue        │    │ Sublevels        │                       │
│  └──────────────┘    └──────────────────┘                       │
└─────────────────────────────────────────────────────────────────┘
```

### Key Components

| Component                       | Description                                            |
| ------------------------------- | ------------------------------------------------------ |
| `levelPrivateStateProvider()`   | Factory returning PrivateStateProvider instance        |
| `StorageEncryption`             | AES-256-GCM encryption with PBKDF2 key derivation      |
| `encryptionCache`               | Module-level cache avoiding repeated key derivation    |
| `dbAccessQueues`                | Runs operations on one database one at a time          |
| `superjson`                     | Type-preserving serialization (Buffer, BigInt, Uint8Array) |

### Encryption Specification

| Parameter          | Value           |
| ------------------ | --------------- |
| Algorithm          | AES-256-GCM     |
| Key Derivation     | PBKDF2-SHA256   |
| Iterations (V2)    | 600,000         |
| Iterations (V1)    | 100,000 (legacy, auto-migrates) |
| Salt Length        | 32 bytes        |
| IV Length          | 12 bytes        |
| Auth Tag Length    | 16 bytes        |
| Encoding           | Base64          |

## Resources

- [Midnight Network](https://midnight.network)
- [Developer Hub](https://midnight.network/developer-hub)

## Terms & License

By using this package, you agree to [Midnight's Terms and Conditions](https://midnight.network/static/terms.pdf) and [Privacy Policy](https://midnight.network/static/privacy-policy.pdf).

Licensed under [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0).
