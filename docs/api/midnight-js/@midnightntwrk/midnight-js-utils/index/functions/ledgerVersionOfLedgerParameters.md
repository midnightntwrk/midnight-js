[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-utils](../../README.md) / [index](../README.md) / ledgerVersionOfLedgerParameters

# Function: ledgerVersionOfLedgerParameters()

> **ledgerVersionOfLedgerParameters**(`raw`): `"v8"` \| `"v9"`

Reads which ledger runtime wrote a serialized set of ledger parameters, from the version tag in
front of the body — without deserializing the body.

Ledger parameters are served per block and era-tagged, so a decoder fixed to one era fails on the
other side of a fork; use this to pick the runtime. The tag only routes: that runtime's decoder
still validates the body. Anything that is not a parameter set from a supported runtime is
refused cheaply here, before it reaches a decoder.

## Parameters

### raw

`Uint8Array`

The serialized ledger parameters, as the network returned it.

## Returns

`"v8"` \| `"v9"`

The ledger era whose runtime wrote `raw`.

## Throws

TagParseError when there is no well-formed `namespace:version:` tag prefix in the first
64 bytes, or when the tag is not one of the supported ledger-parameters version tags.
