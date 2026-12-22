[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [types](../README.md) / asEffectOption

# ~~Variable: asEffectOption~~

> `const` **asEffectOption**: \<`T`\>(`obj`) => `Option.Option`\<`T`\>

Wraps an object into an `Option.some`.

## Type Parameters

### T

`T`

## Parameters

### obj

`unknown`

The value that should be wrapped into an `Option`.

## Returns

`Option.Option`\<`T`\>

An `Option.some` for `obj`.

## Deprecated

Use `Option.some` from `effect`. This helper casts any value to `T` unchecked.
