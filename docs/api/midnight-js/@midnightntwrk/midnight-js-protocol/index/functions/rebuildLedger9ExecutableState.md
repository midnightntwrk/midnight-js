[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / rebuildLedger9ExecutableState

# Function: rebuildLedger9ExecutableState()

> **rebuildLedger9ExecutableState**(`contractState`): `Uint8Array`

Rebuilds the contract state a ledger 9 circuit executes against, from state a LATER ledger wrote.

Needed because the contract-state tag is distinct per era — ledger 9 writes
`contract-state[v8]` and ledger 10 writes `contract-state[v9]`, asserted distinct at compile time
in `../shared/state-tags.ts` — so a ledger 9 runtime cannot read a ledger 10 state's bytes
directly. Its ledger parameters and zswap chain state need no such rebuild: those two tags ARE
shared across the eras.

Returns bytes rather than a handle, so the caller decodes with its own runtime (ADR 0020) — in
practice `compact-runtime-v1`, which reads this ledger's contract-state serialization.

The rebuilt state carries the data, the balances and the operation registry. It does NOT carry
the maintenance authority, which `ContractStatePojo` does not record: this state is for EXECUTING
a circuit, never for signing a maintenance update.

## Parameters

### contractState

[`ContractStatePojo`](../interfaces/ContractStatePojo.md)

The state as the serving era's facade decoded it.

## Returns

`Uint8Array`

The serialized ledger 9 contract state.

## Throws

StateConversionFailedError at stage `'state conversion'` if the state carries no usable
balance, or if the ledger 9 runtime refuses the decoded state value or a verifier key blob.
