[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10ContractProviders

# Type Alias: Ledger10ContractProviders\<C, PCK, PS\>

> **Ledger10ContractProviders**\<`C`, `PCK`, `PS`\> = [`MidnightProviders`](../../../midnight-js/types/interfaces/MidnightProviders.md)\<`PCK`, [`PrivateStateId`](../../../midnight-js/types/type-aliases/PrivateStateId.md), `PS`, `ContractModuleProvider10`\>

Convenience type for representing the set of providers necessary to use
a given ledger 10 contract.

Supply a `contractModuleProvider` for the ledger 10 Compact runtime when the
contract calls other contracts. See ADR 0033.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js) = [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\> = [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

### PS

`PS` = [`Contract.PrivateState`](https://github.com/midnightntwrk/compact-js)\<`C`\>
