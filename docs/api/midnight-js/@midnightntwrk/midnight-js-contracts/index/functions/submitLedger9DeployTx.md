[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / submitLedger9DeployTx

# Function: submitLedger9DeployTx()

Creates and submits a deploy transaction for the given contract. On any status but
`SucceedEntirely` nothing is stored, the constructor's private state is on the error as
`privateState`, and the contract was not deployed, unless the message says it may have landed;
see `docs/guides/submitting-transactions-and-handling-failure.md`.

## Param

**providers**

The providers used to manage the deploy lifecycle.

## Param

**options**

Configuration.

## Throws

With reason `'contract-era-unsupported'` for a ledger 8 contract, and
        `'ledger8-artifacts-in-ledger9-container'` for a ledger 9 container whose artifacts declare
        ledger 8, before anything else.

## Throws

With reason `'ledger9-artifact-on-ledger8-network'` when the network is
        still on ledger 8. Raised after one network version read, before the constructor runs and
        before anything is proven.

## Throws

When the network version cannot be placed on the era timeline.
        A rejection of the network version read propagates unchanged.

## Throws

When the chain records the deployment with a non-success status. It
        carries the record, the contract address and the signing key; nothing is stored.

## Throws

When the deployment was submitted but could not be confirmed (the
        `submitTx` call failed, or the record could not be read). It carries the signing key and the constructor's
        private state; nothing is stored.

## Throws

When the deployment was confirmed but the store refused a write. The
        signing key is written first; the error carries it and the private state.

## Throws

When `privateStateId` is present without
        `initialPrivateState`, or `initialPrivateState` holds a value without `privateStateId`.
        Raised before anything is built or submitted.

## Throws

When `privateStateId` is present with an undefined value. Raised before anything
        is built or submitted, and ahead of the pairing refusal.

## Remarks

The returned [Ledger9FinalizedDeployTxData](../interfaces/Ledger9FinalizedDeployTxData.md) is privacy-sensitive; see that type.

## Call Signature

> **submitLedger9DeployTx**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger9FinalizedDeployTxData`](../interfaces/Ledger9FinalizedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`, [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>, `unknown`\>

#### options

[`Ledger9DeployTxOptionsBase`](../type-aliases/Ledger9DeployTxOptionsBase.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9FinalizedDeployTxData`](../interfaces/Ledger9FinalizedDeployTxData.md)\<`C`\>\>

## Call Signature

> **submitLedger9DeployTx**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger9FinalizedDeployTxData`](../interfaces/Ledger9FinalizedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`\>

#### options

[`Ledger9DeployTxOptionsWithPrivateStateId`](../type-aliases/Ledger9DeployTxOptionsWithPrivateStateId.md)\<`C`\>

### Returns

`Promise`\<[`Ledger9FinalizedDeployTxData`](../interfaces/Ledger9FinalizedDeployTxData.md)\<`C`\>\>
