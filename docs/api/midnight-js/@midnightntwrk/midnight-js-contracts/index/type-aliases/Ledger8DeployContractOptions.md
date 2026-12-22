[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8DeployContractOptions

# Type Alias: Ledger8DeployContractOptions\<C\>

> **Ledger8DeployContractOptions**\<`C`\> = [`Ledger8ConstructorParameters`](Ledger8ConstructorParameters.md)\<`C`\> *extends* \[\] ? [`Ledger8DeployContractOptionsBase`](../interfaces/Ledger8DeployContractOptionsBase.md)\<`C`\> \| [`Ledger8DeployContractOptionsWithPrivateState`](../interfaces/Ledger8DeployContractOptionsWithPrivateState.md)\<`C`\> : ([`Ledger8DeployContractOptionsBase`](../interfaces/Ledger8DeployContractOptionsBase.md)\<`C`\> \| [`Ledger8DeployContractOptionsWithPrivateState`](../interfaces/Ledger8DeployContractOptionsWithPrivateState.md)\<`C`\>) & `object`

Configuration for deploying a ledger 8 contract.

A constructor with no arguments has no `args` member; one with parameters demands `args` on
both variants (see [OverloadTyping](../../documents/OverloadTyping.md)).

`additionalCoinEncPublicKeyMappings`, which the current era's deploy options
also carry, stays absent by decision; see [KeepStatePipeline](../../documents/KeepStatePipeline.md).

## Type Parameters

### C

`C` *extends* [`Ledger8Contract`](../interfaces/Ledger8Contract.md)
