[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-utils](../../README.md) / [index](../README.md) / hasForeignErrorCode

# Function: hasForeignErrorCode()

> **hasForeignErrorCode**\<`C`\>(`e`, `code`): `e is Error & { code: C }`

Type guard for "this error carries exactly `code`", where `code` belongs to someone else, such
as Node's `ECONNREFUSED`. A framework code is refused at compile time and, by its `MIDNIGHT_JS_`
prefix, at run time.

## Type Parameters

### C

`C` *extends* `string`

## Parameters

### e

`unknown`

### code

`ForeignErrorCode`\<`C`\>

## Returns

`e is Error & { code: C }`

## Throws

InvalidArgumentError if `code` carries this framework's own `MIDNIGHT_JS_` prefix.
  That is a mistake at the call site, not a property of `e`, so it is raised
  rather than reported as a non-match.

## See

[ErrorVocabulary](../../documents/ErrorVocabulary.md) for why the two guards are separate, and why one
  gate cannot cover both cases.
