[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / LoggerProvider

# Interface: LoggerProvider

A provider for logging functions.

## Properties

### debug?

> `optional` **debug?**: `LogFn`

***

### error?

> `optional` **error?**: `LogFn`

***

### fatal?

> `optional` **fatal?**: `LogFn`

***

### info?

> `optional` **info?**: `LogFn`

***

### warn?

> `optional` **warn?**: `LogFn`

## Methods

### ~~isLevelEnabled()~~

> **isLevelEnabled**(`level`): `boolean`

#### Parameters

##### level

[`LogLevel`](../enumerations/LogLevel.md)

#### Returns

`boolean`

#### Deprecated

The framework never calls it. It will be removed in the next major release.
