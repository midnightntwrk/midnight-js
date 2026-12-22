[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / createLedger10UnprovenDeployTxFromVerifierKeys

# Function: createLedger10UnprovenDeployTxFromVerifierKeys()

Calls a contract constructor and creates an unbalanced, unproven, unsubmitted, deploy transaction
from the constructor results.

## Param

**zkConfigProvider**

Supplies the verifier keys for the contract being deployed.

## Param

**coinPublicKey**

The Zswap coin public key of the current user.

## Param

**options**

Configuration.

## Param

**encryptionPublicKey**

The Zswap encryption public key of the current user.

## Param

**config**

The network the transaction is built for and how long it stays valid, normally `providers.config`.

## Throws

EraMismatchError with reason `'contract-era-unsupported'` for a ledger 8 contract, and
        `'ledger8-artifacts-in-ledger9-container'` for a ledger 10 container whose artifacts declare
        ledger 8, before anything else.

## Throws

ConfigurationError If `config` is missing; InvalidArgumentError if its `networkId` is
        not a non-empty string without surrounding whitespace, or `ttlSeconds` is not a positive
        whole number that fits a `Date` (see ADR 0016).

## Remarks

The returned [Ledger10UnsubmittedDeployTxData](../interfaces/Ledger10UnsubmittedDeployTxData.md) is privacy-sensitive; see that type.

## Call Signature

> **createLedger10UnprovenDeployTxFromVerifierKeys**\<`C`\>(`zkConfigProvider`, `coinPublicKey`, `options`, `encryptionPublicKey`, `config`): `Promise`\<[`Ledger10UnsubmittedDeployTxData`](../interfaces/Ledger10UnsubmittedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Contract`](https://github.com/midnightntwrk/compact-js)\<`undefined`, [`Witnesses`](https://github.com/midnightntwrk/compact-js)\<`undefined`\>\>

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../../midnight-js/types/classes/ZKConfigProvider.md)\<`string`\>

#### coinPublicKey

`string`

#### options

[`Ledger10DeployTxOptionsBase`](../type-aliases/Ledger10DeployTxOptionsBase.md)\<`C`\>

#### encryptionPublicKey

`string`

#### config

[`MidnightConfig`](../../../midnight-js/types/interfaces/MidnightConfig.md)

### Returns

`Promise`\<[`Ledger10UnsubmittedDeployTxData`](../interfaces/Ledger10UnsubmittedDeployTxData.md)\<`C`\>\>

## Call Signature

> **createLedger10UnprovenDeployTxFromVerifierKeys**\<`C`\>(`zkConfigProvider`, `coinPublicKey`, `options`, `encryptionPublicKey`, `config`): `Promise`\<[`Ledger10UnsubmittedDeployTxData`](../interfaces/Ledger10UnsubmittedDeployTxData.md)\<`C`\>\>

### Type Parameters

#### C

`C` *extends* [`Any`](https://github.com/midnightntwrk/compact-js)

### Parameters

#### zkConfigProvider

[`ZKConfigProvider`](../../../midnight-js/types/classes/ZKConfigProvider.md)\<`string`\>

#### coinPublicKey

`string`

#### options

[`Ledger10DeployTxOptionsWithPrivateState`](../type-aliases/Ledger10DeployTxOptionsWithPrivateState.md)\<`C`\>

#### encryptionPublicKey

`string`

#### config

[`MidnightConfig`](../../../midnight-js/types/interfaces/MidnightConfig.md)

### Returns

`Promise`\<[`Ledger10UnsubmittedDeployTxData`](../interfaces/Ledger10UnsubmittedDeployTxData.md)\<`C`\>\>
