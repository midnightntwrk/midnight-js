[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / ComposeStage

# Type Alias: ComposeStage

> **ComposeStage** = `"wrap-call"` \| `"call-empty"` \| `"call-transcript-empty"` \| `"call-partition-context"` \| `"call-partition"` \| `"call-prototype"` \| `"call-dust-payout"` \| `"call-unsupported-payout"` \| `"call-operation"` \| `"call-contract-state"` \| `"call-verifier-key"` \| `"deploy-verifier-key"` \| `"deploy-unknown-circuit"` \| `"deploy-ambiguous-circuit"` \| `"deploy-verifier-key-blob"` \| `"maintenance-update"`

Which composition step [ComposeFailedError](../classes/ComposeFailedError.md) failed at. Stages marked
"cause" carry the refusing library's own failure on `cause`.

- `'call-empty'` — no calls were requested; names [NO\_CIRCUIT](../variables/NO_CIRCUIT.md).
- `'call-operation'` — the contract state registers no operation for the circuit.
- `'call-verifier-key'` — the circuit's operation carries no verifier key.
- `'call-contract-state'` — the pre-call state cannot be bridged into the era (cause).
- `'call-transcript-empty'` — a supplied transcript pair has neither half.
- `'call-partition-context'` — the era rejects the call's recorded query context (cause).
- `'call-partition'` — the ledger rejects the transcript while partitioning it (cause).
- `'call-prototype'` — the ledger rejects the call's own inputs (cause).
- `'call-dust-payout'` — an unshielded spend to a user address in DUST.
- `'call-unsupported-payout'` — an unshielded spend to a user address in a token type that
  cannot be paid out as an unshielded UTXO (a shielded token type today).
- `'deploy-verifier-key'` — no verifier key for a circuit the state declares.
- `'deploy-unknown-circuit'` — the key map names a circuit the state does not declare.
- `'deploy-ambiguous-circuit'` — two declared entry points share one name.
- `'deploy-verifier-key-blob'` — the ledger rejects the key bytes for a circuit (cause).
- `'maintenance-update'` — the update cannot be built, signed or wrapped; names
  [NO\_CIRCUIT](../variables/NO_CIRCUIT.md) for an authority replacement (cause).
- `'wrap-call'` — the keep-state leg finds no operation for the transcript's circuit.

The era is on the error's `version` field. `'wrap-call'` is raised only for
`'v9'` and `'maintenance-update'` only for `'v8'`; every other stage on both.

## See

 - [ComposeRefusalOrder](../../documents/ComposeRefusalOrder.md)
 - [VerifierKeys](../../documents/VerifierKeys.md)
