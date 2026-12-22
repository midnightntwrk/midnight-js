[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10TransactionContext

# Interface: Ledger10TransactionContext\<C, PCK\>

Encapsulates the context for managing a scoped ledger 10 contract transaction.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\> = [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## Properties

### \[MergeUnsubmittedCallTxData\]

> `readonly` **\[MergeUnsubmittedCallTxData\]**: (`circuitId`, `callData`, `privateStateTarget?`) => `void`

#### Parameters

##### circuitId

`PCK`

##### callData

[`Ledger10UnsubmittedCallTxData`](Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>

##### privateStateTarget?

`PrivateStateTarget`

#### Returns

`void`

***

### \[ScopeEra\]

> `readonly` **\[ScopeEra\]**: `"v10"`

***

### \[Submit\]

> `readonly` **\[Submit\]**: () => `Promise`\<[`Ledger10FinalizedCallTxData`](Ledger10FinalizedCallTxData.md)\<`C`, `PCK`\>\>

#### Returns

`Promise`\<[`Ledger10FinalizedCallTxData`](Ledger10FinalizedCallTxData.md)\<`C`, `PCK`\>\>

***

### \[TypeId\]

> `readonly` **\[TypeId\]**: *typeof* `TypeId`

## Methods

### getAdditionalMappings()

> **getAdditionalMappings**(): `ReadonlyMap`\<`string`, `string`\> \| `undefined`

Gets the additional scoped [CoinPublicKey](https://github.com/midnightntwrk/midnight-ledger) to [EncPublicKey](https://github.com/midnightntwrk/midnight-ledger) mappings.

#### Returns

`ReadonlyMap`\<`string`, `string`\> \| `undefined`

A `ReadonlyMap`<[CoinPublicKey](https://github.com/midnightntwrk/midnight-ledger), [EncPublicKey](https://github.com/midnightntwrk/midnight-ledger)> instance, or `undefined` if no additional
mappings were specified for the current transaction context.

***

### getCurrentStates()

> **getCurrentStates**(): [`PublicStatesRead`](../../../midnight-js/types/interfaces/PublicStatesRead.md) \| `undefined`

Gets the public states of the contract within the transaction context, as bytes. Decode them with
your own runtime, as with `getStates`: `states.contractState.deserialize({ v10: ContractState })`.

#### Returns

[`PublicStatesRead`](../../../midnight-js/types/interfaces/PublicStatesRead.md) \| `undefined`

The public states, or `undefined` if circuit calls are yet to be made.

#### Remarks

The contract state is the unsubmitted _running_ state of the contract within the transaction context,
reflecting any unsubmitted circuit calls made to the contract during the scope of the transaction. The
ledger parameters and the zswap chain state are those of the block the scope was first read at. The
running private state is `getLastUnsubmittedCallTxDataToTransact()?.[0].private.nextPrivateState`.

***

### getLastUnsubmittedCallTxDataToTransact()

> **getLastUnsubmittedCallTxDataToTransact**(): \[[`Ledger10UnsubmittedCallTxData`](Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>, `string`?\] \| `undefined`

Gets the last unsubmitted call transaction data.

#### Returns

\[[`Ledger10UnsubmittedCallTxData`](Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>, `string`?\] \| `undefined`

A tuple containing an [Ledger10UnsubmittedCallTxData](Ledger10UnsubmittedCallTxData.md) instance, and an optional private state
ID, or `undefined` if circuit calls are yet to be made.
