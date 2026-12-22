[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-utils](../../README.md) / [index](../README.md) / ledgerVersionOfContractState

# Function: ledgerVersionOfContractState()

> **ledgerVersionOfContractState**(`raw`): `"v8"` \| `"v9"` \| `"v10"`

Reads which ledger runtime wrote a serialized contract state, from the version tag in front of
the state body — without deserializing the body.

The tag only routes: it picks which runtime's decoder gets the bytes, and that decoder still
validates the body. Anything that is not a contract state from a supported runtime is refused
cheaply here, before it reaches a decoder.

## Parameters

### raw

`Uint8Array`

The serialized contract state, as the network returned it.

## Returns

`"v8"` \| `"v9"` \| `"v10"`

The ledger era whose runtime wrote `raw`.

## Throws

TagParseError when there is no well-formed `namespace:version:` tag prefix in the first
64 bytes, or when the tag is not one of the supported contract-state version tags.
