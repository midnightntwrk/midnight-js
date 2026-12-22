[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-utils](../../README.md) / [index](../README.md) / ZkArtifactManifest

# Interface: ZkArtifactManifest

The parsed manifest: metadata plus files flattened to `"<dir>/<fileName>"` keys.

## Properties

### compilerVersion?

> `readonly` `optional` **compilerVersion?**: `string`

***

### files

> `readonly` **files**: `ReadonlyMap`\<`string`, [`ZkArtifactManifestFile`](ZkArtifactManifestFile.md)\>

***

### languageVersion?

> `readonly` `optional` **languageVersion?**: `string`

***

### onchainRuntimeVersion?

> `readonly` `optional` **onchainRuntimeVersion?**: `string`

The on-chain runtime line the artifact targets (`'4.0'`, `'5.0'`), as a
`major.minor` string.

This is what identifies the artifact's ledger era once `runtimeVersion`
stops doing so: compactc 0.38 declares runtime line `0.23` for ledger 9 and
ledger 10 alike, and only this field separates them, because it tracks the
on-chain runtime package the artifact imports one-to-one
(`4.0` ↔ `compact-runtime-v1` ↔ ledger 9, `5.0` ↔ `compact-runtime-v2` ↔ ledger 10).

Absent on bundles built before compactc 0.38, whose `runtimeVersion` is
unambiguous anyway.

***

### runtimeVersion?

> `readonly` `optional` **runtimeVersion?**: `string`

***

### version

> `readonly` **version**: `string`

***

### zkirVersion?

> `readonly` `optional` **zkirVersion?**: `string`

The ZKIR version the artifact's circuits were built as (`'3.2'`, `'4.0'`).

Reported, not used to place an era: this is a proving-system version and can
move for reasons unrelated to the ledger.
