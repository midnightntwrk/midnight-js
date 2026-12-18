[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / FoundDeployTxPublicData

# Type Alias: FoundDeployTxPublicData

> **FoundDeployTxPublicData** = [`Ledger8FoundDeployTxPublicData`](../interfaces/Ledger8FoundDeployTxPublicData.md) \| [`Ledger9FinalizedDeployTxPublicData`](../interfaces/Ledger9FinalizedDeployTxPublicData.md) \| [`Ledger10FinalizedDeployTxPublicData`](../interfaces/Ledger10FinalizedDeployTxPublicData.md)

The public data of a deployment found on chain, discriminated by the ledger
era that recorded the deploy transaction. Narrow on `era` before reading
`tx`. `contractAddress` and `initialContractState` are present on both
variants; the era of `initialContractState` is its own, read it from the state.
