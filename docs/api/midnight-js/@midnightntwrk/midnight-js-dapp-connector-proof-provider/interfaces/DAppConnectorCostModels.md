[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-dapp-connector-proof-provider](../README.md) / DAppConnectorCostModels

# Interface: DAppConnectorCostModels

The cost model each era proves with. Omit an era to prove with that ledger's
own initial cost model, as createLedger9ProofProvider and
createLedger10ProofProvider do. Ledger 8 has no entry: it proves
without a cost model.

One slot per era rather than one shared value, because the eras' `CostModel`
classes are unrelated types that are STRUCTURALLY IDENTICAL. A single
parameter therefore accepts the wrong era's model without a compile error,
and the mistake surfaces only inside WASM at proving time, as
"expected instance of CostModel". Naming the era at the call site is what
makes that a type error instead.

## Properties

### v10?

> `readonly` `optional` **v10?**: `CostModel`

The cost model ledger 10 transactions prove with. Defaults to ledger 10's initial cost model.

***

### v9?

> `readonly` `optional` **v9?**: [`CostModel`](https://github.com/midnightntwrk/midnight-ledger)

The cost model ledger 9 transactions prove with. Defaults to ledger 9's initial cost model.
