[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../README.md) / ErrorTaxonomy

# The error taxonomy

This package raises errors from two ledger eras, across a pipeline that spends
real money before it finishes. Which class a failure arrives as, whether it
carries a registered code, and where in the pipeline it is raised are all
decisions rather than accidents. This document records those decisions in one
place, so a docstring can state what an error means and leave why it is shaped
that way here.

The code is `packages/contracts/src/errors.ts`. The remediation an error asks
for is a separate thread — see [ForkCrossedRemediation](../../midnight-js/documents/ForkCrossedRemediation.md).
The order a ledger 8 operation runs in, which fixes where each refusal can
sit, is [KeepStatePipeline](../../midnight-js/documents/KeepStatePipeline.md).

## One class per fault

Each fault is one class. A field on it says which case it was: `operation`,
`reason` or `stage`. Classes are merged only inside one category (ADR 0017), so
a caller never has to read the field to learn what to do about the fault. The
field only tells it which case it is in.

A wrong-era fault stays split by who is at fault:

| Class | Category | Who is at fault |
|---|---|---|
| `EraMismatchError` | USAGE | The caller passed a value of the wrong era. |
| `EraInvariantViolationError` | INTERNAL | A provider or the framework broke the era rule. |
| `PublicStatesEraMismatchError`, `IndexerInconsistencyError` | INTEGRITY | The data served does not agree with itself. |
| `UnknownLedgerEraError` | ENVIRONMENT | The provider or midnight-js is too old for the value. |

## One class to catch for a failed transaction

`TxFailedError` is the class to catch for "this framework submitted a
transaction and the chain recorded it as something other than success", in
either era. A v4-style `catch (e) { if (e instanceof TxFailedError) ... }`
around a ledger 8 call catches it.

Its constructor is `TxFailedError(operation, record, details)`:

- `operation` is `'call'`, `'deploy'`, `'insert-verifier-key'`,
  `'remove-verifier-key'` or `'replace-authority'`.
- `record` is the era-tagged `FinalizedTxRead` the chain reported. Narrow on
  `record.era` before `record.tx` is touched. The message names the status, the
  transaction id and hash, the block height and the failed segments; every
  other field is read from `record`.
- `contractAddress`, `circuitId`, `signingKey` and `privateState` are optional
  members. `privateState` is set by a call or a deploy. The
  constructor requires the ones each operation always has: `contractAddress`
  and `signingKey` for a deploy or a replacement, `contractAddress` and
  `circuitId` for a verifier key update, `circuitId` for a call. A ledger 9
  call never sets `contractAddress`; a ledger 9 scope's `circuitId` is a list of
  every circuit it merged. A ledger 8 scope sets `contractAddress`, and its
  `circuitId` names every merged circuit, joined by `', '`.

### Why the shared code sits on the class

The code is the contract (ADR 0017); `instanceof` is a convenience. It is
identity-based: with two copies of this package resolved in one process it
returns `false`, and a failed transaction walks past a correctly written handler.
`TxFailedError.code` is the branch that always works.

One code, `TX_FAILED`, covers every operation. What a caller needs to
distinguish is WHICH operation failed, which `operation` already answers, not a
finer code.

## Which errors carry a registered code, and which do not

Every class here carries a registered code (ADR 0017). The codes for ledgers 8, 9
and 10 tell the caller how to handle each failure.

- `Ledger8SigningKeyError` (`LEDGER8_SIGNING_KEY`, USAGE), `reason` `'unusable'`
  or `'unavailable'`.
- `Ledger8UnconfirmedError` (`LEDGER8_UNCONFIRMED`, UNCERTAIN), `operation`
  `'deploy'` or `'replace-authority'`. It is `UNCERTAIN` because the deployment
  or the replacement may still land.
- `Ledger8NotStoredError` (`LEDGER8_NOT_STORED`, ENVIRONMENT), `operation`
  `'deploy'` or `'replace-authority'`, and `stage` `'signing-key'` or
  `'private-state'`. For a deploy, `Ledger8UnconfirmedError` and
  `Ledger8NotStoredError` carry the constructor's private state on `privateState`.
