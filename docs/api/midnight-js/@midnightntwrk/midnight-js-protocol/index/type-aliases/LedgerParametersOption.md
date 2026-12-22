[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / LedgerParametersOption

# Type Alias: LedgerParametersOption

> **LedgerParametersOption** = `Uint8Array` \| *typeof* [`INITIAL_LEDGER_PARAMETERS`](../variables/INITIAL_LEDGER_PARAMETERS.md)

What a composer accepts for the block's ledger parameters: the chain's own serialized parameters,
or [INITIAL\_LEDGER\_PARAMETERS](../variables/INITIAL_LEDGER_PARAMETERS.md).

Pass the bytes from the SAME read as the contract state: the parameters are era-tagged and dated
per block, so a second read could answer for another block.
