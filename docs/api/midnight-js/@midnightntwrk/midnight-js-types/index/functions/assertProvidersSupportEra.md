[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / assertProvidersSupportEra

# Function: assertProvidersSupportEra()

> **assertProvidersSupportEra**(`era`, `providers`): `void`

Refuses an operation whose ledger era is not served by all three transaction providers.
Call it at the start of an operation: proving is the expensive step and comes first.

A declaration is a claim only; a provider built from per-era handlers still refuses an era it
has no handler for when the handle arrives.

## Parameters

### era

`"v8"` \| `"v9"` \| `"v10"`

The ledger era this operation will run on.

### providers

[`TransactionProviders`](../interfaces/TransactionProviders.md)

The three providers the transaction will pass through.

## Returns

`void`

## Throws

ProviderEraUnsupportedError naming the first method, in pipeline order,
        that does not declare `era`.

## See

[ProviderEraDeclarations](../../documents/ProviderEraDeclarations.md) for why the declaration is not trusted.
