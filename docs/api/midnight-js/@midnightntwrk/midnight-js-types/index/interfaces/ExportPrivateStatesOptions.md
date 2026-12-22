[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / ExportPrivateStatesOptions

# Interface: ExportPrivateStatesOptions

Options for exporting private states.

## Properties

### maxStates?

> `readonly` `optional` **maxStates?**: `number`

Maximum number of states to export.
Defaults to MAX_EXPORT_STATES (10000).
Set to a lower value to limit memory usage.

***

### password?

> `readonly` `optional` **password?**: `string`

Password used to encrypt the export. It must pass the implementation's password policy
(in the level provider, `validatePassword`: at least 16 characters, among other rules).
If not provided, uses the storage password.
