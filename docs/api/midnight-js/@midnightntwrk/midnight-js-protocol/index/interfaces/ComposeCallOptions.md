[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / ComposeCallOptions

# Interface: ComposeCallOptions

Everything a call transaction needs.

`calls` is in execution-trace order: cross-contract callees first, the root
call last. A circuit with no cross-contract calls has a single entry.

`zswapOffer` is called back once every call has been assembled; omitting it
composes a transaction with no shielded offer.

## See

[ComposeRefusalOrder](../../documents/ComposeRefusalOrder.md)

## Properties

### calls

> `readonly` **calls**: readonly [`ComposeCallEntry`](ComposeCallEntry.md)[]

***

### networkId

> `readonly` **networkId**: `string`

***

### ttl

> `readonly` **ttl**: `Date`

***

### zswapOffer?

> `readonly` `optional` **zswapOffer?**: [`ZswapOfferFactory`](../type-aliases/ZswapOfferFactory.md)
