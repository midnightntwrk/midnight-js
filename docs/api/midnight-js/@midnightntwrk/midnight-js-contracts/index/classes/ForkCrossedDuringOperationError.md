[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / ForkCrossedDuringOperationError

# Class: ForkCrossedDuringOperationError

An error indicating that the network crossed the ledger fork between an
operation reading the network's ledger version and its transaction being submitted, and
that a fresh read confirms the move.

Carries a two-step remediation, and the order matters: verify the transaction
did not finalize BEFORE acting, because a submission rejected while the network
was crossing the fork can still have been recorded.

The provider's own rejection travels on `cause`, already sanitized of
anything that could carry transaction or witness material — see
[ProviderFailedError](ProviderFailedError.md), which is the form it arrives in.

## See

[ForkCrossedRemediation](../../documents/ForkCrossedRemediation.md) for why a submit rejection is diagnosed
     rather than propagated, and why a deploy's remediation differs.

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new ForkCrossedDuringOperationError**(`operation`, `freshEra`, `cause`): `ForkCrossedDuringOperationError`

#### Parameters

##### operation

[`SubmittedOperation`](../type-aliases/SubmittedOperation.md)

Which operation was rejected. Flattened onto the error
                 rather than nested, so a caller reads `error.circuitId`
                 without knowing this type exists.

##### freshEra

`"v9"` \| `"v10"` \| `"v8"`

The era a fresh read of the network reports now. Retained on the
                error because it is what a caller re-runs against.

##### cause

`unknown`

The submit rejection, already sanitized.

#### Returns

`ForkCrossedDuringOperationError`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`constructor`](../../../midnight-js/index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`category`](../../../midnight-js/index/classes/MidnightJsError.md#category)

***

### circuitId

> `readonly` **circuitId**: `string` \| `undefined`

The entry point that was run, so a caller with several in flight knows which. `undefined` only for
a `'transaction'` whose caller named no circuit.

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_FORK_CROSSED_DURING_OPERATION"` = `CONTRACTS_ERROR_CODES.FORK_CROSSED_DURING_OPERATION`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)

***

### contractAddress

> `readonly` **contractAddress**: `string` \| `undefined`

The contract to reconcile, which is the first remediation step's subject. `undefined` only for a
`'transaction'`, whose contract `submitTx` does not know.

***

### freshEra

> `readonly` **freshEra**: `"v9"` \| `"v10"` \| `"v8"`

The era a fresh read of the network reports now. Retained on the
                error because it is what a caller re-runs against.

***

### kind

> `readonly` **kind**: [`SubmittedOperationKind`](../type-aliases/SubmittedOperationKind.md) \| `"transaction"`

Whether the refused operation was a call, a deploy, a maintenance update or a transaction
submitted with `submitTx` / `submitTxAsync` — the discriminant a caller branches on, and which
remediation the message carries.

***

### startEra

> `readonly` **startEra**: `"v9"` \| `"v10"` \| `"v8"`

The era the operation resolved when it started.
