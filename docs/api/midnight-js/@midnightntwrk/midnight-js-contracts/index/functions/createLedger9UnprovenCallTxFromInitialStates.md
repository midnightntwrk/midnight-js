[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / createLedger9UnprovenCallTxFromInitialStates

# Function: createLedger9UnprovenCallTxFromInitialStates()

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

EraMismatchError with reason `'contract-era-unsupported'` for a ledger 8 contract, and
        `'ledger8-artifacts-in-ledger9-container'` for a ledger 9 container whose artifacts declare
        ledger 8, before anything else.

## Throws

InvalidArgumentError If a state is not a serialized state, a provider read mixes eras,
        or a running state from `getCurrentStates()` is paired with the wrong contract, block,
        ledger parameters or Zswap chain state.

## Throws

EraMismatchError with reason `'ledger8-contract-state-unsupported'` If the v8 ledger wrote
        the contract state.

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

The returned [Ledger9UnsubmittedCallTxData](../interfaces/Ledger9UnsubmittedCallTxData.md) is privacy-sensitive; see that type.

## Call Signature

> **createLedger9UnprovenCallTxFromInitialStates**\<`C`, `PCK`\>(`zkConfigProvider`, `options`, `walletEncryptionPublicKey`, `crossContract?`): `Promise`\<[`Ledger9UnsubmittedCallTxData`](../interfaces/Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

#### PCK

`PCK` *extends* `string`

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../../midnight-js/types/classes/ZKConfigProvider.md)\<`string`\>

#### options

[`Ledger9CallOptionsWithProviderDataDependencies`](../type-aliases/Ledger9CallOptionsWithProviderDataDependencies.md)\<`C`, `PCK`\>

#### walletEncryptionPublicKey

`string`

#### crossContract?

[`Ledger9CrossContractConfig`](../interfaces/Ledger9CrossContractConfig.md)

### Returns

`Promise`\<[`Ledger9UnsubmittedCallTxData`](../interfaces/Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

## Call Signature

> **createLedger9UnprovenCallTxFromInitialStates**\<`C`, `PCK`\>(`zkConfigProvider`, `options`, `walletEncryptionPublicKey`, `crossContract?`): `Promise`\<[`Ledger9UnsubmittedCallTxData`](../interfaces/Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

#### PCK

`PCK` *extends* `string`

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../../midnight-js/types/classes/ZKConfigProvider.md)\<`string`\>

#### options

[`Ledger9CallOptionsWithPrivateState`](../type-aliases/Ledger9CallOptionsWithPrivateState.md)\<`C`, `PCK`\>

#### walletEncryptionPublicKey

`string`

#### crossContract?

[`Ledger9CrossContractConfig`](../interfaces/Ledger9CrossContractConfig.md)

### Returns

`Promise`\<[`Ledger9UnsubmittedCallTxData`](../interfaces/Ledger9UnsubmittedCallTxData.md)\<`C`, `PCK`\>\>
