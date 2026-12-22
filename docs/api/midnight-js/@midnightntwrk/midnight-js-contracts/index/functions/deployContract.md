[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / deployContract

# Function: deployContract()

Creates and submits a contract deployment transaction. This function is the entry point for the transaction
construction workflow and is used to create a [Ledger9DeployedContract](../interfaces/Ledger9DeployedContract.md) instance.

## Param

**providers**

The providers used to manage the transaction lifecycle.

## Param

**options**

Configuration.

## Throws

TxFailedError If the chain records the deployment with a non-success status, in either era.
        It carries the contract address, the signing key and the constructor's private state on
        `privateState`, unstored. The contract was not deployed, unless the message says it may
        have landed.

## Throws

EraMismatchError With the reasons of the artifact era read (`'unwrapped-ledger9-contract'`,
        `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
        `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`), before
        anything is built. Only the ZK config provider is asked; any other failure of it propagates unchanged.

## Throws

EraMismatchError With reason `'ledger8-deploy-on-ledger9-network'`,
        `'ledger8-deploy-on-ledger10-network'` or `'ledger9-deploy-on-ledger10-network'` for an
        artifact of an era older than the head: a deploy has no earlier history to preserve, so
        only a current-era artifact may deploy. Raised before the constructor runs or any verifier
        key is fetched. The reason names the PAIR, and `detail` carries both eras.

## Throws

EraMismatchError With reason `'ledger9-artifact-on-ledger8-network'`,
        `'ledger10-artifact-on-ledger8-network'` or `'ledger10-artifact-on-ledger9-network'` for an
        artifact newer than the head, after one network version read and before the constructor runs.

## Throws

Ledger8SigningKeyError With reason `'unusable'` if a ledger 8 deploy is given a `signingKey`
        that is not a `schnorr` key of 64 hex characters, before anything is composed.

## Throws

Ledger8UnconfirmedError With operation `'deploy'` if what the chain did with a submitted
        ledger 8 deployment cannot be confirmed (the record is unreadable, or from an era the head
        it composed on cannot have recorded). Carries the signing key; the failure is on `cause`.

## Throws

When a submitted deployment cannot be
        confirmed. The error carries the signing key and constructor's private state. Nothing was stored.

## Throws

When a confirmed deployment could not be
        stored locally. The error carries the signing key and private state.

## Throws

IncompleteDeployContractPrivateStateConfig If `privateStateId` is present without
        `initialPrivateState`, or `initialPrivateState` holds a value without `privateStateId`.
        Both eras, before any provider is touched.

## Throws

InvalidArgumentError If `privateStateId` is present with an undefined value. Both eras,
        before any provider is touched and ahead of the pairing refusal.

## See

[PrivateStatePairing](../../documents/PrivateStatePairing.md)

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

`ContainerContractProviders`\<`C`, [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>, `unknown`\>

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

`ContainerContractProviders`\<`C`\>

#### options

[`Ledger9DeployContractOptionsWithPrivateState`](../type-aliases/Ledger9DeployContractOptionsWithPrivateState.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9DeployedContract`](../interfaces/Ledger9DeployedContract.md)\<`C`\> \| [`Ledger10DeployedContract`](../interfaces/Ledger10DeployedContract.md)\<`C`\>\>
