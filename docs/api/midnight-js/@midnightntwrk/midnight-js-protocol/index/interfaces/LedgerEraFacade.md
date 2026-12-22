[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / LedgerEraFacade

# Interface: LedgerEraFacade

The facade of one ledger era, obtained from `loadLedgerEra`. Both eras expose
the same synchronous methods; [LedgerEraFacade.version](#version) says which era
an object is bound to.

Every value crossing it is plain data (`Uint8Array`s and plain objects), so a
result survives `structuredClone` and a worker boundary.

## See

[EraBoundary](../../documents/EraBoundary.md)

## Properties

### version

> `readonly` **version**: `"v8"` \| `"v9"` \| `"v10"`

The era this object is bound to — the value that was passed to `loadLedgerEra`.

## Methods

### composeCallTx()

> **composeCallTx**(`options`): [`ComposeCallResultPojo`](ComposeCallResultPojo.md)

Composes an UNPROVEN call transaction and serializes it. Ledger 8 composes
exactly one call. A call's Zswap offer is a factory that receives the
transcript split this method resolves; an offer is refused on neither era.

#### Parameters

##### options

[`ComposeCallOptions`](ComposeCallOptions.md)

The calls to compose and the transaction-wide envelope.

#### Returns

[`ComposeCallResultPojo`](ComposeCallResultPojo.md)

The serialized UNPROVEN transaction and each call's partition.

#### Throws

ComposeOptionError if an option is unusable on this era: an empty
`networkId`, an invalid `ttl`, unreadable state or ledger-parameter bytes,
or more than one call on ledger 8. `option` names it.

#### Throws

ComposeFailedError if a call cannot be assembled; `stage` names
which step refused it.

#### See

[ComposeRefusalOrder](../../documents/ComposeRefusalOrder.md)

***

### composeDeployTx()

> **composeDeployTx**(`options`): [`DeployResultPojo`](DeployResultPojo.md)

Composes an UNPROVEN deploy transaction. Returns the address because a
deploy mints a fresh nonce, so the caller cannot recompute it.

#### Parameters

##### options

[`ComposeDeployOptions`](ComposeDeployOptions.md)

The initial state, its verifier keys, and the envelope.

#### Returns

[`DeployResultPojo`](DeployResultPojo.md)

The serialized UNPROVEN transaction, the address the deployment
will have, and the initial state that address was derived from.

#### Throws

ComposeOptionError if an option is unusable on this era: an empty
`networkId`, an invalid `ttl`, unreadable state bytes, or `verifierKeys`
omitted for a state that still declares a blank key. `option` names it.

#### Throws

ComposeFailedError if the keys do not match the declared entry
points or the ledger rejects a key blob; `stage` names which check.

#### See

 - [VerifierKeys](../../documents/VerifierKeys.md)
 - [ComposeRefusalOrder](../../documents/ComposeRefusalOrder.md)

***

### decodeContractState()

> **decodeContractState**(`raw`): [`ContractStatePojo`](ContractStatePojo.md)

Reads a raw, serialized contract-state envelope written by this era into
plain data: its primary state, and the entry points it declares with the
verifier key registered against each.

#### Parameters

##### raw

`Uint8Array`

The serialized contract-state envelope.

#### Returns

[`ContractStatePojo`](ContractStatePojo.md)

The decoded state. A `verifierKey` absent on an entry point means
that slot was never deployed, not that the key is empty.

#### Throws

StateDecodeFailedError if this era's decoder rejects `raw`.

#### Throws

StateInconsistentError if the decoded state is internally
inconsistent — an entry point it cannot resolve, a verifier key that will
not hash, or no usable balance.

#### See

[FailClosedDecoding](../../documents/FailClosedDecoding.md)

***

### extractState()

> **extractState**(`raw`): [`EncodedStateValue`](https://github.com/midnightntwrk/midnight-ledger)

Reads the primary state out of a raw, serialized contract-state envelope
written by this era.

#### Parameters

##### raw

`Uint8Array`

The serialized contract-state envelope.

#### Returns

[`EncodedStateValue`](https://github.com/midnightntwrk/midnight-ledger)

The primary state read out of the envelope.

#### Throws

StateDecodeFailedError if this era's decoder rejects `raw`,
including an envelope the other era wrote; the decoder's diagnosis is on `cause`.

#### See

[FailClosedDecoding](../../documents/FailClosedDecoding.md)
