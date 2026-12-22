[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / createLedger10MidnightProvider

# Variable: createLedger10MidnightProvider

> `const` **createLedger10MidnightProvider**: (`submitTx`) => [`MidnightProvider`](../interfaces/MidnightProvider.md)

Lifts a v10-only submission function into the [MidnightProvider](../interfaces/MidnightProvider.md)
interface.

The returned provider serves v10 only — `supportedEras` says so — and refuses
an older era's handle with `ProviderEraUnsupportedError`. To serve an older
era as well, use [createMidnightProviderFromHandlers](createMidnightProviderFromHandlers.md).

## Parameters

### submitTx

(`tx`) => `Promise`\<[`TransactionId`](https://github.com/midnightntwrk/midnight-ledger)\>

The v10-only submission function to wrap.

## Returns

[`MidnightProvider`](../interfaces/MidnightProvider.md)

A [MidnightProvider](../interfaces/MidnightProvider.md) serving v10.

## Example

```typescript
const midnightProvider = createLedger10MidnightProvider((tx) => myWallet.submitTx(tx));
```
