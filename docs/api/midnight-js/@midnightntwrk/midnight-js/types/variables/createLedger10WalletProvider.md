[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / createLedger10WalletProvider

# Variable: createLedger10WalletProvider

> `const` **createLedger10WalletProvider**: (`impl`) => [`WalletProvider`](../interfaces/WalletProvider.md)

Lifts a v10-only wallet implementation into the [WalletProvider](../interfaces/WalletProvider.md)
interface, sealing the answer on the way out.

The returned provider serves v10 only — `supportedEras` says so — and refuses
an older era's handle with `ProviderEraUnsupportedError`. To serve an older
era as well, use [createWalletProviderFromHandlers](createWalletProviderFromHandlers.md).

## Parameters

### impl

[`Ledger10WalletProvider`](../interfaces/Ledger10WalletProvider.md)

The v10-only wallet implementation to wrap.

## Returns

[`WalletProvider`](../interfaces/WalletProvider.md)

A [WalletProvider](../interfaces/WalletProvider.md) serving v10.

## Example

```typescript
// A wallet with its own ledger copy takes `tx.serialize()` and may answer with bytes.
const walletProvider = createLedger10WalletProvider(myWallet);
```
