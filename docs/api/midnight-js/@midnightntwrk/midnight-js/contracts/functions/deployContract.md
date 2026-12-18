[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / deployContract

# Function: deployContract()

## Call Signature

> **deployContract**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger8DeployedContract`](../interfaces/Ledger8DeployedContract.md)\<`C`\>\>

The ledger 8 overload. Accepts a contract produced by the PREVIOUS Compact toolchain, passed as
the raw contract instance rather than inside a `CompiledContract` container.

Works only before the fork: after it, a ledger 8 artifact is refused with `EraMismatchError`
(reason `'ledger8-deploy-on-ledger9-network'`). Recompile with the current toolchain to deploy;
the ledger 8 artifact keeps working for calls against contracts deployed before the fork.

A verifier key is registered for every entry point the artifact declares. The maintenance
authority is one key at threshold 1: `options.signingKey`, or a freshly sampled key. After the
chain records the deployment it is stored against the address through
`providers.privateStateProvider` and reported at `deployTxData.private.signingKey`. That store is
the only copy besides the returned handle: the key is not on chain, so losing it means the
contract can never be maintained.

### Type Parameters

#### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)\<`unknown`\>

### Parameters

#### providers

[`Ledger8ContractProviders`](../type-aliases/Ledger8ContractProviders.md)\<`C`, [`Ledger8CircuitId`](../type-aliases/Ledger8CircuitId.md)\<`C`\>\>

#### options

[`Ledger8DeployContractOptions`](../type-aliases/Ledger8DeployContractOptions.md)\<`C`\>

### Returns

`Promise`\<[`Ledger8DeployedContract`](../interfaces/Ledger8DeployedContract.md)\<`C`\>\>

### See

 - [OverloadTyping](../../documents/OverloadTyping.md)
 - [KeepStatePipeline](../../documents/KeepStatePipeline.md)

## Call Signature

> **deployContract**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger9DeployedContract`](../interfaces/Ledger9DeployedContract.md)\<`C`\> \| [`Ledger10DeployedContract`](../interfaces/Ledger10DeployedContract.md)\<`C`\>\>

Deploys a contract that declares no private state, so no private state id is required.

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`, [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>, `unknown`\>

#### options

[`Ledger9DeployContractOptionsBase`](../type-aliases/Ledger9DeployContractOptionsBase.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9DeployedContract`](../interfaces/Ledger9DeployedContract.md)\<`C`\> \| [`Ledger10DeployedContract`](../interfaces/Ledger10DeployedContract.md)\<`C`\>\>

## Call Signature

> **deployContract**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger9DeployedContract`](../interfaces/Ledger9DeployedContract.md)\<`C`\> \| [`Ledger10DeployedContract`](../interfaces/Ledger10DeployedContract.md)\<`C`\>\>

Deploys a contract that declares private state, naming where to store the initial state.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`\>

#### options

[`Ledger9DeployContractOptionsWithPrivateState`](../type-aliases/Ledger9DeployContractOptionsWithPrivateState.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9DeployedContract`](../interfaces/Ledger9DeployedContract.md)\<`C`\> \| [`Ledger10DeployedContract`](../interfaces/Ledger10DeployedContract.md)\<`C`\>\>
