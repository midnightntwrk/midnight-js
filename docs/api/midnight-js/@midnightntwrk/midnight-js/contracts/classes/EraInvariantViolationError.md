[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / EraInvariantViolationError

# Class: EraInvariantViolationError

An error indicating that a provider, or the read surface, answered in a
different ledger era from the one the flow submitted.

One flow hands every provider a handle of a single era, so an answer in the other era means the
provider misbehaved or the flow points at the wrong network (see [EraDispatch](../../documents/EraDispatch.md)).

[EraInvariantViolationError.expected](#expected) names the only era the flow accepts back: `'v9'` for
the current era's flows, and the network's ledger version on the ledger 8 finalizing path, which
is recorded by whichever ledger the network is on.

[EraInvariantViolationError.received](#received) names the era that actually came
back. An answer that is not a transaction handle at all is a different
fault and raises `InvalidTransactionHandleError` instead; a read-surface
record whose `era` is missing or unrecognised raises
`UnknownLedgerEraError`.

## Extends

- [`MidnightJsError`](../../index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new EraInvariantViolationError**(`method`, `circuitId?`, `expected?`, `received?`, `contractAddress?`, `txId?`): `EraInvariantViolationError`

#### Parameters

##### method

[`ProviderMethod`](../../types/type-aliases/ProviderMethod.md)

The provider method that returned the payload.

##### circuitId?

`string` \| readonly `string`[]

The circuit, or circuits, whose flow this happened on,
                 when known. A dApp firing many circuits needs this to
                 tell which call broke.

##### expected?

`"v8"` \| `"v9"` \| `"v10"`

The only era this flow can accept back. Defaults to
                `'v9'`. See the class comment for which fact this names
                on each path.

##### received?

`"v8"` \| `"v9"` \| `"v10"`

The era the payload actually carried, when it carried a
                readable one. Named in the message: a refusal that states
                only what it wanted leaves the reader to find out what it
                got.

##### contractAddress?

`string`

The contract the payload was read for, when the
                       flow reads one contract's records.

##### txId?

`string`

The transaction the payload belongs to, when it is already on
            chain. A caller needs it to reconcile a transaction it cannot
            take back.

#### Returns

`EraInvariantViolationError`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`constructor`](../../index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`category`](../../index/classes/MidnightJsError.md#category)

***

### circuitId?

> `readonly` `optional` **circuitId?**: `string` \| readonly `string`[]

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_ERA_INVARIANT_VIOLATION"`

#### Overrides

[`MidnightJsError`](../../index/classes/MidnightJsError.md).[`code`](../../index/classes/MidnightJsError.md#code)

***

### contractAddress?

> `readonly` `optional` **contractAddress?**: `string`

***

### expected

> `readonly` **expected**: `"v8"` \| `"v9"` \| `"v10"`

***

### method

> `readonly` **method**: [`ProviderMethod`](../../types/type-aliases/ProviderMethod.md)

***

### received?

> `readonly` `optional` **received?**: `"v8"` \| `"v9"` \| `"v10"`

***

### txId?

> `readonly` `optional` **txId?**: `string`
