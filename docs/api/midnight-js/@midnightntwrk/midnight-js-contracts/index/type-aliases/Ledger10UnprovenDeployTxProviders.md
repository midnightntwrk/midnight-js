[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10UnprovenDeployTxProviders

# Type Alias: Ledger10UnprovenDeployTxProviders\<C\>

> **Ledger10UnprovenDeployTxProviders**\<`C`\> = `Pick`\<[`Ledger10ContractProviders`](Ledger10ContractProviders.md)\<`C`\>, `"zkConfigProvider"` \| `"walletProvider"` \| `"config"`\>

Providers needed to create an unproven deployment transactions, just the ZK artifact
provider and a wallet.

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)
