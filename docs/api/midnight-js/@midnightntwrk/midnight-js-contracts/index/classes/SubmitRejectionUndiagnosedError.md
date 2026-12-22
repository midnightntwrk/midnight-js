[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / SubmitRejectionUndiagnosedError

# Class: SubmitRejectionUndiagnosedError

An error indicating that a submission was rejected and that whether the
network crossed the ledger fork under it could not be established.

The submission rejection is what happened to the transaction and is always
the FIRST entry of `errors`, [reason](#reason) is why
no diagnosis could be made, and `cause` names the proximate failure.

DO NOT COPY THE CARRIED REJECTION'S CODE ONTO THIS ERROR. It has its own.

## See

 - [ErrorTaxonomy](../../documents/ErrorTaxonomy.md) for why the two codes name different things.
 - [ForkCrossedRemediation](../../documents/ForkCrossedRemediation.md) for the two reasons.

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new SubmitRejectionUndiagnosedError**(`operation`, `rejection`, `undiagnosed`): `SubmitRejectionUndiagnosedError`

#### Parameters

##### operation

[`SubmittedOperation`](../type-aliases/SubmittedOperation.md)

Which operation was rejected.

##### rejection

`unknown`

The submit rejection, already sanitized. Always the FIRST
                 entry of `errors`.

##### undiagnosed

[`SubmitRejectionUndiagnosedCause`](../type-aliases/SubmitRejectionUndiagnosedCause.md)

Why no diagnosis could be made.

#### Returns

`SubmitRejectionUndiagnosedError`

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

See [ForkCrossedDuringOperationError.circuitId](ForkCrossedDuringOperationError.md#circuitid).

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_SUBMIT_REJECTION_UNDIAGNOSED"` = `CONTRACTS_ERROR_CODES.SUBMIT_REJECTION_UNDIAGNOSED`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)

***

### contractAddress

> `readonly` **contractAddress**: `string` \| `undefined`

See [ForkCrossedDuringOperationError.contractAddress](ForkCrossedDuringOperationError.md#contractaddress).

***

### errors

> `readonly` **errors**: readonly `unknown`[]

The submission rejection first, then the failure to read the network's ledger version again, when there was one.

***

### kind

> `readonly` **kind**: [`SubmittedOperationKind`](../type-aliases/SubmittedOperationKind.md) \| `"transaction"`

***

### reason

> `readonly` **reason**: `"network-version-read-failed"` \| `"network-version-went-backwards"`

Which of the two undiagnosable conditions this is.

***

### startEra

> `readonly` **startEra**: `"v9"` \| `"v10"` \| `"v8"`

The era the operation resolved when it started.
