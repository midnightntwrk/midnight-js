[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-indexer-public-data-provider](../../README.md) / [index](../README.md) / IndexerSubscriptionField

# Type Alias: IndexerSubscriptionField

> **IndexerSubscriptionField** = `"blocks"` \| `"contractActions"` \| `"contractEvents"`

Subscription payload fields the indexer provider depends on.
Narrowing this to a literal union prevents typos at throw sites and
documents the exhaustive set of fields the provider currently reads.
