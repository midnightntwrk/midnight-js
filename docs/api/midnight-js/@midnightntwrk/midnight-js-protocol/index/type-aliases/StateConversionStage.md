[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / StateConversionStage

# Type Alias: StateConversionStage

> **StateConversionStage** = `"v8 state read"` \| `"v9 state read"` \| `"v10 state read"` \| `"state conversion"`

Which step a [StateConversionFailedError](../classes/StateConversionFailedError.md) came from. A closed union,
so a consumer can `switch` on `stage` exhaustively.

`'state conversion'` is the round trip run before a ledger 8 circuit
executes; the other two decode a serialized contract state written by that
ledger era.

## See

[FailClosedDecoding](../../documents/FailClosedDecoding.md)
