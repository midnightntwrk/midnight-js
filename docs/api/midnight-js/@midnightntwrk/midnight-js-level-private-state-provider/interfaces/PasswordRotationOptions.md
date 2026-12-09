[**Midnight.js API Reference v6.0.0**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-level-private-state-provider](../README.md) / PasswordRotationOptions

# Interface: PasswordRotationOptions

## Properties

### maxEntries?

> `readonly` `optional` **maxEntries?**: `number`

The most entries a rotation re-encrypts. Defaults to 10000. A store with more entries fails
with `PrivateStateLimitExceededError`, and nothing is changed.