- `Ledger9UnconfirmedError` (`LEDGER9_UNCONFIRMED`, UNCERTAIN) and
  `Ledger9NotStoredError` (`LEDGER9_NOT_STORED`, ENVIRONMENT): the ledger 9
  counterparts of the two above: both have `operation`, `Ledger9NotStoredError`
  also has `stage`. A ledger 9 deploy carries the constructor's private state as
  `privateState`, and any failure of the `submitTx` call itself counts as
  unconfirmed, because the node may still have the transaction.
- `Ledger10UnconfirmedError` (`LEDGER10_UNCONFIRMED`, UNCERTAIN) and
  `Ledger10NotStoredError` (`LEDGER10_NOT_STORED`, ENVIRONMENT) carry the same
  recovery fields for ledger 10 deployments and authority replacements.
- `Ledger8CallUnsupportedError` (`LEDGER8_CALL_UNSUPPORTED`, USAGE), `reason`
  `'shielded-spend'` or `'unmappable-recipient'`.
- `Ledger8AmbiguousEntryPointError` (`LEDGER8_AMBIGUOUS_ENTRY_POINT`,
  INTEGRITY).

Use `isContractRecoveryError(error)` to recognise unconfirmed submissions and
failed local writes across ledgers 8, 9 and 10. Save the signing key and any
private state before handling the failure. Handle `TxFailedError` separately
when the chain reports a failed transaction.

The four reason and stage types are exported flat, next to the classes:
`Ledger8SigningKeyReason`, `Ledger8KeyedOperation`, `Ledger8NotStoredStage` and
`Ledger8CallUnsupportedReason`. There is no `Ledger8` namespace
([ADR 0018](../../../_media/0018-name-single-ledger-code-after-its-ledger.md)).

Every refusal for a value of the wrong era is one `EraMismatchError`
(`ERA_MISMATCH`), and its `reason` says which. Where the old classes carried a
typed field the merged class cannot hold (`networkVersion`, `circuitId`,
`received`, `contractAddress`, `operation`), the value is in the message,
through `detail`.
`SubmitRejectionUndiagnosedError` is the exception that proves the rule: it has
its own code, and **the code of the rejection it carries must not be copied onto
it**. The two name different things — one is what the network did, the other is
that no diagnosis of it could be made.

## Refuse before the caller pays

Four refusals exist to convert a late, paid-for failure into an early, free
one. Each replaced a real failure mode, and the placement is the point.

### `LedgerParametersUnservedError`

`queryContractState` returns a `ContractStateAndParametersRead`, whose
`ledgerParameters` is required, and the bundled indexer provider refuses a block
that carries none. A provider written in JavaScript is out of reach of the
types, though, and this pipeline has just read the chain, so an absent parameter
set *here* is a provider that did not serve them, not a caller with no read
surface.

Only parameters that are absent (`undefined` or `null`) are taken as unserved.
Parameters served in a shape that is not a `SerializedLedgerParameters` are refused with
`UnknownLedgerEraError` instead, because the provider did serve something, in
the shape of a pre-5.0.0 provider. Taking that as absent would blame the wrong
fault.

It is raised instead of substituting the ledger's initial parameters, which is
what happened before and is the failure this class exists to replace: the
partitioner drew the guaranteed/fallible boundary from a cost model the chain
does not run, the caller paid to prove the result, and the node then refused the
guaranteed segment with `Transcript(Execution(OutOfGas))`. Nothing in that path
named the cost model, so the diagnosis was unreachable from the error.

The compatibility path still exists for a caller that genuinely cannot read the
chain, but it has to be selected by name — `INITIAL_LEDGER_PARAMETERS` in
`midnight-js-protocol`.

### `PublicStatesEraMismatchError`

A call is built from the contract state, the ledger parameters and the zswap
chain state of one read. A `PublicStatesRead` is typed as one era, but a
provider written in JavaScript can serve parameters or a zswap state of another
era, or none. The v8 pipeline composes for the head's era, and checks the era of
the parameters it read against that era the same way, with `expected` the head. Decoding those would
fail inside the runtime with a message that tells the dApp to pass a decoder it
never passes. So the era of each state is checked before anything is decoded,
and the refusal names the state and the provider as the fault.

