[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / AnySubmittedCallTx

# Type Alias: AnySubmittedCallTx

> **AnySubmittedCallTx** = `Omit`\<[`Ledger9SubmittedCallTx`](../interfaces/Ledger9SubmittedCallTx.md)\<[`Contract.Any`](https://github.com/midnightntwrk/compact-js), [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<[`Contract.Any`](https://github.com/midnightntwrk/compact-js)\>\>, `"callTxData"`\> & `object` \| `Omit`\<[`Ledger10SubmittedCallTx`](../interfaces/Ledger10SubmittedCallTx.md)\<[`Contract.Any`](https://github.com/midnightntwrk/compact-js), [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<[`Contract.Any`](https://github.com/midnightntwrk/compact-js)\>\>, `"callTxData"`\> & `object` \| [`Ledger8SubmittedCallTx`](../interfaces/Ledger8SubmittedCallTx.md)\<[`Ledger8Contract`](../interfaces/Ledger8Contract.md), [`Ledger8CircuitId`](Ledger8CircuitId.md)\<[`Ledger8Contract`](../interfaces/Ledger8Contract.md)\>\>

A submitted, not yet finalized circuit call of any contract, in either era. Its `result` and
`nextPrivateState` are `unknown`. Narrow it with `isLedger8Result`.
