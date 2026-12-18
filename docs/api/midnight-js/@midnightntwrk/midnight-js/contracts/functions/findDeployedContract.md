[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / findDeployedContract

# Function: findDeployedContract()

## Call Signature

> **findDeployedContract**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger8FoundContract`](../interfaces/Ledger8FoundContract.md)\<`C`\>\>

The ledger 8 overload. Accepts a contract produced by the PREVIOUS Compact toolchain, passed as
the raw contract instance rather than inside a `CompiledContract` container.

Nothing is composed or submitted. It reads the network's ledger version, checks the fetched
state's version tag against it, and byte-matches every local verifier key against the slot the
chain holds, so a mismatch is caught at attach time.

It writes locally: `initialPrivateState` with `privateStateId` is stored under that id; see
[PrivateStatePairing](../../documents/PrivateStatePairing.md) for the refused combinations. The deploy record is returned
era-tagged, so narrow it on `era` before reading `tx`.

### Type Parameters

#### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)\<`unknown`\>

### Parameters

#### providers

[`Ledger8ContractProviders`](../type-aliases/Ledger8ContractProviders.md)\<`C`, [`Ledger8CircuitId`](../type-aliases/Ledger8CircuitId.md)\<`C`\>\>

#### options

[`Ledger8FindDeployedContractOptions`](../interfaces/Ledger8FindDeployedContractOptions.md)\<`C`\>

### Returns

`Promise`\<[`Ledger8FoundContract`](../interfaces/Ledger8FoundContract.md)\<`C`\>\>

### Throws

IncompleteFindContractPrivateStateConfig if an `initialPrivateState` is supplied with no
        `privateStateId` to store it under.

### Throws

InvalidArgumentError if `privateStateId` is present with an undefined value.

### Throws

PrivateStateNotFoundError if a `privateStateId` is given without `initialPrivateState`
        and nothing is stored under it.

### See

[OverloadTyping](../../documents/OverloadTyping.md)

## Call Signature

> **findDeployedContract**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger9FoundContract`](../interfaces/Ledger9FoundContract.md)\<`C`\> \| [`Ledger10FoundContract`](../interfaces/Ledger10FoundContract.md)\<`C`\>\>

Attaches to a deployed contract that declares no private state.

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`, [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>, `unknown`\>

#### options

[`Ledger9FindDeployedContractOptionsBase`](../interfaces/Ledger9FindDeployedContractOptionsBase.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9FoundContract`](../interfaces/Ledger9FoundContract.md)\<`C`\> \| [`Ledger10FoundContract`](../interfaces/Ledger10FoundContract.md)\<`C`\>\>

## Call Signature

> **findDeployedContract**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger9FoundContract`](../interfaces/Ledger9FoundContract.md)\<`C`\> \| [`Ledger10FoundContract`](../interfaces/Ledger10FoundContract.md)\<`C`\>\>

Attaches to a deployed contract, reusing the private state already stored at `privateStateId`.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`\>

#### options

[`Ledger9FindDeployedContractOptionsExistingPrivateState`](../interfaces/Ledger9FindDeployedContractOptionsExistingPrivateState.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9FoundContract`](../interfaces/Ledger9FoundContract.md)\<`C`\> \| [`Ledger10FoundContract`](../interfaces/Ledger10FoundContract.md)\<`C`\>\>

## Call Signature

> **findDeployedContract**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger9FoundContract`](../interfaces/Ledger9FoundContract.md)\<`C`\> \| [`Ledger10FoundContract`](../interfaces/Ledger10FoundContract.md)\<`C`\>\>

Attaches to a deployed contract, storing the given `initialPrivateState` at `privateStateId`.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`\>

#### options

[`Ledger9FindDeployedContractOptionsStorePrivateState`](../interfaces/Ledger9FindDeployedContractOptionsStorePrivateState.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9FoundContract`](../interfaces/Ledger9FoundContract.md)\<`C`\> \| [`Ledger10FoundContract`](../interfaces/Ledger10FoundContract.md)\<`C`\>\>
