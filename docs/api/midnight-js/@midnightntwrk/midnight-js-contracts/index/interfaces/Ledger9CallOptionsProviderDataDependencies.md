[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9CallOptionsProviderDataDependencies

# Interface: Ledger9CallOptionsProviderDataDependencies

Data needed to build a ledger 9 call. Pass all three state values together from one
provider read or one `getCurrentStates()` snapshot for the same contract.

## Properties

### coinPublicKey

> `readonly` **coinPublicKey**: `string`

The Zswap public key of the current user.

***

### config

> `readonly` **config**: [`MidnightConfig`](../../../midnight-js/types/interfaces/MidnightConfig.md)

Network and transaction settings, normally `providers.config`.

***

### initialContractState

> `readonly` **initialContractState**: [`SerializedContractState`](../../../midnight-js/types/classes/SerializedContractState.md)

The contract state to run the circuit against. Use the state from the block or the scope's running state.

***

### initialZswapChainState

> `readonly` **initialZswapChainState**: [`SerializedZswapChainState`](../../../midnight-js/types/classes/SerializedZswapChainState.md)

The Zswap chain state to run the circuit against. Use the state from the original block.

***

### ledgerParameters

> `readonly` **ledgerParameters**: [`SerializedLedgerParameters`](../../../midnight-js/types/classes/SerializedLedgerParameters.md)

The ledger parameters from the original block.
