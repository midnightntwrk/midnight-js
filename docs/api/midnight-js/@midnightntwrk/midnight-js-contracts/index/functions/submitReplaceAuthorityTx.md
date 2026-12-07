[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / submitReplaceAuthorityTx

# Function: submitReplaceAuthorityTx()

## Call Signature

> **submitReplaceAuthorityTx**\<`C`\>(`providers`, `compiledContract`, `contractAddress`): (`newAuthority`) => `Promise`\<[`Ledger8FinalizedMaintenanceTxData`](../interfaces/Ledger8FinalizedMaintenanceTxData.md)\>

Constructs and submits a transaction that replaces the maintenance
authority stored on the blockchain for this contract. After the transaction is
finalized, the current signing key stored in the given private state provider
is overwritten with the given new authority key.

## Transaction Execution Phases

Midnight transactions execute in two phases:
1. **Guaranteed phase**: If failure occurs, the transaction is NOT included in the blockchain
2. **Fallible phase**: If failure occurs, the transaction IS recorded on-chain as a partial success

## Failure Behavior

**Guaranteed Phase Failure:**
- Transaction is rejected and not included in the blockchain
- `TxFailedError` is thrown with transaction data
- Signing key in private state provider is NOT updated (remains as current authority)
- Contract authority on-chain remains unchanged

**Fallible Phase Failure:**
- Transaction is recorded on-chain with non-`SucceedEntirely` status
- `TxFailedError` is thrown with transaction data
- Signing key in private state provider is NOT updated (remains as current authority)
- Contract authority on-chain remains unchanged: maintenance runs in the fallible phase, unless the record holds another fallible segment; then the message says it may have landed
- Transaction appears in blockchain history as partial success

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

The address of the contract for which the maintenance
                       authority should be updated.

### Returns

A function that takes the signing key of the new contract maintenance authority and
         resolves with the finalized transaction data under `public`, tagged with the pipeline's
         `era`, or rejects if an error occurs along the way.

(`newAuthority`) => `Promise`\<[`Ledger8FinalizedMaintenanceTxData`](../interfaces/Ledger8FinalizedMaintenanceTxData.md)\>

### Throws

When transaction fails in either guaranteed or fallible phase.
        The error contains the finalized transaction data for debugging. Raised by both eras;
        `record.era` tells which. The error carries the new key as `signingKey`.

### Throws

with reason `'ledger8-maintenance-on-ledger9-network'` When a ledger 8 artifact is used after the fork.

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

TODO: There are at least three options we should support in the future:
      1. Replace authority and maintain key (current).
      2. Replace authority and do not maintain key.
      3. Add additional authorities and maintain original key.

## Call Signature

> **submitReplaceAuthorityTx**\<`C`\>(`providers`, `compiledContract`, `contractAddress`): (`newAuthority`) => `Promise`\<[`Ledger9FinalizedMaintenanceTxData`](../interfaces/Ledger9FinalizedMaintenanceTxData.md)\>

Constructs and submits a transaction that replaces the maintenance
authority stored on the blockchain for this contract. After the transaction is
finalized, the current signing key stored in the given private state provider
is overwritten with the given new authority key.

## Transaction Execution Phases

Midnight transactions execute in two phases:
1. **Guaranteed phase**: If failure occurs, the transaction is NOT included in the blockchain
2. **Fallible phase**: If failure occurs, the transaction IS recorded on-chain as a partial success

## Failure Behavior

**Guaranteed Phase Failure:**
- Transaction is rejected and not included in the blockchain
- `TxFailedError` is thrown with transaction data
- Signing key in private state provider is NOT updated (remains as current authority)
- Contract authority on-chain remains unchanged

**Fallible Phase Failure:**
- Transaction is recorded on-chain with non-`SucceedEntirely` status
- `TxFailedError` is thrown with transaction data
- Signing key in private state provider is NOT updated (remains as current authority)
- Contract authority on-chain remains unchanged: maintenance runs in the fallible phase, unless the record holds another fallible segment; then the message says it may have landed
- Transaction appears in blockchain history as partial success

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)

The providers to use to manage the transaction lifecycle.

#### compiledContract

[`CompiledContract`](https://github.com/midnightntwrk/compact-js)\<`C`, `any`\>

The contract whose maintenance authority should be replaced.

#### contractAddress

`string`

The address of the contract for which the maintenance
                       authority should be updated.

### Returns

A function that takes the signing key of the new contract maintenance authority and
         resolves with the finalized transaction data under `public`, tagged with the pipeline's
         `era`, or rejects if an error occurs along the way.

(`newAuthority`) => `Promise`\<[`Ledger9FinalizedMaintenanceTxData`](../interfaces/Ledger9FinalizedMaintenanceTxData.md)\>

### Throws

When transaction fails in either guaranteed or fallible phase.
        The error contains the finalized transaction data for debugging. Raised by both eras;
        `record.era` tells which. The error carries the new key as `signingKey`.

### Throws

with reason `'ledger8-maintenance-on-ledger9-network'` When a ledger 8 artifact is used after the fork.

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

TODO: There are at least three options we should support in the future:
      1. Replace authority and maintain key (current).
      2. Replace authority and do not maintain key.
      3. Add additional authorities and maintain original key.
