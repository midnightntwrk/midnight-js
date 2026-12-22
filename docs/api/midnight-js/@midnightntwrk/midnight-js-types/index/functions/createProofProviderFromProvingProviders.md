[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / createProofProviderFromProvingProviders

# Function: createProofProviderFromProvingProviders()

> **createProofProviderFromProvingProviders**(`provingProviders`): [`ProofProvider`](../interfaces/ProofProvider.md)

Assembles a [ProofProvider](../interfaces/ProofProvider.md) from one [ProvingProvider](https://github.com/midnightntwrk/midnight-ledger) per ledger era, deriving the
routing and `supportedEras` from them. Use it for an in-process prover that crosses the fork: it
needs one instance per era (see ADR 0014 and [ProviderEraDeclarations](../../documents/ProviderEraDeclarations.md)).

## Parameters

### provingProviders

[`ProvingProvidersByEra`](../interfaces/ProvingProvidersByEra.md)

One entry per ledger era and optional per-era cost models.

## Returns

[`ProofProvider`](../interfaces/ProofProvider.md)

A [ProofProvider](../interfaces/ProofProvider.md) routing each handle to its era's proving provider.

## Throws

UnusableEraEntryError if an era entry is neither `undefined` nor an
        object with callable `check` and `prove`. Raised at construction.

## Throws

InvalidArgumentError if `provingProviders` is not an object, has no key
        for a ledger era, serves no era (every entry `undefined`), or a supplied
        cost model does not belong to the corresponding ledger. Raised at construction.

## Throws

InvalidArgumentError raised by `proveTx`, before any proving starts, if
        `proveTxConfig.timeout` is set (including `0`); `httpClientProofProvider` honours it.

## Throws

Ledger8RuntimeMissingError raised by `proveTx` if a v8 handle arrives
        and the v8 runtime cannot be loaded. Defined in
        `@midnightntwrk/midnight-js-protocol/errors`.

## Example

```typescript
const proofProvider = createProofProviderFromProvingProviders({
  v8: prover.asV8ProvingProvider(),
  v9: prover.asV9ProvingProvider(),
  v10: prover.asProvingProvider()
});
// supportedEras is ['v8', 'v9', 'v10']
```

## See

[Provider era declarations](https://github.com/midnightntwrk/midnight-js/blob/main/packages/types/docs/provider-era-declarations.md)
