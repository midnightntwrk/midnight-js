[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / ProvingProvidersByEra

# Interface: ProvingProvidersByEra

One [ProvingProvider](https://github.com/midnightntwrk/midnight-ledger) per ledger era, for
[createProofProviderFromProvingProviders](../functions/createProofProviderFromProvingProviders.md): a proving provider for an
era the provider serves and `undefined` for one it does not.

Register the proving provider built for the era its key names. Nothing
verifies that — the v9 shape is a structural superset of the v8 one, so a v9
proving provider under `v8` type-checks.

## See

[Provider era declarations](https://github.com/midnightntwrk/midnight-js/blob/main/packages/types/docs/provider-era-declarations.md)

## Properties

### costModels?

> `readonly` `optional` **costModels?**: [`ProvingCostModelsByEra`](ProvingCostModelsByEra.md)

The cost model each era proves with, keyed by era. An era omitted proves with that ledger's own
initial cost model — the same default the `createLedger9ProofProvider` /
`createLedger10ProofProvider` pair applies.

Keyed rather than a single value, and this is the reason: the eras' `CostModel` classes are
STRUCTURALLY IDENTICAL, so a single field cannot tell them apart. A v9 model passed where the
v10 one was meant type-checked, reached the v10 `prove`, and failed inside WASM; a v9 model
passed when the field meant v9 was silently replaced by the initial one when the meaning moved.
Naming the era at the call site is what makes both a compile error. Same shape, and same
reasoning, as `DAppConnectorCostModels`.

Ledger 8 has no key: it proves without a cost model.

***

### v10

> `readonly` **v10**: `ProvingProvider` \| `undefined`

***

### v8

> `readonly` **v8**: [`ProvingProvider`](https://github.com/midnightntwrk/midnight-ledger) \| `undefined`

***

### v9

> `readonly` **v9**: [`ProvingProvider`](https://github.com/midnightntwrk/midnight-ledger) \| `undefined`
