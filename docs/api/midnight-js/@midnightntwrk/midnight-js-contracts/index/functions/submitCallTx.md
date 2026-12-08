[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / submitCallTx

# Function: submitCallTx()

Creates and submits a transaction for the invocation of a circuit on a given contract. On any
status but `SucceedEntirely` no private state is stored, and the computed one is on the error as
`privateState`; see `docs/guides/submitting-transactions-and-handling-failure.md`.

## Param

**providers**

The providers used to manage the invocation lifecycle.

## Param

**options**

Configuration.

## Param

**transactionContext**

Optional scoped transaction context to participate in an
       existing transaction scope.

## Throws

When the chain records the call with a non-success status. It carries the
        record, the circuit id and the computed private state on `privateState`; nothing is stored.

## Throws

If the ledger refuses the call's transaction; nothing is proven.

## Throws

With the reasons of the artifact era read (`'unwrapped-ledger9-contract'`,
        `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
        `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`). Raised before
        anything is built or submitted; only the ZK config provider is asked, and any other
        failure of it propagates unchanged.

## Remarks

The returned [Ledger9FinalizedCallTxData](../interfaces/Ledger9FinalizedCallTxData.md) (and the [Ledger9CallResult](../interfaces/Ledger9CallResult.md) variant) is
privacy-sensitive; see those types.

## Call Signature

> **submitCallTx**\<`C`, `PCK`\>(`providers`, `options`): `Promise`\<[`Ledger8FinalizedCallTxData`](../interfaces/Ledger8FinalizedCallTxData.md)\<`C`, `PCK`\>\>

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

`Promise`\<[`Ledger8FinalizedCallTxData`](../interfaces/Ledger8FinalizedCallTxData.md)\<`C`, `PCK`\>\>

### See

 - [KeepStatePipeline](../../documents/KeepStatePipeline.md)
 - [OverloadTyping](../../documents/OverloadTyping.md)

## Call Signature

> **submitCallTx**\<`C`, `PCK`\>(`providers`, `options`, `transactionContext`): `Promise`\<[`Ledger8UnsubmittedCallTxData`](../interfaces/Ledger8UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

Calls a circuit of a contract produced by the ledger 8 (pre-fork) Compact toolchain inside a scope
made by `withLedger8ContractScopedTransaction` or `withContractScopedTransaction` before the hard
fork. The call is added to the scope rather than submitted on its own.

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

#### transactionContext

[`Ledger8TransactionContext`](../interfaces/Ledger8TransactionContext.md)\<`C`, `PCK`\>

### Returns

`Promise`\<[`Ledger8UnsubmittedCallTxData`](../interfaces/Ledger8UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

## Call Signature

> **submitCallTx**\<`C`, `PCK`\>(`providers`, `options`): `Promise`\<[`Ledger9FinalizedCallTxData`](../interfaces/Ledger9FinalizedCallTxData.md)\<`C`, `PCK`\>\>

Calls a circuit on a contract that declares no private state.

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

#### PCK

`PCK` *extends* `string`

### Parameters

#### providers

[`Ledger9SubmitTxProviders`](../type-aliases/Ledger9SubmitTxProviders.md)\<`C`, `PCK`\>

#### options

[`Ledger9CallTxOptionsBase`](../type-aliases/Ledger9CallTxOptionsBase.md)\<`C`, `PCK`\>

### Returns

`Promise`\<[`Ledger9FinalizedCallTxData`](../interfaces/Ledger9FinalizedCallTxData.md)\<`C`, `PCK`\>\>

## Call Signature

> **submitCallTx**\<`C`, `PCK`\>(`providers`, `options`): `Promise`\<[`Ledger9FinalizedCallTxData`](../interfaces/Ledger9FinalizedCallTxData.md)\<`C`, `PCK`\>\>

Calls a circuit on a contract that declares private state, naming where that state is stored.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

#### PCK

`PCK` *extends* `string`

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`\>

#### options

[`Ledger9CallTxOptionsWithPrivateStateId`](../type-aliases/Ledger9CallTxOptionsWithPrivateStateId.md)\<`C`, `PCK`\>

### Returns

`Promise`\<[`Ledger9FinalizedCallTxData`](../interfaces/Ledger9FinalizedCallTxData.md)\<`C`, `PCK`\>\>

## Call Signature

> **submitCallTx**\<`C`, `PCK`\>(`providers`, `options`, `transactionContext`): `Promise`\<[`Ledger9CallResult`](../interfaces/Ledger9CallResult.md)\<`C`, `PCK`\>\>

Calls a circuit inside a scoped transaction, on a contract that declares private state. The
call is added to the scope rather than submitted on its own.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

#### PCK

`PCK` *extends* `string`

### Parameters

#### providers

[`Ledger9ContractProviders`](../type-aliases/Ledger9ContractProviders.md)\<`C`\>

#### options

[`Ledger9CallTxOptionsWithPrivateStateId`](../type-aliases/Ledger9CallTxOptionsWithPrivateStateId.md)\<`C`, `PCK`\>

#### transactionContext

[`Ledger9TransactionContext`](../interfaces/Ledger9TransactionContext.md)\<`C`, `PCK`\>

### Returns

`Promise`\<[`Ledger9CallResult`](../interfaces/Ledger9CallResult.md)\<`C`, `PCK`\>\>

## Call Signature

> **submitCallTx**\<`C`, `PCK`\>(`providers`, `options`, `transactionContext`): `Promise`\<[`Ledger9CallResult`](../interfaces/Ledger9CallResult.md)\<`C`, `PCK`\>\>

Calls a circuit inside a scoped transaction, on a contract that declares no private state.

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

#### PCK

`PCK` *extends* `string`

### Parameters

#### providers

[`Ledger9SubmitTxProviders`](../type-aliases/Ledger9SubmitTxProviders.md)\<`C`, `PCK`\>

#### options

[`Ledger9CallTxOptionsBase`](../type-aliases/Ledger9CallTxOptionsBase.md)\<`C`, `PCK`\>

#### transactionContext

[`Ledger9TransactionContext`](../interfaces/Ledger9TransactionContext.md)\<`C`, `PCK`\>

### Returns

`Promise`\<[`Ledger9CallResult`](../interfaces/Ledger9CallResult.md)\<`C`, `PCK`\>\>
