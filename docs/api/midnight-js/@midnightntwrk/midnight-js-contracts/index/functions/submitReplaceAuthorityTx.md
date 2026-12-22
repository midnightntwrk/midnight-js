[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / submitReplaceAuthorityTx

# Function: submitReplaceAuthorityTx()

## Call Signature

> **submitReplaceAuthorityTx**\<`C`\>(`providers`, `compiledContract`, `contractAddress`): (`newAuthority`) => `Promise`\<[`Ledger8FinalizedMaintenanceTxData`](../interfaces/Ledger8FinalizedMaintenanceTxData.md)\>

Constructs and submits a transaction that replaces the contract's maintenance authority, then
overwrites the stored signing key with the new one. On any status but `SucceedEntirely` the
stored key is unchanged and the update was not applied, unless the record holds another fallible
segment (the message then says it may have landed); see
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

The contract whose maintenance authority should be replaced.

#### contractAddress

`string`

The address of the contract whose authority should be replaced.

### Returns

A function that takes the signing key of the new contract maintenance authority and
         resolves with the finalized transaction data under `public`, tagged with the pipeline's
         `era`, or rejects if an error occurs along the way.

(`newAuthority`) => `Promise`\<[`Ledger8FinalizedMaintenanceTxData`](../interfaces/Ledger8FinalizedMaintenanceTxData.md)\>

### Throws

When the chain records the update with a non-success status; the update
        was not applied. Raised by both eras; `record.era` tells which. The error carries the new key as `signingKey`.

### Throws

with reason `'ledger8-maintenance-on-ledger9-network'`,
        `'ledger8-maintenance-on-ledger10-network'` or `'ledger9-maintenance-on-ledger10-network'`
        When the artifact's era is older than the head: maintenance is composed by the artifact's
        own era, so it must match the head. The reason names the PAIR, and `detail` carries both eras.

### Throws

with reason `'ledger9-artifact-on-ledger8-network'`,
        `'ledger10-artifact-on-ledger8-network'` or `'ledger10-artifact-on-ledger9-network'` When
        the artifact's era is newer than the head.

### Throws

with reason `'unusable'` When the ledger 8 overload is given a new key that era
        cannot sign with. Raised before anything is composed.

### Throws

with reason `'unavailable'` When the ledger 8 overload finds no usable current key.

### Throws

When the ledger 8 overload holds a key that is not
        the contract's maintenance authority. Raised before anything is proven.

### Throws

with operation `'replace-authority'` When a ledger 8 replacement was confirmed and the
        store then refused the new key. It carries the key.

### Throws

with operation `'replace-authority'` When a ledger 8 replacement was submitted but
        whether it landed could not be confirmed. It carries the new key, which was not stored.

### Throws

When the replacement could not be confirmed.
        The error carries the new key. Check the on-chain authority before storing it.

### Throws

When the replacement was confirmed but
        the store refused the new key. The error carries the new key.

TODO: support replacing the authority without keeping the key, and adding authorities.

## Call Signature

> **submitReplaceAuthorityTx**\<`C`\>(`providers`, `compiledContract`, `contractAddress`): (`newAuthority`) => `Promise`\<[`Ledger9FinalizedMaintenanceTxData`](../interfaces/Ledger9FinalizedMaintenanceTxData.md) \| [`Ledger10FinalizedMaintenanceTxData`](../interfaces/Ledger10FinalizedMaintenanceTxData.md)\>

Constructs and submits a transaction that replaces the contract's maintenance authority, then
overwrites the stored signing key with the new one. On any status but `SucceedEntirely` the
stored key is unchanged and the update was not applied, unless the record holds another fallible
segment (the message then says it may have landed); see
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

The contract whose maintenance authority should be replaced.

#### contractAddress

`string`

The address of the contract whose authority should be replaced.

### Returns

A function that takes the signing key of the new contract maintenance authority and
         resolves with the finalized transaction data under `public`, tagged with the pipeline's
         `era`, or rejects if an error occurs along the way.

(`newAuthority`) => `Promise`\<[`Ledger9FinalizedMaintenanceTxData`](../interfaces/Ledger9FinalizedMaintenanceTxData.md) \| [`Ledger10FinalizedMaintenanceTxData`](../interfaces/Ledger10FinalizedMaintenanceTxData.md)\>

### Throws

When the chain records the update with a non-success status; the update
        was not applied. Raised by both eras; `record.era` tells which. The error carries the new key as `signingKey`.

### Throws

with reason `'ledger8-maintenance-on-ledger9-network'`,
        `'ledger8-maintenance-on-ledger10-network'` or `'ledger9-maintenance-on-ledger10-network'`
        When the artifact's era is older than the head: maintenance is composed by the artifact's
        own era, so it must match the head. The reason names the PAIR, and `detail` carries both eras.

### Throws

with reason `'ledger9-artifact-on-ledger8-network'`,
        `'ledger10-artifact-on-ledger8-network'` or `'ledger10-artifact-on-ledger9-network'` When
        the artifact's era is newer than the head.

### Throws

with reason `'unusable'` When the ledger 8 overload is given a new key that era
        cannot sign with. Raised before anything is composed.

### Throws

with reason `'unavailable'` When the ledger 8 overload finds no usable current key.

### Throws

When the ledger 8 overload holds a key that is not
        the contract's maintenance authority. Raised before anything is proven.

### Throws

with operation `'replace-authority'` When a ledger 8 replacement was confirmed and the
        store then refused the new key. It carries the key.

### Throws

with operation `'replace-authority'` When a ledger 8 replacement was submitted but
        whether it landed could not be confirmed. It carries the new key, which was not stored.

### Throws

When the replacement could not be confirmed.
        The error carries the new key. Check the on-chain authority before storing it.

### Throws

When the replacement was confirmed but
        the store refused the new key. The error carries the new key.

TODO: support replacing the authority without keeping the key, and adding authorities.
