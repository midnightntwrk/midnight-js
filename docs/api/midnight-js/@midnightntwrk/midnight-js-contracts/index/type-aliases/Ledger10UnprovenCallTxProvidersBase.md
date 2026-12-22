[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnprovenCallTxProvidersBase

# Type Alias: Ledger10UnprovenCallTxProvidersBase

> **Ledger10UnprovenCallTxProvidersBase** = `Pick`\<[`MidnightProviders`](../../../midnight-js/types/interfaces/MidnightProviders.md)\<[`AnyProvableCircuitId`](../../../midnight-js/types/type-aliases/AnyProvableCircuitId.md), [`PrivateStateId`](../../../midnight-js/types/type-aliases/PrivateStateId.md), `unknown`, `ContractModuleProvider10`\>, `"zkConfigProvider"` \| `"publicDataProvider"` \| `"walletProvider"` \| `"contractModuleProvider"` \| `"config"`\>

[UnprovenCallTxProvidersBase](UnprovenCallTxProvidersBase.md) for ledger 10. Separate because `contractModuleProvider`
resolves a cross-contract callee to a module of the era's own runtime.
