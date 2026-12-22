[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [utils](../README.md) / ledgerErasOfLedgerParameters

# Variable: ledgerErasOfLedgerParameters

> `const` **ledgerErasOfLedgerParameters**: (`raw`) => readonly [`LedgerEra`](../../index/type-aliases/LedgerEra.md)[]

Reads every ledger era that could have written a serialized set of ledger parameters, from the
version tag in front of the body — without deserializing the body.

More than one era can share a tag: ledger 10 reuses ledger 9's `ledger-parameters[v8]`
([#1865](https://github.com/midnightntwrk/midnight-js/issues/1865)). For a payload tagged that
way the tag BOUNDS the era and cannot decide it; the era of the block that served the parameters
decides, and a caller holding a `protocolVersion` should use this to check that block era is
admissible rather than to derive an era of its own.

## Parameters

### raw

`Uint8Array`

The serialized ledger parameters, as the network returned it.

## Returns

readonly [`LedgerEra`](../../index/type-aliases/LedgerEra.md)[]

Every ledger era whose runtime writes the tag `raw` carries, oldest first. Never empty.

## Throws

TagParseError when there is no well-formed `namespace:version:` tag prefix in the first
64 bytes, or when the tag is not one of the supported ledger-parameters version tags.
