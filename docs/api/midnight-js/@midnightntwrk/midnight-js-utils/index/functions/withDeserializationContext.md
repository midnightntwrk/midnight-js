[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-utils](../../README.md) / [index](../README.md) / withDeserializationContext

# Function: withDeserializationContext()

> **withDeserializationContext**\<`T`\>(`callSite`, `fn`): `T`

Wraps a synchronous deserialization call: whatever `fn()` throws, including a non-`Error` value,
is classified and re-thrown as a `DeserializationError` with structured context and the original
on `cause`. Prefer the typed wrappers in `./typed-wrappers.ts`; use this only where none fits.

## Type Parameters

### T

`T`

## Parameters

### callSite

[`DeserializationCallSite`](../interfaces/DeserializationCallSite.md)

### fn

() => `T`

## Returns

`T`

## Throws

When `fn()` throws anything at all.

## Throws

When `fn()` returns a thenable: it is synchronous only.

## See

[ErrorVocabulary](../../documents/ErrorVocabulary.md)
