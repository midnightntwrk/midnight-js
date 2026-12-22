[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / createLedger10UnprovenCallTxFromInitialStates

# Function: createLedger10UnprovenCallTxFromInitialStates()

Calls a circuit using the provided initial `states` and creates an unbalanced,
unproven, unsubmitted, call transaction.

## Param

**zkConfigProvider**

Serves the circuit's ZK artifacts.

## Param

**options**

Configuration.

## Param

**walletEncryptionPublicKey**

The calling wallet's encryption public key.

## Param

**crossContract**

Enables cross-contract calls; required for circuits that make them.

## Throws

EraMismatchError with reason `'contract-era-unsupported'` for a contract of another era,
        or `'ledger8-artifacts-in-ledger9-container'` when a compiled contract declares ledger 8.

## Throws

EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.

## Throws

InvalidArgumentError If a state is not a serialized state, or the ledger parameters or the
        zswap chain state were not written by the v10 ledger.

## Throws

EraMismatchError with reason `'ledger8-contract-state-unsupported'` for ledger 8 contract
        state or `'older-contract-state-unsupported'` for ledger 9 contract state.

## Throws

UnknownLedgerEraError If a state names an era this build does not know.

## Throws

InvalidSerializedStateError If a state's bytes are not of its kind and era.

## Throws

SerializedStateDecodeFailedError, or the framework decoder's coded error, If the bytes after
        a tag do not decode.

## Throws

ConfigurationError If `options.config` is missing; InvalidArgumentError if its `networkId` is
        not a non-empty string without surrounding whitespace, or `ttlSeconds` is not a positive
        whole number that fits a `Date` (see ADR 0016).

## Throws

TxNotWellFormedError If the ledger refuses the call's transaction; nothing is proven.

## Remarks

The returned [Ledger10UnsubmittedCallTxData](../interfaces/Ledger10UnsubmittedCallTxData.md) is privacy-sensitive; see that type.

## Call Signature

> **createLedger10UnprovenCallTxFromInitialStates**\<`C`, `PCK`\>(`zkConfigProvider`, `options`, `walletEncryptionPublicKey`, `crossContract?`): `Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

Builds an unproven call transaction from the supplied public states.

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

#### PCK

`PCK` *extends* `string`

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../../midnight-js/types/classes/ZKConfigProvider.md)\<`string`\>

#### options

[`Ledger10CallOptionsWithProviderDataDependencies`](../type-aliases/Ledger10CallOptionsWithProviderDataDependencies.md)\<`C`, `PCK`\>

#### walletEncryptionPublicKey

`string`

#### crossContract?

[`Ledger10CrossContractConfig`](../interfaces/Ledger10CrossContractConfig.md)

### Returns

`Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

### Throws

EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.

## Call Signature

> **createLedger10UnprovenCallTxFromInitialStates**\<`C`, `PCK`\>(`zkConfigProvider`, `options`, `walletEncryptionPublicKey`, `crossContract?`): `Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

Builds an unproven call transaction from the supplied public and private states.

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

#### PCK

`PCK` *extends* `string`

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../../midnight-js/types/classes/ZKConfigProvider.md)\<`string`\>

#### options

[`Ledger10CallOptionsWithPrivateState`](../type-aliases/Ledger10CallOptionsWithPrivateState.md)\<`C`, `PCK`\>

#### walletEncryptionPublicKey

`string`

#### crossContract?

[`Ledger10CrossContractConfig`](../interfaces/Ledger10CrossContractConfig.md)

### Returns

`Promise`\<[`Ledger10UnsubmittedCallTxData`](../interfaces/Ledger10UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

### Throws

EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
        callee's ledger 10 state. `contractAddress` identifies the callee.
