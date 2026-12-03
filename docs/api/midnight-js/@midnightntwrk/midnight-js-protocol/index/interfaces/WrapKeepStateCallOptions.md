[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / WrapKeepStateCallOptions

# Interface: WrapKeepStateCallOptions

Everything `wrapKeepStateCall` needs. `contractState` is the migrated v9
state, which must already register the operation for `transcript.circuitId`.

## Properties

### contractAddress

> `readonly` **contractAddress**: `string`

***

### contractState

> `readonly` **contractState**: [`ContractState`](https://github.com/midnightntwrk/midnight-ledger)

***

### ledgerParametersBytes

> `readonly` **ledgerParametersBytes**: [`LedgerParametersOption`](../type-aliases/LedgerParametersOption.md)

The ledger parameters of the block this call is built against, or
[INITIAL\_LEDGER\_PARAMETERS](../variables/INITIAL_LEDGER_PARAMETERS.md). The transcript is partitioned against them.

***

### transcript

> `readonly` **transcript**: [`TranscriptPojo`](TranscriptPojo.md)
