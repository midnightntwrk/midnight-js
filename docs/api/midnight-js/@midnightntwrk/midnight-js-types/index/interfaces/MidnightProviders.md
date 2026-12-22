[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / MidnightProviders

# Interface: MidnightProviders\<PCK, PSI, PS, CMP\>

Set of providers needed for transaction construction and submission.

## Type Parameters

### PCK

`PCK` *extends* [`AnyProvableCircuitId`](../type-aliases/AnyProvableCircuitId.md) = [`AnyProvableCircuitId`](../type-aliases/AnyProvableCircuitId.md)

A union of string literal types representing the callable circuits.

### PSI

`PSI` *extends* [`PrivateStateId`](../type-aliases/PrivateStateId.md) = [`PrivateStateId`](../type-aliases/PrivateStateId.md)

Parameter indicating the private state ID, sometimes a union of string literals.

### PS

`PS` = `any`

Parameter indicating the private state type stored, sometimes a union of private state types.

### CMP

`CMP` = `ContractModuleProvider`

## Properties

### config

> `readonly` **config**: [`MidnightConfig`](MidnightConfig.md)

Network and transaction settings applied to every transaction built with this provider set.

***

### contractModuleProvider?

> `readonly` `optional` **contractModuleProvider?**: `CMP`

Resolves a cross-contract callee's address to the compiled module implementing it. Only the
application knows which modules it bundled, so there is no default; a circuit that makes a
cross-contract call without one fails naming the call it could not bind.

Typed by the era's own runtime: a module compiled against `compact-runtime-v1` is not one the
`compact-runtime-v2` executor can bind. Defaults to the ledger 8/9 runtime's, so every existing
provider set is unchanged.

***

### loggerProvider?

> `readonly` `optional` **loggerProvider?**: [`LoggerProvider`](LoggerProvider.md)

An optional logger that provides utilities for logging at given levels.

***

### midnightProvider

> `readonly` **midnightProvider**: [`MidnightProvider`](MidnightProvider.md)

Submits proven, balanced transactions to the network.

***

### privateStateProvider

> `readonly` **privateStateProvider**: [`PrivateStateProvider`](PrivateStateProvider.md)\<`PSI`, `PS`\>

Manages the private state of a contract.

***

### proofProvider

> `readonly` **proofProvider**: [`ProofProvider`](ProofProvider.md)

Creates proven, unbalanced transactions.

***

### publicDataProvider

> `readonly` **publicDataProvider**: [`PublicDataProvider`](PublicDataProvider.md)

Retrieves public data from the blockchain.

***

### walletProvider

> `readonly` **walletProvider**: [`WalletProvider`](WalletProvider.md)

Creates proven, balanced transactions.

***

### zkConfigProvider

> `readonly` **zkConfigProvider**: [`ZKConfigProvider`](../classes/ZKConfigProvider.md)\<`PCK`\>

Retrieves the ZK artifacts of a contract needed to create proofs.
