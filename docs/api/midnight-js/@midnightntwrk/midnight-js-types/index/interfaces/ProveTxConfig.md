[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / ProveTxConfig

# Interface: ProveTxConfig

The configuration for the proof request to the proof provider.

## Properties

### timeout?

> `readonly` `optional` **timeout?**: `number`

The timeout, in milliseconds, for each proof-server request (`/check` or `/prove`) a
`proveTx` call makes, retries included. It is not a ceiling for the whole `proveTx`.
It overrides the provider's construction-time timeout.

Honoured by `httpClientProofProvider`. Providers that cannot apply it reject `proveTx` with
`InvalidArgumentError` instead of ignoring it: [createLedger9ProofProvider](../functions/createLedger9ProofProvider.md),
[createProofProviderFromProvingProviders](../functions/createProofProviderFromProvingProviders.md) and `dappConnectorProofProvider`.
