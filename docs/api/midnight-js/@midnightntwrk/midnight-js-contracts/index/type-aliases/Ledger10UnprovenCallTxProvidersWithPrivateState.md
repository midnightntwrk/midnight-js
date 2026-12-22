[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnprovenCallTxProvidersWithPrivateState

# Type Alias: Ledger10UnprovenCallTxProvidersWithPrivateState\<C\>

> **Ledger10UnprovenCallTxProvidersWithPrivateState**\<`C`\> = [`Ledger10UnprovenCallTxProvidersBase`](Ledger10UnprovenCallTxProvidersBase.md) & `Pick`\<[`Ledger10ContractProviders`](Ledger10ContractProviders.md)\<`C`\>, `"privateStateProvider"`\>

Same providers as [Ledger10UnprovenCallTxProvidersBase](Ledger10UnprovenCallTxProvidersBase.md) with an additional private
state provider to store the new private state resulting from the circuit call -
only used when creating a call transaction for a contract with a private state.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)
