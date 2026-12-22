[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / latestNetworkLedgerVersion

# Function: latestNetworkLedgerVersion()

> **latestNetworkLedgerVersion**(`source`): `Promise`\<`"v8"` \| `"v9"` \| `"v10"`\>

Queries `source` for the network's latest protocol version and
resolves it to a [LedgerEra](../type-aliases/LedgerEra.md).

`source` must read the network on every call, never cache: a stale reading
is wrong exactly at the fork boundary. See ADR 0007.

## Parameters

### source

[`ProtocolVersionSource`](../interfaces/ProtocolVersionSource.md)

The indexer or node client to ask for the latest version.

## Returns

`Promise`\<`"v8"` \| `"v9"` \| `"v10"`\>

A promise for the [LedgerEra](../type-aliases/LedgerEra.md) of the network's latest block.

## Throws

[UnknownProtocolVersionError](../classes/UnknownProtocolVersionError.md) tagged with the `construct`
path, on the same two conditions as [protocolVersionToLedger](protocolVersionToLedger.md). A
rejection from `source.queryLatestProtocolVersion()` propagates unchanged.
