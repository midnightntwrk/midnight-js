[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / createUnprovenCallTx

# Function: createUnprovenCallTx()

Creates an unproven call transaction using the contract's artifact era. See [createLedger8UnprovenCallTx](createLedger8UnprovenCallTx.md),
[createLedger9UnprovenCallTx](createLedger9UnprovenCallTx.md) and [createLedger10UnprovenCallTx](createLedger10UnprovenCallTx.md) for the parameters and
privacy-sensitive result.

## Throws

EraMismatchError with reason `'ledger8-call-in-scope'` for a ledger 8 contract called with a
        ledger 9 transaction context: after the hard fork a ledger 8 call cannot join a scoped transaction.

## Throws

EraMismatchError with reason `'ledger9-artifact-on-ledger8-network'` for a ledger 9 contract called
        with a ledger 8 transaction context.

## Throws

InvalidArgumentError for a ledger 8 contract given without `publicDataProvider`,
        `proofProvider` or `midnightProvider`, before the network is read.

## Throws

EraMismatchError with the reasons of the artifact era read: `'unwrapped-ledger9-contract'`,
        `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
        `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`. Any other failure
        of the ZK config provider propagates unchanged.

## Throws

EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.

## Call Signature

> **createUnprovenCallTx**\<`C`, `PCK`\>(`providers`, `options`, `transactionContext?`): `Promise`\<[`Ledger8UnsubmittedCallTxData`](../interfaces/Ledger8UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

### Type Parameters

#### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)\<`unknown`\>

#### PCK

`PCK` *extends* `string`

### Parameters

#### providers

[`Ledger8ContractProviders`](../type-aliases/Ledger8ContractProviders.md)\<`C`, `PCK`\>

#### options

[`Ledger8CallTxOptions`](../type-aliases/Ledger8CallTxOptions.md)\<`C`, `PCK`\>

#### transactionContext?

[`Ledger8TransactionContext`](../interfaces/Ledger8TransactionContext.md)\<`C`, `PCK`\>

### Returns

`Promise`\<[`Ledger8UnsubmittedCallTxData`](../interfaces/Ledger8UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

## Call Signature

> **createUnprovenCallTx**\<`C`, `PCK`\>(`providers`, `options`, `transactionContext?`): `Promise`\<[`Ledger9UnsubmittedCallTxData`](../interfaces/Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\> \| [`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

Builds an unproven call transaction for a contract without private state.

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

#### PCK

`PCK` *extends* `string`

### Parameters

#### providers

[`UnprovenCallTxProvidersBase`](../type-aliases/UnprovenCallTxProvidersBase.md) \| [`Ledger10UnprovenCallTxProvidersBase`](../type-aliases/Ledger10UnprovenCallTxProvidersBase.md)

#### options

[`Ledger9CallOptionsWithArguments`](../type-aliases/Ledger9CallOptionsWithArguments.md)\<`C`, `PCK`\>

#### transactionContext?

[`Ledger9TransactionContext`](../interfaces/Ledger9TransactionContext.md)\<`C`, `PCK`\>

### Returns

`Promise`\<[`Ledger9UnsubmittedCallTxData`](../interfaces/Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\> \| [`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

### Throws

EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.

## Call Signature

> **createUnprovenCallTx**\<`C`, `PCK`\>(`providers`, `options`, `transactionContext?`): `Promise`\<[`Ledger9UnsubmittedCallTxData`](../interfaces/Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\> \| [`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

Builds an unproven call transaction using the named private state.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

#### PCK

`PCK` *extends* `string`

### Parameters

#### providers

[`Ledger9UnprovenCallTxProvidersWithPrivateState`](../type-aliases/Ledger9UnprovenCallTxProvidersWithPrivateState.md)\<`C`\> \| [`Ledger10UnprovenCallTxProvidersWithPrivateState`](../type-aliases/Ledger10UnprovenCallTxProvidersWithPrivateState.md)\<`C`\>

#### options

[`Ledger9CallTxOptionsWithPrivateStateId`](../type-aliases/Ledger9CallTxOptionsWithPrivateStateId.md)\<`C`, `PCK`\>

#### transactionContext?

[`Ledger9TransactionContext`](../interfaces/Ledger9TransactionContext.md)\<`C`, `PCK`\>

### Returns

`Promise`\<[`Ledger9UnsubmittedCallTxData`](../interfaces/Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\> \| [`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

### Throws

EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.
