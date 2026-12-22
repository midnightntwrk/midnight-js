[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [utils](../README.md) / ledgerVersionOfLedgerParameters

# Variable: ledgerVersionOfLedgerParameters

> `const` **ledgerVersionOfLedgerParameters**: (`raw`) => [`LedgerEra`](../../index/type-aliases/LedgerEra.md)

Reads which ledger runtime wrote a serialized set of ledger parameters, from the version tag in
front of the body — without deserializing the body.

## Parameters

### raw

`Uint8Array`

The serialized ledger parameters, as the network returned it.

## Returns

[`LedgerEra`](../../index/type-aliases/LedgerEra.md)

The oldest ledger era whose runtime writes the tag `raw` carries.

## Remarks

Answers the OLDEST era whose runtime writes the tag, which is what every caller written before
ledger 10 existed already relied on: ledger 8's parameters are told from ledger 9's exactly, and
a payload that is not a parameter set at all is refused. That behaviour is unchanged and stays
supported.

It does not extend to ledger 10, because it cannot: ledger 9 and ledger 10 both write
`ledger-parameters[v8]` ([#1865](https://github.com/midnightntwrk/midnight-js/issues/1865)), so
for those bytes the tag bounds the era without deciding it and this answers `'v9'`. A caller
holding the serving block's era should take the era from the block and use
[ledgerErasOfLedgerParameters](ledgerErasOfLedgerParameters.md) to check the tag admits it, the way the indexer provider
dates a block's parameters.

## Throws

TagParseError when there is no well-formed `namespace:version:` tag prefix in the first
64 bytes, or when the tag is not one of the supported ledger-parameters version tags.
