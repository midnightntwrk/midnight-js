[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [utils](../README.md) / decodeLedger10StateValue

# Variable: decodeLedger10StateValue

> `const` **decodeLedger10StateValue**: (`encoded`, `ctx`) => `StateValue`

Decode a ledger 10 onchain-runtime Ledger10StateValue from its encoded representation.

The ledger 10 twin of [decodeLedger9StateValue](decodeLedger9StateValue.md); see that wrapper for why the encoded form
is a tagged union rather than a byte buffer, and why the source is attributed to
`onchain-runtime`.

## Parameters

### encoded

`EncodedStateValue`

### ctx

[`CallSiteContext`](../interfaces/CallSiteContext.md)

## Returns

`StateValue`

## Throws

On any underlying onchain-runtime decode failure.
