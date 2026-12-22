[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / Ledger8Engine

# Interface: Ledger8Engine

The pre-fork ledger 8 execution capabilities createLedger8Engine
builds. Every value crossing it is plain data or an era handle; no `Effect`
reaches a caller.

## See

[EraBoundary](../../documents/EraBoundary.md)

## Methods

### composeMaintenanceTx()

> **composeMaintenanceTx**(`request`): `Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

Composes an UNPROVEN v8 transaction carrying one maintenance update
(insert a verifier key, remove one, or replace the authority). Does not
check whether the targeted key slot is occupied.

#### Parameters

##### request

`Ledger8MaintenanceRequest`

#### Returns

`Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

#### Throws

ComposeOptionError Naming `'networkId'`, `'ttl'`, `'signingKey'`,
  `'newSigningKey'` or `'contractStateBytes'` when that option is unusable.

#### Throws

MaintenanceAuthorityMismatchError When the authority has no
  committee, needs more than one signature, or the signing key is not its
  first member.

#### Throws

ComposeFailedError At stage `'maintenance-update'` when the address,
  compact-js or the ledger refuses the update, with that failure on `cause`;
  a coded cause is rethrown as itself.

#### Throws

InvalidArgumentError When an untyped caller names an unknown update kind.

***

### executeCircuit()

> **executeCircuit**\<`C`, `PS`\>(`options`): `Promise`\<[`TranscriptPojo`](TranscriptPojo.md)\>

Runs one circuit against the decoded contract state the chain serves,
with the balances on the same value ([Ledger8CircuitOptions.contractState](Ledger8CircuitOptions.md#contractstate)).

#### Type Parameters

##### C

`C` *extends* [`Ledger8EngineContract`](Ledger8EngineContract.md)

##### PS

`PS`

#### Parameters

##### options

[`Ledger8CircuitOptions`](Ledger8CircuitOptions.md)\<`C`, `PS`\>

#### Returns

`Promise`\<[`TranscriptPojo`](TranscriptPojo.md)\>

#### Throws

StateConversionFailedError At stage `'state conversion'` when the
  state cannot be decoded, does not re-encode to its source, or carries a
  balance the ledger 8 runtime cannot read.

#### Throws

InvalidArgumentError When the contract declares no circuit of that name, or
  `nowSeconds` is not a finite number.

***

### executeConstructor()

> **executeConstructor**\<`C`, `PS`\>(`options`): `Promise`\<[`ConstructorResultPojo`](ConstructorResultPojo.md)\>

Runs one ledger 8 constructor and returns the state it built, with a
verifier key registered for every declared entry point.

#### Type Parameters

##### C

`C` *extends* [`Ledger8EngineContract`](Ledger8EngineContract.md)

##### PS

`PS`

#### Parameters

##### options

[`Ledger8ConstructorOptions`](Ledger8ConstructorOptions.md)\<`C`, `PS`\>

#### Returns

`Promise`\<[`ConstructorResultPojo`](ConstructorResultPojo.md)\>

#### Throws

ComposeOptionError Naming option `'signingKey'` when a supplied key
  is not the 32 bytes of hex the ledger 8 runtime reads.

#### Throws

ComposeFailedError At stage `'deploy-verifier-key-blob'` when the
  ledger refuses the bytes served for a circuit.

#### Throws

ContractExecutionError When the key reader serves no key for a
  declared entry point; compact-js's refusal is on `cause`.

***

### wrapKeepStateCall()

> **wrapKeepStateCall**(`options`): `Promise`\<[`ContractCallPrototype`](https://github.com/midnightntwrk/midnight-ledger)\>

Wraps a ledger 8 transcript into a v9 call prototype against the migrated
v9 contract state, which must already register the circuit's operation.

#### Parameters

##### options

[`WrapKeepStateCallOptions`](WrapKeepStateCallOptions.md)

#### Returns

`Promise`\<[`ContractCallPrototype`](https://github.com/midnightntwrk/midnight-ledger)\>

#### Throws

Ledger9RuntimeMissingError If the ledger 9 runtime cannot be loaded.

#### Throws

ComposeFailedError At stage `'wrap-call'` when the state registers
  no operation for the circuit, or `'call-verifier-key'` when that
  operation has no verifier key.
