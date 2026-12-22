[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / createLedger10ProofProvider

# Variable: createLedger10ProofProvider

> `const` **createLedger10ProofProvider**: (`provingProvider`, `costModel?`) => [`ProofProvider`](../interfaces/ProofProvider.md)

Creates a [ProofProvider](../interfaces/ProofProvider.md) from a v10 [ProvingProvider](https://github.com/midnightntwrk/midnight-ledger).
The returned provider proves transactions with `costModel`, or the initial
cost model when none is given.

The returned provider serves v10 only — `supportedEras` says so — and refuses
an older era's handle with `ProviderEraUnsupportedError`. It also rejects any
`proveTxConfig.timeout`, including `0`, with `InvalidArgumentError` before
proving starts: a `ProvingProvider` takes no per-request configuration. To
bound proving time, use `httpClientProofProvider`. To serve an older era as
well, pass that era's proving provider to
[createProofProviderFromProvingProviders](createProofProviderFromProvingProviders.md), or, where the proving itself
is not a `ProvingProvider` call, write the handlers directly with
[createProofProviderFromHandlers](createProofProviderFromHandlers.md).

## Parameters

### provingProvider

`ProvingProvider$2`

The underlying proving provider used to generate proofs.

### costModel?

`CostModel$1`

Optional cost model to use for proof generation. Defaults to the initial cost model if not provided.

## Returns

[`ProofProvider`](../interfaces/ProofProvider.md)

A [ProofProvider](../interfaces/ProofProvider.md) that delegates proof generation to the given proving provider.
