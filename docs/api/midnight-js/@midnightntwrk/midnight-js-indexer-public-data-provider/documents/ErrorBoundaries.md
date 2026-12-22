[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-indexer-public-data-provider](../README.md) / ErrorBoundaries

# What `IndexerError` covers, and the failures that escape it

`IndexerError` is the base class for the errors this provider raises itself.
Like every midnight-js error it extends `MidnightJsError` and carries a registered
`code` and `category` (ADR 0017).

Two failure classes are deliberately kept outside it. Both report something that is
NOT an indexer fault, and wrapping them would hide what they are — sending a
caller to investigate the indexer over a problem that is somewhere else entirely.

## `DeserializationError`

From `@midnightntwrk/midnight-js-utils`. Bytes that will not decode, whichever
era's runtime read them.

It carries the era, the `protocolVersion`, the method and the record on its
`context.details`. Wrapped as an `IndexerError`, all of that becomes a detail of
"the indexer failed", which is the wrong first question.

## `Ledger8RuntimeMissingError`

From `@midnightntwrk/midnight-js-protocol`. The pre-fork ledger runtime could
not be acquired for a ledger 8 record.

That is an installation or bundling failure in the CONSUMER'S OWN dependency
tree, not a bad record and not a bad response. A caller who saw it as an
`IndexerError` would go looking at the indexer, which is working correctly.

## Other errors outside `IndexerError`

Three more errors a call can raise are not `IndexerError`s either:

- `TagParseError` (`midnight-js-utils`): a state or payload carries no supported
  version tag.
- `InvalidArgumentError` (`midnight-js-protocol`): a malformed contract address,
  or a `watchFor*` call got a `maxWaitMs` that is not a positive integer within
  the timer limit.
- `WatchTimeoutError` (`midnight-js-types`): a `watchFor*` call waited longer
  than its `maxWaitMs`.

## Catching everything a read can raise

Branch on `errorCategory(e)` first, then on `code` via `hasErrorCode`, both from
`@midnightntwrk/midnight-js-utils`. All the escaping errors above are midnight-js
errors too, so `isMidnightJsError` recognises them. Do not treat
`instanceof IndexerError` as exhaustive over a read — it is exhaustive over this
provider's own faults, which is a narrower thing — and do not rely on `instanceof`
at all where two copies of a package may be installed.
