[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [utils](../README.md) / decodeLedger9StateValue

# Variable: decodeLedger9StateValue

> `const` **decodeLedger9StateValue**: (`encoded`, `ctx`) => [`StateValue$1`](https://github.com/midnightntwrk/midnight-ledger)

Decode an onchain-runtime LedgerStateValue from its
EncodedStateValue representation (a tagged union, NOT a byte
buffer — `StateValue.decode` operates on the structured encoding produced
by `StateValue.encode()`).

Source attribution is `onchain-runtime` even though the type
is re-exported through the `ledger` sub-path — mitigation hints point
to the underlying runtime package.

## Parameters

### encoded

[`EncodedStateValue$1`](https://github.com/midnightntwrk/midnight-ledger)

### ctx

[`CallSiteContext`](../interfaces/CallSiteContext.md)

## Returns

[`StateValue$1`](https://github.com/midnightntwrk/midnight-ledger)

## Throws

On any underlying onchain-runtime decode
  failure.
