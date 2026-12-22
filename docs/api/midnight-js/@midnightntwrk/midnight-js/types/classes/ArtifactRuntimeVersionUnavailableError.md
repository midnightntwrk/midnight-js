[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / ArtifactRuntimeVersionUnavailableError

# Class: ArtifactRuntimeVersionUnavailableError

An error indicating that a [ZKConfigProvider](ZKConfigProvider.md) cannot report which `compact-runtime` its
artifact set was compiled against, so it cannot be used for contract operations. Every provider
this framework ships can; a provider written outside it may not. No era is assumed (see ADR 0012).

## Extends

- [`MidnightJsError`](../../index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new ArtifactRuntimeVersionUnavailableError**(`providerName`): `ArtifactRuntimeVersionUnavailableError`

#### Parameters

##### providerName

`string`

The runtime name of the provider that could not answer.

#### Returns

`ArtifactRuntimeVersionUnavailableError`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`constructor`](../../index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`category`](../../index/classes/MidnightJsError.md#category)

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_PR_ARTIFACT_RUNTIME_VERSION_UNAVAILABLE"`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`code`](../../index/classes/MidnightJsError.md#code)

***

### providerName

> `readonly` **providerName**: `string`
