[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / MidnightJsError

# Abstract Class: MidnightJsError

Base class of every error midnight-js raises itself. An error without a registered code came from a
dependency, the platform or user code, and midnight-js passed it through unchanged. Recognise one with
`hasErrorCode`, `isMidnightJsError` or `errorCategory` from the `midnight-js-utils` package: they read
`code`, so they also work when two copies of a package are installed, where `instanceof` does not.

## Extends

- `Error`

## Extended by

- [`InvalidArgumentError`](InvalidArgumentError.md)
- [`ConfigurationError`](ConfigurationError.md)
- [`EnvironmentUnsupportedError`](EnvironmentUnsupportedError.md)
- [`InvariantViolationError`](InvariantViolationError.md)
- [`UnknownProtocolVersionError`](UnknownProtocolVersionError.md)
- [`Ledger8RuntimeMissingError`](Ledger8RuntimeMissingError.md)
- [`Ledger9RuntimeMissingError`](Ledger9RuntimeMissingError.md)
- [`StateConversionFailedError`](StateConversionFailedError.md)
- [`ComposeFailedError`](ComposeFailedError.md)
- [`ComposeOptionError`](ComposeOptionError.md)
- [`MaintenanceAuthorityMismatchError`](MaintenanceAuthorityMismatchError.md)
- [`StateDecodeFailedError`](StateDecodeFailedError.md)
- [`StateInconsistentError`](StateInconsistentError.md)
- [`Ledger8RuntimeInvalidError`](Ledger8RuntimeInvalidError.md)
- [`UnknownLedgerEraError`](UnknownLedgerEraError.md)
- [`PayloadNotATransactionError`](PayloadNotATransactionError.md)
- [`ContractExecutionError`](ContractExecutionError.md)
- [`ArtifactRuntimeVersionUnavailableError`](../../../midnight-js-types/index/classes/ArtifactRuntimeVersionUnavailableError.md)
- [`InvalidProtocolSchemeError`](../../../midnight-js-types/index/classes/InvalidProtocolSchemeError.md)
- [`InvalidSerializedStateError`](../../../midnight-js-types/index/classes/InvalidSerializedStateError.md)
- [`InvalidTransactionHandleError`](../../../midnight-js-types/index/classes/InvalidTransactionHandleError.md)
- [`PrivateStateDecryptionError`](../../../midnight-js-types/index/classes/PrivateStateDecryptionError.md)
- [`PrivateStateExportError`](../../../midnight-js-types/index/classes/PrivateStateExportError.md)
- [`PrivateStateImportError`](../../../midnight-js-types/index/classes/PrivateStateImportError.md)
- [`PrivateStateLimitExceededError`](../../../midnight-js-types/index/classes/PrivateStateLimitExceededError.md)
- [`PrivateStateSerializationError`](../../../midnight-js-types/index/classes/PrivateStateSerializationError.md)
- [`PrivateStateStorageError`](../../../midnight-js-types/index/classes/PrivateStateStorageError.md)
- [`ProofServerError`](../../../midnight-js-types/index/classes/ProofServerError.md)
- [`ProviderEraUnsupportedError`](../../../midnight-js-types/index/classes/ProviderEraUnsupportedError.md)
- [`SerializedStateDecodeFailedError`](../../../midnight-js-types/index/classes/SerializedStateDecodeFailedError.md)
- [`SerializedStateDecoderMissingError`](../../../midnight-js-types/index/classes/SerializedStateDecoderMissingError.md)
- [`SigningKeyExportError`](../../../midnight-js-types/index/classes/SigningKeyExportError.md)
- [`TransactionDecodeFailedError`](../../../midnight-js-types/index/classes/TransactionDecodeFailedError.md)
- [`TransactionDecoderMissingError`](../../../midnight-js-types/index/classes/TransactionDecoderMissingError.md)
- [`TransactionEraMismatchError`](../../../midnight-js-types/index/classes/TransactionEraMismatchError.md)
- [`UnusableEraEntryError`](../../../midnight-js-types/index/classes/UnusableEraEntryError.md)
- [`WatchTimeoutError`](../../../midnight-js-types/index/classes/WatchTimeoutError.md)
- [`ZkArtifactFetchError`](../../../midnight-js-types/index/classes/ZkArtifactFetchError.md)
- [`ZKArtifactNotFoundError`](../../../midnight-js-types/index/classes/ZKArtifactNotFoundError.md)
- [`DeserializationError`](../../../midnight-js-utils/index/classes/DeserializationError.md)
- [`PasswordValidationError`](../../../midnight-js-utils/index/classes/PasswordValidationError.md)
- [`TagParseError`](../../../midnight-js-utils/index/classes/TagParseError.md)
- [`UnhandledUnionMemberError`](../../../midnight-js-utils/index/classes/UnhandledUnionMemberError.md)
- [`ZkArtifactContractInfoError`](../../../midnight-js-utils/index/classes/ZkArtifactContractInfoError.md)
- [`ZkArtifactIntegrityError`](../../../midnight-js-utils/index/classes/ZkArtifactIntegrityError.md)

## Constructors

### Constructor

> **new MidnightJsError**(`message?`): `MidnightJsError`

#### Parameters

##### message?

`string`

#### Returns

`MidnightJsError`

#### Inherited from

`Error.constructor`

### Constructor

> **new MidnightJsError**(`message?`, `options?`): `MidnightJsError`

#### Parameters

##### message?

`string`

##### options?

`ErrorOptions`

#### Returns

`MidnightJsError`

#### Inherited from

`Error.constructor`

## Properties

### category

> `abstract` `readonly` **category**: [`MidnightJsErrorCategory`](../type-aliases/MidnightJsErrorCategory.md)

***

### code

> `abstract` `readonly` **code**: `` `MIDNIGHT_JS_${string}` ``