Before that check each state is rebuilt from its `era` and `serialize()` with the
`fromBytes` of the class of its kind (`SerializedContractState`,
`SerializedLedgerParameters`, `SerializedZswapChainState`). The class guards, such as
`SerializedContractState.isSerializedContractState`, answer `false` for
a state made by a second installed copy of `@midnightntwrk/midnight-js-types`,
and a dApp can end up with two copies the same way it ends up with two runtimes.
Refusing such a state would name a provider fault where there is none. The
rebuild checks the tag again, so forged bytes and a state of another kind are
still refused, with `InvalidSerializedStateError` (`tag-mismatch`). A state that is
present but names no known era is not "missing": it is refused with
`UnknownLedgerEraError`. Its `requestedVersion` is `undefined` when the
value carried no era at all, and the message points to an outdated provider. A
state with a known era but no `serialize()` still gives `InvalidSerializedStateError`.

States a caller passes in itself, to `createLedger9UnprovenCallTxFromInitialStates`,
are not a provider fault, so they are not refused with this class. The builder runs
the same rebuild. A value that is not a serialized state, or ledger parameters or a
zswap chain state that the v9 ledger did not write, is refused with
`InvalidArgumentError`, which names the option. A v8 contract state passed to a
ledger 9 call is refused with `EraMismatchError`, reason
`'ledger8-contract-state-unsupported'`. All of this happens before any proof.

A framework decoder that fails on the bytes after a valid tag throws its own
`DeserializationError` (`MIDNIGHT_JS_U_DESERIALIZATION_FAILED`, INTEGRITY).
`deserialize` of the serialized state rethrows it unchanged, so the error does not tell the
dApp to pass a decoder it never passed.

### `Ledger8CallUnsupportedError`, reason `'shielded-spend'`

Building a transaction's Zswap offer for a spend of a coin the contract already
holds on chain needs the contract's Zswap CHAIN state, to locate the coin's
commitment in the chain's Merkle tree. The ledger 8 pipeline does not read
one. A coin the same call produced needs no chain state — it is paired with its
own output as a transient — which is why only spends of previously held coins
are refused. The other reason, `'unmappable-recipient'`, refuses a shielded
payment to a recipient whose encryption key cannot be resolved.

Raised BEFORE the offer is built rather than left to fail deeper. Without it the
condition surfaced as a bare assertion inside the offer builder, naming neither
the era nor the circuit, which told a caller nothing about why its call could not
be composed.

The fix is to supply the ledger 8 path with a Zswap chain state, tracked
separately. Until then this refuses in the caller's own test run rather than in
production.

### `EraMismatchError`, reason `'scope-era-mismatch'`

A scope function bound to one ledger era — `withLedger8ContractScopedTransaction`
or `withLedger9ContractScopedTransaction` — was run on a head of the other era.
`detail` names the function and the head era.

It is raised when the scope is CREATED, and from the head READING alone — before
that era's runtime is acquired. Both placements are load-bearing and must not
move later. The message points at `withContractScopedTransaction`, which runs the
scope of the era the head is on.

## After submission, the signing key rides along

The ledger 8 deploy path has a region that begins the moment a deployment is
submitted. Inside it, a deployment may exist on chain under a maintenance
authority whose key this process is the only holder of. Every error raised in
that region carries the key.

### The two post-submission classes

`Ledger8UnconfirmedError` with `operation` `'deploy'` covers the window where the chain's answer is
unknown: the read surface rejecting, a record whose version tag is missing or
unrecognised, and a record arriving from an era the head this deployment composed
on cannot have recorded. One class over all of them, because the caller's action
is the same in each — the transaction may still finalize, this error holds the
only copy of the signing key, and the address has to be checked before deploying
again. One class does not mean one message: the wording states which condition
was hit.

It wraps the underlying failure on `cause` rather than replacing it. The reason
the deployment is unconfirmed — an unreachable indexer, a timeout, an untagged
payload, an era violation — is what a caller branches on, and this class adds the
one fact that failure cannot carry, the key the submitted deployment was built
with. An era violation reaching `cause` unchanged is what keeps
`cause instanceof EraInvariantViolationError`, its method and its registered code
reachable.

