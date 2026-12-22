[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / ContractBalance

# Type Alias: ContractBalance

> **ContractBalance** = `ReadonlyMap`\<[`TokenType`](https://github.com/midnightntwrk/midnight-ledger), `bigint`\>

The public balances a contract holds, keyed by token type.

Plain data: it survives `structuredClone`, but not a JSON round trip, which
leaves a plain object the balance guards refuse.

## See

[InjectedVendorSlices](../../documents/InjectedVendorSlices.md)
