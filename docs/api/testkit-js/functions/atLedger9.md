[**@midnightntwrk/testkit-js v7.0.0-rc.1**](../README.md)

***

> **atLedger9**\<`T`\>(`value`): `Extract`\<`T`, \{ `era`: `"v9"`; \}\>

Narrows a result of this framework to its ledger 9 variant, refusing any other era.

`deployContract`, `findDeployedContract` and the call interfaces answer with the variant of the
era the NETWORK HEAD was on, which no type can predict — a ledger 9 and a ledger 10 contract are
the same TypeScript shape, so the era is settled at runtime. This testkit's assertions, and the
wallet provider behind them, serve ledger 9, so a result of another era is a mistake worth
naming here rather than a cast worth hiding.

## Type Parameters

### T

`T` *extends* `object`

## Parameters

### value

`T`

Any result carrying the `era` it was produced in.

## Returns

`Extract`\<`T`, \{ `era`: `"v9"`; \}\>

The same value, typed as its ledger 9 variant.

## Throws

Error naming the era received, if it is not `v9`.