`Ledger8NotStoredError` with `operation` `'deploy'` is the case where the answer arrived and it was
success, but the private-state provider refused to record it locally. The
contract exists, its maintenance authority is built from this error's key, and
deploying again is the one thing a caller must not do.

It carries the signing key over BOTH of its writes even though only one of them
can strand it. One class over the whole after-success region is what makes the
region's guarantee checkable: no `await` in it may reject without the key riding
along.

`Ledger8UnconfirmedError` is reachable only AFTER submission. Every refusal
ahead of it is raised with no key having been sampled.

On ledgers 9 and 10, deployment and authority replacement follow the same rules.
The key is written first, each write is wrapped, and a deploy's errors also
carry its private state.

### The key is named, never rendered

`TxFailedError.signingKey` (after a failed deploy or replacement) and the
`signingKey` of the `Ledger8*`, `Ledger9*` and `Ledger10*` unconfirmed and not-stored errors are
referenced in their classes' documentation but never interpolated into a
message. An error message reaches logs and issue trackers. Those `Ledger8*`, `Ledger9*` and `Ledger10*`
keys may be the only copy of the authority over a deployment or a replacement
that landed. The `TxFailedError` key authorizes nothing when the message says the
deploy or replacement was not applied: do not store it. When the message says the
operation may have landed, read the chain first, and store the key only if it
landed.

`TxFailedError.privateState` follows the same rule: never in the message, not
enumerable, and never stored. So does the `privateState` a deploy's unconfirmed
and not-stored errors carry. A call carries the next private state it computed, a
deploy the private state its constructor produced. Neither can be derived again, so
the error is the only copy. The caller reads the chain and decides whether to store
it. A scope carries only the state after its last call.

The key is not enumerable either. `Object.keys`, object spread, `JSON.stringify`
and a logger that serializes the properties of an error leave it out; the
caller reads it as `error.signingKey`.

## Why a failed deploy is not a failed call

A failed deploy and a failed call are the same class, `TxFailedError`, but the
remediation in the message differs by `operation` — the same reason
`ForkCrossedDuringOperationError` writes a deploy's remediation separately. A failed call can simply be run again. A failed deploy
left no contract, and a new attempt mints a fresh nonce, so it lands at a
different address, unless the message says the deploy may have landed.

## Messages state the consequence per status

`TxFailedError` states the local-versus-chain consequence per STATUS, because the
two differ.

With the whole transaction rejected, nothing landed. With a fallible-phase
failure, every guaranteed effect is kept — and this pipeline places every
movement it makes in the guaranteed segment, so the chain moved while the private
state was not stored. The error hands that private state back on `privateState`.

Contract deployment and maintenance updates are the exception. The ledger applies
them only in the fallible phase, and a failed fallible segment is dropped whole.
When theirs is the only fallible segment in the record, `FailFallible` means the
contract was not deployed and the maintenance update was not applied. Only the
guaranteed effects, such as fees, are kept. Each fallible segment commits or rolls back on its
own, so a transaction with more than one (another transaction merged into it, for
example) can fail in a different segment while the deploy or update lands. Then, and
when the record names no segments, the message says the operation may have landed
and asks the caller to read the chain.

## When no diagnosis can be made

`SubmitRejectionUndiagnosedError` reports that a submission was rejected and that
whether the network crossed the ledger fork under it could not be established.

It is a `MidnightJsError` that carries an `errors` list because nothing may be
dropped: the submission rejection is what happened to the transaction, and
`reason` is why no diagnosis could be made. `cause` names the proximate failure, so a consumer walking only
cause chains still lands somewhere useful. The rejection is always the FIRST
entry of `errors`.

The two undiagnosable conditions and what each asks of a caller are in
[ForkCrossedRemediation](../../midnight-js/documents/ForkCrossedRemediation.md).

## Related reading

`packages/protocol/docs/compose-refusal-order.md` covers the order in which the
composer's own refusals are checked, and why that order is fixed.
`packages/protocol/docs/fail-closed-decoding.md` covers the three classes a read
of contract-state bytes can fail with, and why they are three rather than one.
