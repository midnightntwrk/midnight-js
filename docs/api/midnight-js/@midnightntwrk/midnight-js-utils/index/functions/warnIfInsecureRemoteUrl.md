[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-utils](../../README.md) / [index](../README.md) / warnIfInsecureRemoteUrl

# Function: warnIfInsecureRemoteUrl()

> **warnIfInsecureRemoteUrl**(`url`, `label`): `void`

Emits a `console.warn` when `url` uses an unencrypted scheme (`http:` or `ws:`)
targeting a non-loopback host. No-op for encrypted schemes (`https:`, `wss:`),
other schemes, and unparseable input.

Call it once when a provider is constructed, so a misconfigured remote endpoint is reported
before anything is sent in clear text. It never throws; the call sites' own protocol checks
reject an unusable URL.

## Parameters

### url

`string`

An absolute URL string to inspect (e.g. `https://indexer.example/graphql`).

### label

`string`

Human-readable label used in the warning (e.g. "indexer query URL").

## Returns

`void`
