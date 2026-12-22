[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10CallResultPrivate

# Type Alias: Ledger10CallResultPrivate\<C, PCK\>

> **Ledger10CallResultPrivate**\<`C`, `PCK`\> = [`CallResultPrivateBase`](../../../midnight-js/types/interfaces/CallResultPrivateBase.md)\<[`Contract.CircuitReturnType`](https://github.com/midnightntwrk/compact-js)\<`C`, `PCK`\>, [`Contract.PrivateState`](https://github.com/midnightntwrk/compact-js)\<`C`\>, `ZswapLocalState10`\>

The private (sensitive) portions of the call result.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## Remarks

**Privacy-sensitive type.** Every field on this type carries data the zero-knowledge proofs were
designed to keep confidential: the ZK-aligned circuit input/output, the private transcript
outputs from witness calls, the JS-typed circuit result, the next private state, and the next
Zswap local state. Do not log, serialize or transmit it; see
`docs/guides/privacy-sensitive-results.md`.
