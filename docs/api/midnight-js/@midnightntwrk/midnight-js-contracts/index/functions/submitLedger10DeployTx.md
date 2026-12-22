[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / submitLedger10DeployTx

# Function: submitLedger10DeployTx()

The ledger 10 twin of [submitLedger9DeployTx](submitLedger9DeployTx.md): creates and submits a deploy transaction for
the given contract. See that function for the full account of the refusals and of what is and is
not stored on each failure — the two differ only in the era they serve.

## Param

**providers**

The providers used to manage the deploy lifecycle.

## Param

**options**

Configuration.

## Throws

With reason `'contract-era-unsupported'` for a contract of another era,
        or when the network head has not reached ledger 10. Raised before anything is proven.

## Throws

When the chain records the deployment with a non-success status.

## Throws

When submitted but not confirmed; nothing is stored.

## Throws

When confirmed but the store refused a write.

## Throws

On a mismatched private-state pairing.

## Remarks

The returned [Ledger10FinalizedDeployTxData](../interfaces/Ledger10FinalizedDeployTxData.md) is privacy-sensitive; see that type.

## Call Signature

> **submitLedger10DeployTx**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

### Parameters

#### providers

[`Ledger10ContractProviders`](../type-aliases/Ledger10ContractProviders.md)\<`C`, [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>, `unknown`\>

#### options

[`Ledger10DeployTxOptionsBase`](../type-aliases/Ledger10DeployTxOptionsBase.md)\<`C`\>

### Returns

`Promise`\<[`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>

## Call Signature

> **submitLedger10DeployTx**\<`C`\>(`providers`, `options`): `Promise`\<[`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### providers

[`Ledger10ContractProviders`](../type-aliases/Ledger10ContractProviders.md)\<`C`\>

#### options

[`Ledger10DeployTxOptionsWithPrivateStateId`](../type-aliases/Ledger10DeployTxOptionsWithPrivateStateId.md)\<`C`\>

### Returns

`Promise`\<[`Ledger10FinalizedDeployTxData`](../interfaces/Ledger10FinalizedDeployTxData.md)\<`C`\>\>
