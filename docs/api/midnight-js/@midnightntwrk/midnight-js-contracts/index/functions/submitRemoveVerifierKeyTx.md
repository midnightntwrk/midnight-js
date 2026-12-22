[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / submitRemoveVerifierKeyTx

# Function: submitRemoveVerifierKeyTx()

## Call Signature

> **submitRemoveVerifierKeyTx**\<`C`\>(`providers`, `compiledContract`, `contractAddress`, `circuitId`): `Promise`\<[`Ledger8FinalizedMaintenanceTxData`](../interfaces/Ledger8FinalizedMaintenanceTxData.md)\>

Constructs and submits a transaction that removes the current verifier key stored
on the blockchain for the given circuit ID at the given contract address.

On any status but `SucceedEntirely` the update was not applied, unless the record holds another
fallible segment (the message then says it may have landed); see
`docs/guides/submitting-transactions-and-handling-failure.md`.

### Type Parameters

#### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)\<`unknown`\>

### Parameters

#### providers

[`Ledger8ContractProviders`](../type-aliases/Ledger8ContractProviders.md)\<`C`, [`Ledger8CircuitId`](../type-aliases/Ledger8CircuitId.md)\<`C`\>\>

The providers to use to manage the transaction lifecycle.

#### compiledContract

`C`

The contract the circuit belongs to.

#### contractAddress

`string`

The address of the contract containing the circuit for which
                       the verifier key should be removed.

#### circuitId

[`Ledger8CircuitId`](../type-aliases/Ledger8CircuitId.md)\<`C`\>

The circuit for which the verifier key should be removed.

### Returns

`Promise`\<[`Ledger8FinalizedMaintenanceTxData`](../interfaces/Ledger8FinalizedMaintenanceTxData.md)\>

A promise that resolves with the finalized transaction data under `public`, tagged
         with the pipeline's `era`, or rejects if an error occurs along the way.

### Throws

When the chain records the update with a non-success status; the update
        was not applied. Raised by both eras; `record.era` tells which.

### Throws

with reason `'ledger8-maintenance-on-ledger9-network'` When a ledger 8 artifact is used after the fork.

### Throws

with reason `'unavailable'` When the ledger 8 overload finds no usable key.

### Throws

When the ledger 8 overload holds a key that is not
        the contract's maintenance authority. Raised before anything is proven.

### Throws

When the contract state, or the ledger 8 artifact, declares no
        such circuit. Raised before anything is composed.

### Throws

When the circuit's verifier key slot holds no key. Raised before
        anything is composed.

TODO: rotate verifier keys automatically through the ZK config provider (store key versions).

## Call Signature

> **submitRemoveVerifierKeyTx**\<`C`\>(`providers`, `compiledContract`, `contractAddress`, `circuitId`): `Promise`\<[`Ledger9FinalizedMaintenanceTxData`](../interfaces/Ledger9FinalizedMaintenanceTxData.md) \| [`Ledger10FinalizedMaintenanceTxData`](../interfaces/Ledger10FinalizedMaintenanceTxData.md)\>

Constructs and submits a transaction that removes the current verifier key stored
on the blockchain for the given circuit ID at the given contract address.

On any status but `SucceedEntirely` the update was not applied, unless the record holds another
fallible segment (the message then says it may have landed); see
`docs/guides/submitting-transactions-and-handling-failure.md`.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

`ContainerContractProviders`

The providers to use to manage the transaction lifecycle.

#### compiledContract

[`CompiledContract`](https://github.com/midnightntwrk/compact-js)\<`C`, `any`\>

The contract the circuit belongs to.

#### contractAddress

`string`

The address of the contract containing the circuit for which
                       the verifier key should be removed.

#### circuitId

[`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

The circuit for which the verifier key should be removed.

### Returns

`Promise`\<[`Ledger9FinalizedMaintenanceTxData`](../interfaces/Ledger9FinalizedMaintenanceTxData.md) \| [`Ledger10FinalizedMaintenanceTxData`](../interfaces/Ledger10FinalizedMaintenanceTxData.md)\>

A promise that resolves with the finalized transaction data under `public`, tagged
         with the pipeline's `era`, or rejects if an error occurs along the way.

### Throws

When the chain records the update with a non-success status; the update
        was not applied. Raised by both eras; `record.era` tells which.

### Throws

with reason `'ledger8-maintenance-on-ledger9-network'` When a ledger 8 artifact is used after the fork.

### Throws

with reason `'unavailable'` When the ledger 8 overload finds no usable key.

### Throws

When the ledger 8 overload holds a key that is not
        the contract's maintenance authority. Raised before anything is proven.

### Throws

When the contract state, or the ledger 8 artifact, declares no
        such circuit. Raised before anything is composed.

### Throws

When the circuit's verifier key slot holds no key. Raised before
        anything is composed.

TODO: rotate verifier keys automatically through the ZK config provider (store key versions).
