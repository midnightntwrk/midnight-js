[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9SubmitCallTxProviders

# Type Alias: Ledger9SubmitCallTxProviders\<C, PCK\>

> **Ledger9SubmitCallTxProviders**\<`C`, `PCK`\> = [`Ledger9ContractProviders`](Ledger9ContractProviders.md)\<`C`\> \| [`Ledger9SubmitTxProviders`](Ledger9SubmitTxProviders.md)\<`C`, `PCK`\>

The provider set a ledger 9 call accepts.

Two variants, because a call does not always need private state. The variant WITHOUT
`privateStateProvider` is valid only for options that name no
`privateStateId`; naming one without the provider is refused with
[IncompleteCallTxPrivateStateConfig](../classes/IncompleteCallTxPrivateStateConfig.md) after only the ZK config provider has been asked for
the artifact's era, and before anything is built.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## See

[OverloadTyping](../../documents/OverloadTyping.md) for why that run-time refusal is what makes the
narrowing inside these functions sound.
