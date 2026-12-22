[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / ComposeOption

# Type Alias: ComposeOption

> **ComposeOption** = `"calls"` \| `"contractStateBytes"` \| `"guaranteedZswapOfferBytes"` \| `"ledgerParametersBytes"` \| `"networkId"` \| `"newSigningKey"` \| `"signingKey"` \| `"ttl"` \| `"verifierKeys"` \| `"zswapOffer"`

Which option handed to a composition leg was unusable:
- `'contractStateBytes'` — the era's decoder rejects the state, or (from
  `reexpressOperationsForLedger9`) no entry point carries a verifier key.
- `'guaranteedZswapOfferBytes'` — the era's decoder rejects a deploy's offer bytes.
- `'ledgerParametersBytes'` — the era cannot read the ledger parameters.
- `'networkId'` — the network id is empty; the ledger would bake it in and
  the transaction would fail only at submission.
- `'ttl'` — the time-to-live is an Invalid Date, which the ledger records as
  the Unix epoch: already expired.
- `'calls'` — ledger 8 composes exactly one call (cross-contract calls are ledger 9 only).
- `'verifierKeys'` — no verifier-key map. Ledger 8 deploys always need it;
  ledger 9 needs it only for a state that still declares a blank-keyed entry point.
- `'signingKey'` / `'newSigningKey'` — the key is not the 32 bytes of hex the
  era's runtime reads.
- `'zswapOffer'` — the era's decoder rejects the bytes a call's offer factory
  returned; pass that era's own offer serialization.

## See

 - [ComposeRefusalOrder](../../documents/ComposeRefusalOrder.md)
 - [VerifierKeys](../../documents/VerifierKeys.md)
