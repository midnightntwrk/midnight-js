[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-utils](../../README.md) / [index](../README.md) / parseZkArtifactRuntimeVersion

# Function: parseZkArtifactRuntimeVersion()

> **parseZkArtifactRuntimeVersion**(`rawJson`): `string`

Reads the `runtime-version` a `compactc` `contract-info.json` declares: the `compact-runtime` the
artifact set was compiled against. A missing, empty or non-string value throws.

## Parameters

### rawJson

`string`

The file's bytes, decoded as UTF-8 text.

## Returns

`string`

The declared runtime version, verbatim.

## Throws

ZkArtifactContractInfoError if the text is not a JSON object, or declares no usable
`runtime-version`.

## See

[ArtifactRuntimeVersion](../../documents/ArtifactRuntimeVersion.md) for why only this member is read, and why absence is a
refusal rather than a default.
