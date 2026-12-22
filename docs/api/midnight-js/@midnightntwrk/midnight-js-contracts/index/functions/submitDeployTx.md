[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / submitDeployTx

# Function: submitDeployTx()

Creates and submits a deploy transaction for a contract of the era its artifacts declare. A
ledger 10 contract runs [submitLedger10DeployTx](submitLedger10DeployTx.md), a ledger 9 contract
[submitLedger9DeployTx](submitLedger9DeployTx.md), a ledger 8 contract [submitLedger8DeployTx](submitLedger8DeployTx.md);
their documentation covers the parameters and the privacy-sensitive result.

## Throws

IncompleteDeployContractPrivateStateConfig If `privateStateId` and `initialPrivateState`
        are not given together. Raised before any provider is touched.

## Throws

InvalidArgumentError If `privateStateId` is given as `undefined` or `null`. Raised before
        any provider is touched.

## Throws

EraMismatchError with the reasons of the artifact era read: `'unwrapped-ledger9-contract'`,
        `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
        `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`. Any other failure
        of the ZK config provider propagates unchanged.

## Throws

EraMismatchError with reason `'ledger9-artifact-on-ledger8-network'`,
        `'ledger10-artifact-on-ledger8-network'` or `'ledger10-artifact-on-ledger9-network'` for a
        contract whose artifacts are newer than the head, before anything is proven.

## Throws

EraMismatchError with reason `'ledger8-deploy-on-ledger9-network'`,
        `'ledger8-deploy-on-ledger10-network'` or `'ledger9-deploy-on-ledger10-network'` for a
        contract whose artifacts are older than the head: only a current-era artifact may deploy.
        The reason names the PAIR, and `detail` carries both eras.

## Call Signature

> **submitDeployTx**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger8FinalizedDeployTxData`](../interfaces/Ledger8FinalizedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)\<`unknown`\>

### Parameters

#### providers

[`Ledger8ContractProviders`](../type-aliases/Ledger8ContractProviders.md)\<`C`, [`Ledger8CircuitId`](../type-aliases/Ledger8CircuitId.md)\<`C`\>\>

#### options

[`Ledger8DeployContractOptions`](../type-aliases/Ledger8DeployContractOptions.md)\<`C`\>

### Returns

`Promise`\<[`Ledger8FinalizedDeployTxData`](../interfaces/Ledger8FinalizedDeployTxData.md)\<`C`\>\>

## Call Signature

> **submitDeployTx**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger9FinalizedDeployTxData`](../interfaces/Ledger9FinalizedDeployTxData.md)\<`C`\> \| [`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

### Parameters

#### providers

`ContainerContractProviders`\<`C`, [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>, `unknown`\>

#### options

[`Ledger9DeployTxOptionsBase`](../type-aliases/Ledger9DeployTxOptionsBase.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9FinalizedDeployTxData`](../interfaces/Ledger9FinalizedDeployTxData.md)\<`C`\> \| [`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>

## Call Signature

> **submitDeployTx**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger9FinalizedDeployTxData`](../interfaces/Ledger9FinalizedDeployTxData.md)\<`C`\> \| [`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

`ContainerContractProviders`\<`C`\>

#### options

[`Ledger9DeployTxOptionsWithPrivateStateId`](../type-aliases/Ledger9DeployTxOptionsWithPrivateStateId.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9FinalizedDeployTxData`](../interfaces/Ledger9FinalizedDeployTxData.md)\<`C`\> \| [`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>
