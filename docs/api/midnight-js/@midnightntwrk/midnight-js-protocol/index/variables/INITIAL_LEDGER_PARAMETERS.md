[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / INITIAL\_LEDGER\_PARAMETERS

# Variable: INITIAL\_LEDGER\_PARAMETERS

> `const` **INITIAL\_LEDGER\_PARAMETERS**: `"initial"` = `'initial'`

The sentinel that asks for the ledger's own INITIAL cost model instead of the chain's.

Wrong for any chain that has been running: the node then refuses the guaranteed segment with
`Transcript(Execution(OutOfGas))` after the proof is paid for. See the `VersionTaggedPayloads`
document of `@midnightntwrk/midnight-js-types`.
