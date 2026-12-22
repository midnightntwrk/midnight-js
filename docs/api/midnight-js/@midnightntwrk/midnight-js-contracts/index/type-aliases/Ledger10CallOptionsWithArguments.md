[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10CallOptionsWithArguments

# Type Alias: Ledger10CallOptionsWithArguments\<C, PCK\>

> **Ledger10CallOptionsWithArguments**\<`C`, `PCK`\> = [`Contract.CircuitParameters`](https://github.com/midnightntwrk/compact-js)\<`C`, `PCK`\> *extends* \[\] ? [`Ledger10CallOptionsBase`](../interfaces/Ledger10CallOptionsBase.md)\<`C`, `PCK`\> : [`Ledger10CallOptionsBase`](../interfaces/Ledger10CallOptionsBase.md)\<`C`, `PCK`\> & `object`

Conditional type that optionally adds the inferred circuit argument types to
the options for a circuit call.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>
