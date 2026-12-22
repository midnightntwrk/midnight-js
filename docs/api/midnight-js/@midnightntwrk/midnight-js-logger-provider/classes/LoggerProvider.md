[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-logger-provider](../README.md) / LoggerProvider

# ~~Class: LoggerProvider~~

Implementation of the `LoggerProvider` interface from `@midnightntwrk/midnight-js-types` that
forwards every call to a pino `Logger`.

## Deprecated

Pass a pino instance directly as `loggerProvider`; it already satisfies the interface.
This package will be removed in the next major release.

## Implements

- [`LoggerProvider`](../../midnight-js/types/interfaces/LoggerProvider.md)

## Constructors

### Constructor

> **new LoggerProvider**(`logger`): `LoggerProvider`

#### Parameters

##### logger

[`Logger`](#)

The pino logger that receives every call.

#### Returns

`LoggerProvider`

## Properties

### ~~debug~~

> **debug**: `LogFn`

#### Implementation of

[`LoggerProvider`](../../midnight-js/types/interfaces/LoggerProvider.md).[`debug`](../../midnight-js/types/interfaces/LoggerProvider.md#debug)

***

### ~~error~~

> **error**: `LogFn`

#### Implementation of

[`LoggerProvider`](../../midnight-js/types/interfaces/LoggerProvider.md).[`error`](../../midnight-js/types/interfaces/LoggerProvider.md#error)

***

### ~~fatal~~

> **fatal**: `LogFn`

#### Implementation of

[`LoggerProvider`](../../midnight-js/types/interfaces/LoggerProvider.md).[`fatal`](../../midnight-js/types/interfaces/LoggerProvider.md#fatal)

***

### ~~info~~

> **info**: `LogFn`

#### Implementation of

[`LoggerProvider`](../../midnight-js/types/interfaces/LoggerProvider.md).[`info`](../../midnight-js/types/interfaces/LoggerProvider.md#info)

***

### ~~trace~~

> **trace**: `LogFn`

***

### ~~warn~~

> **warn**: `LogFn`

#### Implementation of

[`LoggerProvider`](../../midnight-js/types/interfaces/LoggerProvider.md).[`warn`](../../midnight-js/types/interfaces/LoggerProvider.md#warn)

## Methods

### ~~isLevelEnabled()~~

> **isLevelEnabled**(`level`): `boolean`

#### Parameters

##### level

[`LogLevel`](../../midnight-js/types/enumerations/LogLevel.md)

The log level to check.

#### Returns

`boolean`

Whether the pino logger has `level` enabled.

#### Deprecated

The framework never calls it. It will be removed in the next major release.

#### Implementation of

[`LoggerProvider`](../../midnight-js/types/interfaces/LoggerProvider.md).[`isLevelEnabled`](../../midnight-js/types/interfaces/LoggerProvider.md#islevelenabled)
