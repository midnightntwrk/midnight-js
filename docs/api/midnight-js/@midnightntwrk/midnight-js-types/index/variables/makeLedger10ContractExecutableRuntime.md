[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / makeLedger10ContractExecutableRuntime

# Variable: makeLedger10ContractExecutableRuntime

> `const` **makeLedger10ContractExecutableRuntime**: (`zkConfigProvider`, `options`) => [`ManagedRuntime`](#)\<[`ContractExecutable10.ContractExecutable.Context`](https://github.com/midnightntwrk/compact-js), `ConfigError.ConfigError`\>

Constructs an Effect managed runtime configured to execute ledger 10 contract executables.

The ledger 10 twin of [makeLedger9ContractExecutableRuntime](makeLedger9ContractExecutableRuntime.md). The configuration layer is
shared between the two: `ZKConfiguration` and `Contract` are in compact-js's era-free surface, so
only the executable runtime itself is era-bound.

## Parameters

### zkConfigProvider

[`ZKConfigProvider`](../classes/ZKConfigProvider.md)\<`string`\>

The [ZKConfigProvider](../classes/ZKConfigProvider.md) that is to be adapted.

### options

[`Ledger10ContractExecutableRuntimeOptions`](../type-aliases/Ledger10ContractExecutableRuntimeOptions.md)

Values that will be mapped into and made available within the constructed runtime.

## Returns

[`ManagedRuntime`](#)\<[`ContractExecutable10.ContractExecutable.Context`](https://github.com/midnightntwrk/compact-js), `ConfigError.ConfigError`\>

An Effect [ManagedRuntime](#) that can be used to execute ledger 10
[ContractExecutable](https://github.com/midnightntwrk/compact-js) instances.
