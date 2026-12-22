[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / submitCallTxAsync

# Function: submitCallTxAsync()

Creates and submits a transaction for the invocation of a circuit on a given contract,
returning immediately after submission without waiting for finalization.

## Call Signature

> **submitCallTxAsync**\<`C`, `PCK`\>(`providers`, `options`): `Promise`\<[`Ledger8SubmittedCallTx`](../interfaces/Ledger8SubmittedCallTx.md)\<`C`, `PCK`\>\>

The ledger 8 overload. Accepts a contract produced by the PREVIOUS Compact toolchain, passed as
the raw contract instance rather than inside a `CompiledContract` container.

Which pipeline runs is decided by the NETWORK'S LEDGER VERSION, not by this overload: before the fork the
ledger 8 pipeline runs, after it the keep-state one.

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

### Returns

`Promise`\<[`Ledger8SubmittedCallTx`](../interfaces/Ledger8SubmittedCallTx.md)\<`C`, `PCK`\>\>

### See

 - [KeepStatePipeline](../../documents/KeepStatePipeline.md)
 - [OverloadTyping](../../documents/OverloadTyping.md)

## Call Signature

> **submitCallTxAsync**\<`C`, `PCK`\>(`providers`, `options`): `Promise`\<[`Ledger9SubmittedCallTx`](../interfaces/Ledger9SubmittedCallTx.md)\<`C`, `PCK`\> \| [`Ledger10SubmittedCallTx`](../interfaces/Ledger10SubmittedCallTx.md)\<`C`, `PCK`\>\>

Creates and submits a transaction for the invocation of a circuit on a given contract,
returning immediately after submission without waiting for finalization.

Unlike [submitCallTx](submitCallTx.md), it does not wait for finalization, check the status or store the
private state: the caller watches with `publicDataProvider.watchForTxData(txId)`, checks for
`SucceedEntirely`, and only then stores `callTxData.private.nextPrivateState`. The steps and a
full example are in `docs/guides/submitting-transactions-and-handling-failure.md`.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

#### PCK

`PCK` *extends* `string`

### Parameters

#### providers

[`Ledger9SubmitCallTxProviders`](../type-aliases/Ledger9SubmitCallTxProviders.md)\<`C`, `PCK`\> \| [`Ledger10SubmitCallTxProviders`](../type-aliases/Ledger10SubmitCallTxProviders.md)\<`C`, `PCK`\>

The providers used to manage the invocation lifecycle.

#### options

[`Ledger9CallTxOptions`](../type-aliases/Ledger9CallTxOptions.md)\<`C`, `PCK`\>

Configuration.

### Returns

`Promise`\<[`Ledger9SubmittedCallTx`](../interfaces/Ledger9SubmittedCallTx.md)\<`C`, `PCK`\> \| [`Ledger10SubmittedCallTx`](../interfaces/Ledger10SubmittedCallTx.md)\<`C`, `PCK`\>\>

A `Promise` that resolves with the transaction ID and call transaction data immediately after submission;
        or rejects with an error if the submission fails.

### Throws

With the reasons of the artifact era read (`'unwrapped-ledger9-contract'`,
        `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
        `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`). Raised before
        anything is built or submitted; only the ZK config provider is asked, and any other
        failure of it propagates unchanged.

### Throws

with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.

### Remarks

The returned call data is privacy-sensitive. Narrow on `era` to identify the execution runtime.
