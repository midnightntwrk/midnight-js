---
title: KeepStatePipeline
---

# Running a ledger 8 contract

A contract compiled by the previous Compact toolchain keeps working across the
ledger fork. Before the fork its call is composed as a ledger 8 transaction;
after it, the same call is composed as an ordinary current-era transaction that
carries a ledger 8 call — the keep-state path. This document records how that
one operation is ordered, which parts touch the outside world, and the handful
of places where getting it wrong loses money silently rather than raising an
error.

Three modules implement it, and the split is deliberate:

| module | what it owns |
| --- | --- |
| `packages/contracts/src/internal/ledger8-pipeline.ts` | the orchestration ORDER, and nothing else — pure, handed an era and an engine as values |
| `packages/contracts/src/internal/ledger8-entry.ts` | everything that touches the outside world: the two acquisitions, and the fork-crossing diagnosis around the submit |
| `packages/contracts/src/internal/submit-payload.ts` | the provider round trip, one function per payload era, shared with every other submit path in the package |

Which pipeline an operation is allowed to take at all is a separate thread — see
[EraDispatch](./era-dispatch.md). The verifier-key check it performs is
[VerificationPath](./verification-path.md). How the ledger 8 flow sits behind
one router per role, and what happens to it when an era is added or removed, is
[ADR 0021](../../../docs/adr/0021-mirror-per-era-functions-and-route-each-role-once.md).

## No ledger 8 runtime dependency, not even in development

Every era-specific step is a call onto a `LedgerEraFacade` or a
`Ledger8ExecutionEngine`, both of which arrive as values. This package holds no
ledger 8 runtime dependency of any kind, because the engine's own construction
guard exists to detect a SECOND acquisition path for the ledger 8 runtime, and
an alias here would create one by construction.

That constraint shapes the engine type. The execution result carries live
ledger 8 runtime state handles, and nothing in this package may construct one,
so the slice is GENERIC in that state: the pipeline receives the handles on the
transcript and passes them on without looking inside. The real engine satisfies
the slice at the ledger 8 runtime's own state type, while a test replaying a
committed recording satisfies it at plain marker types.

What goes IN is one value, not two. The pipeline used to pass the balance as a
second option beside the state, which meant a caller could hand the engine two
halves of different reads and nothing could tell — the defect that produced
#1345. `Ledger8ExecuteRequest.contractState` is now the DECODED
`ContractStatePojo`, state and balances together, and the engine rebuilds a
whole ledger 8 `ContractState` from both halves; there is no second argument
left to get wrong.

The engine's members are declared with method syntax deliberately — their
parameters are then compared bivariantly, which is what lets the real engine
satisfy the slice even though its own request type names the ledger 8 runtime's
concrete contract and state shapes.

The transcript is narrowed the same way, to the members the pipeline actually
reads. That is the same narrowing discipline
`packages/protocol/src/lib/v8/executable.ts` applies to what it accepts from a
caller's artifact.

### What the narrowed transcript carries, and what it used to drop

`preContractState` used to be dropped. Nothing was lost by it — the pre-call
state the composition needs is the one `LedgerEraFacade.extractState` already
returned, and the state guard refuses to execute unless its decoding re-encodes
to exactly that value, so reading it off the transcript was only a second route
to the same bytes. It is carried now, generically, because compact-js publishes
it on `partitionInputs` and the fork-crossing re-partition in
`assemble-call.ts` reads it.

`postContractState` was dropped for the same reason until ADR-0010 reversed the
rule it rested on. It carries a live ledger 8 runtime handle, and such a handle
may now cross this boundary provided it travels with a plain-data twin — so it
is carried, generically, alongside `postContractStateEncoded`.

`result` used to be a third. It is plain data, and it is now carried: the
ledger 8 result types report the circuit's own return value on
`private.result`, exactly as the current era does. `zswapLocalState` is carried
for the same reason, and the caller's own new coins are filtered out of it — see
the era-neutral result bases in `midnight-js-types` and ADR-0009 for the rule
that keeps the two eras' surfaces in step.

## The two paths differ only in which era object they are handed

| path | head | era object | what it produces |
| ---- | ---- | ---------- | ---------------- |
| keep-state | `v9` | the current era | a current-era transaction carrying a ledger 8 call |
| ledger-8-native | `v8` | ledger 8 | a ledger 8 transaction |

There is no second composition branch. Both paths end at
`LedgerEraFacade.composeCallTx`, handing it the transcript as `kind: 'unpartitioned'`,
and the era object decides which ledger the call is bound onto.

`wrapKeepStateCall` is deliberately NOT called from here. The current era's
composition performs exactly the binding that wrap performs — both reach the
same assembly step — so calling the wrap first and then composing would do the
binding twice. Its result is a live ledger handle, which the ERA-AGNOSTIC facade
still may not answer with — that half of the transport rule survives
ADR-0010 and is DOCUMENTED by the `structuredClone` gate
(`packages/protocol/docs/era-boundary.md`). Documented, not enforced: a
`wasm-bindgen` instance is a plain object carrying an own `__wbg_ptr` number, so
it clones without throwing and the gate records a meaningless value rather than
failing. Treat the gate as a reminder of the rule, not as the thing that holds
it.

## The order one call runs in

`runLedger8CallPipeline` exists to fix this order: fetch the one snapshot, date
it, read the state and the key set off it, check the key, execute the circuit,
compose the transaction.

Note that reading and DECODING both precede the key check — `readLedger8Snapshot`
dates the envelope, then extracts the state, then decodes the entry points, and
only then does the pipeline compare a key. The envelope is dated before anything
decodes it; the key is checked after.

A deploy has no snapshot and no head read of its own — there is no deployed
contract to read yet — so `runLedger8DeployPipeline` executes the constructor on
the ledger 8 runtime, serializes the state it built, and composes the deploy
against the era. The `(artifact era, head era)` pairing a deploy is allowed on is
settled by the caller before it gets there.

### Both acquisitions happen at the start

The era and the engine are acquired once, before anything else runs, so no step
deeper in the pipeline awaits a runtime and no two steps can end up bound to
different acquisitions. They are independent and are started together: the head
read is a network round trip and the engine load instantiates WASM, and neither
needs the other's answer.

`resolveOperationEra` makes the single head read, and the era it resolves is used
for every era-dependent decision afterwards. Two later reads exist, each for one
case only, and neither happens on the ordinary path. `resolveContractStateEra`
re-reads the head when the fetched state's envelope is NEWER than that reading,
to tell a stale reading from an inconsistent one. `handleSubmitRejection`
re-reads it after a submission is rejected, to tell whether the fork crossed
under the operation (see [ForkCrossedRemediation](./stale-head-remediation.md)).

### Reading the snapshot

`readLedger8Snapshot` fetches the one contract-state snapshot an operation runs
against and dates it against the head era. The envelope is dated BEFORE anything
decodes it, so a decoder is never handed bytes from the other era.

`extractState` and `decodeContractState` are two separate reads of the same
bytes, and that is deliberate rather than an oversight: the extraction is the
state the circuit executes against and the decode is the key set. They fail
closed at different stages, and collapsing them would make one operation's
execution input depend on the key-set read having succeeded.

The verifier-key check is not part of the snapshot read. It is a per-entry-point
check and the read path checks several against one snapshot, so it is
`assertSnapshotVerifierKey`'s job, run against the snapshot the read returns.
`entryPoints` is an ARRAY and two byte entry points can decode to the same name.
That ambiguity is refused as `Ledger8AmbiguousEntryPointError` rather than resolved
by taking the first match: the chain dispatches on the raw bytes, not on the
decoded name, so checking one slot's key would not establish that the proof is
verified against that same slot. A proof verified against another slot is paid for
and then rejected at submission, which is the late failure this check exists to
prevent.

### Shielded coins the contract already held

`spendsHeldCoin` decides whether the offer can be built at all. An input paired
with an output of the same call is a transient, and the offer builder assembles
it from the pair alone; an input with no such pairing has to be located in the
chain's Merkle tree of commitments, which needs the contract's Zswap CHAIN state
— and the ledger 8 pipeline reads none. Such a call is refused with
`Ledger8CallUnsupportedError` with reason `'shielded-spend'`, before anything is
composed, so the refusal names the era and the circuit instead of surfacing as a
bare assertion inside the offer builder. Giving the ledger 8 path a chain state
is the real fix and is tracked separately.

The check shares the offer builder's own SERIALIZERS, so the two agree on coin
identity. The PAIRING itself is not shared: the builder consumes a matched
candidate from its map and this check uses a plain set, so two inputs that
serialize identically would pass here and then reach the builder's own
assertion. That needs a repeated nonce, so it is degenerate rather than
reachable — but the two are "the same test" only up to coin identity, not up to
multiplicity.

## Shielded outputs are encrypted PER RECIPIENT

This is the place where a wrong choice costs a recipient their coin without
anything erroring.

The pipeline is handed a RESOLVER, never a bare encryption key, and the type
says so rather than leaving it to a caller's discretion.
`zswapStateToSegmentedOffer` accepts either and coerces a bare key into the
constant resolver `() => key`. A constant resolver can never refuse, so it
answers with the CALLER'S OWN encryption key for every recipient. An output
paying a third party would then be committed to that party's coin public key
while its ciphertext was encrypted to the sender's, leaving a coin the recipient
owns and cannot discover. Such a transaction proves, balances and submits.
Nothing errors at any stage.

A bare key would also silence `createZswapOutput`'s refusal branch, which is the
only thing standing between an unresolvable recipient and a successfully
submitted mis-encryption. So the bare-key variant is not offered here at all.

Every caller hands a real resolver built by
`createEncryptionPublicKeyResolver` — the same era-independent helper the
current era's `unproven-call-tx.ts` resolves through. The wallet's own coin
public key maps to its encryption key, the well-known burn address maps to
`BURN_ENCRYPTION_PUBLIC_KEY`, and on a CALL the caller's
`additionalCoinEncPublicKeyMappings` from `Ledger8CallTxOptions` are passed to
the same resolver, exactly as the current era passes them. Anyone not in those
sources resolves to `undefined`.

The refusal is raised BEFORE the offer is built, as
`Ledger8CallUnsupportedError` with reason `'unmappable-recipient'`, naming the circuit and the recipient, and
telling the caller to add the recipient to
`additionalCoinEncPublicKeyMappings`. A refusal is the one answer that cannot
lose a recipient's coin.

The ledger 8 contract handle — from `deployContract` or `findDeployedContract`,
both built by `createLedger8CircuitCallTxInterface` — has no place to carry
mappings, so a circuit that pays a third party must be called through
`submitCallTx` or `submitCallTxAsync`.

A ledger 8 DEPLOY builds its resolver WITHOUT mappings:
`Ledger8DeployContractOptions` has no `additionalCoinEncPublicKeyMappings`
member, by decision. Ledger 8 deploys run only before the fork, so no contract
that must keep its state after the fork depends on them, and widening the
deploy options belongs with the first constructor that needs it. Until then a
constructor that pays a third party is refused with the same
`Ledger8CallUnsupportedError` (reason `'unmappable-recipient'`), with `circuitId` set to `'initialState'` and
a message that names the constructor and says the deploy takes no mappings.

## Reading the private state, and why an empty id is an error

`readLedger8PrivateState` distinguishes two cases, and only one of them is
`undefined`:

- **No id at all.** Not an error. A contract with no private state is the normal
  case for the ledger 8 fixtures, and an absent id is the caller saying the
  circuit reads none.
- **An id, with nothing stored under it.** An ERROR, and the same one the
  current era raises at `get-states.ts`, with a remediation appended. Naming an id is the caller saying there
  IS a private state to run against, so an empty provider means the state has not
  been written yet, or the id is a typo.

The second case is failed fast rather than passed through, because passing
`undefined` down is silent and expensive. The ledger 8 runtime's witnesses would
receive `currentPrivateState: undefined`, and a defensively written witness
(`state?.counter ?? 0n`) produces a perfectly valid proof against a DEFAULT state
instead of the caller's real one. `submitLedger8CallTx` then writes the result
back under that same id — storing a state derived from a phantom starting point,
or, on a typo, creating a state under an id nobody reads while the real one goes
untouched. Nothing errors at any stage.

## Passing the transaction to the providers

The era of a transaction handle names the ledger runtime that produced the
transaction — NOT the toolchain that produced the contract. A ledger 8
contract's call is composed against whichever era the network head is on, so the
two heads hand the providers genuinely different things:

| head | composed by | sealed as | provider answers checked with |
| ---- | ----------- | --------- | ----------------------------- |
| `v8` | ledger 8 | a `v8` `UnprovenTx` | `requireProviderResult(…, 'v8', …)` |
| `v9` | the current ledger | a `v9` `UnprovenTx` | `requireProviderResult(…, 'v9', …)` |

On a post-fork head the transaction is an ORDINARY current-era transaction that
happens to carry a ledger 8 call, so it is passed to the providers exactly as every
current-era transaction is — as a v9 handle. Sealing it as `'v8'` would say the
ledger 8 runtime produced it, which is false, and would send a current-era-only
provider looking for a runtime it does not need.

The composition returns bytes either way. `sealComposed` reads them back with
`deserializeTransactionAtStage(era, 'Unproven', txBytes)` from
`@midnightntwrk/midnight-js-protocol/transaction` and seals the result in that
same era. That is not a re-encode across eras: they are the composing era's OWN
bytes, produced moments earlier by the same runtime that reads them. The era
comes from the head the composition ran on, never from the bytes.

A provider that does not serve the v8 era refuses a v8 handle on the way IN, at
the first provider method, with `ProviderEraUnsupportedError` — before anything
is proven. The pipeline also checks the declarations with
`assertProvidersSupportEra` before it composes anything.

### Sanitizing a provider's own failure

`atProviderMethod` runs one provider method call and converts a rejection into
`ProviderFailedError` with the failure sanitized onto `cause`. It wraps every
provider call of every submit path in the package, not only this pipeline's.

This framework's OWN coded errors pass through UNCHANGED when they carry no
`cause`. They then hold no external payload, and a caller narrowing on
`ProviderEraUnsupportedError` — the refusal a current-era-only provider raises on
the way in — or on `EraInvariantViolationError` has to keep seeing them. A coded
error that carries a `cause` — `ProofServerError` wrapping a transport failure,
say — holds external material on that cause, so it is sanitized like any other
rejection. `hasErrorCode` is the registry-backed test, so a foreign coded error
(a Node `ECONNREFUSED`, say) is always treated as external and sanitized.

`sanitizeProviderCause` rebuilds an external failure as a plain `Error`. Exactly one
thing is DROPPED and the rest is kept REDACTED, and the split is deliberate.

Dropped: the provider's own ENUMERABLE PROPERTIES. That is where HTTP clients
keep the response body, and therefore the echoed request, and there is no
shape-independent way to redact an arbitrary object graph.

Kept, redacted: the class name, the message, the STACK, the `cause` CHAIN, and
an `AggregateError`'s members. Dropping these buys nothing the redaction does not
already buy, and each one is where a real diagnosis lives:

- The cause chain carries the reason. A bare `fetch` failure is
  `Error: fetch failed` with wrong-port, DNS, TLS or connection-refused one or
  two links down; truncating at depth one renders all of them identically.
- `AggregateError.errors` is where `fetch` reports the per-address failures, and
  it is an own property, so it travels with neither the message nor the chain.
- The stack is where a bug in the caller's OWN provider implementation is
  located. A fresh stack points at the sanitizer, which is the one place the
  answer certainly is not. Frames are paths and function names.

The class name falls back to the constructor name, because `name` reads
`'Error'` for any subclass that does not assign it — which third-party provider
errors routinely do not.

### What the redaction catches, and what it does not

Redaction matches by SHAPE, because the set of providers is open and there is no
format to enumerate. Three alternatives, each deliberately narrow:

| shape | floor | why the floor is there |
|---|---|---|
| hex | 24 chars (12 bytes) | A run of hex-alphabet letters can be an ordinary word — `decade`, `defaced`, `facade`. At 24 characters it cannot be. |
| base64 / base64url | 40 chars, and must mix lower case, upper case and a digit | The mixture is what separates an encoded payload from a URL PATH (no upper case) or a long CLASS NAME (no digit). Both are high-value diagnostics: without the mixture requirement the endpoint a misconfiguration names is exactly what disappears. |
| decimal byte list | 13 values | `JSON.stringify(new Uint8Array(...))` and Node's own inspection of a typed array. Commas break the other two alternatives, so without this a payload rendered as numbers passes through untouched. |

This is BEST EFFORT, not a guarantee, and `ProviderFailedError`'s own message
says so rather than promising more than it delivers. A secret shorter than 12
bytes is under the hex floor. A payload rendered in some shape none of the three
matches is not redacted. The message is also length-capped, so a provider that
renders a whole transaction in an unmatched shape cannot put all of it into
`error.stack` and from there into every log sink the caller has.

## Attaching to a deployed contract

`findLedger8Contract` is a READ path: no composition and no submission. It still
resolves the head era, still dates the fetched state's envelope against it, and
still byte-matches the local verifier key against the slot the chain holds —
exactly the checks that make a later call against this contract safe, done once
at attach time so a mis-dispatch is caught there instead of at the first call.

The deploy record is returned era-tagged rather than narrowed: a ledger 8
contract's deployment record belongs to whichever era was current when it was
deployed, and refusing the pre-fork variant here would refuse every contract this
pipeline exists to keep callable.

Every cheap refusal happens BEFORE the deploy record is watched for, because
`watchForDeployTxData` is an UNBOUNDED watch: a mis-dispatch checked after it would
not be reported until the record arrived, which for a wrong address may be never.
An empty circuit list is refused first of the cheap refusals; otherwise the key-check loop would
be a no-op and attach to any state without checking a single key.

### Every circuit is checked, and that has a cost

The entry points checked are EVERY circuit the artifact declares, not just one
the caller names. That matches the current era, whose `verifyContractState`
by default checks every provable circuit id the artifact exposes: attaching is the point at
which a wrong artifact should be caught, and a mismatch on any entry point means
this is not the artifact on chain.

The cost: a contract that had a verifier key REMOVED by a maintenance update can
no longer be attached to at all, because the removed slot now reads as
never-deployed. That is not a ledger 8 quirk — the current era refuses the
same contract for the same reason — so by default the two eras behave alike, which is what
makes it the right default here. On the current era, a caller that must attach
to such a contract passes `circuitIds` to `findDeployedContract`: only the named
circuits are checked, and a call to any other circuit is refused. This ledger 8
path has no such option and still checks every circuit.

The names come off the ARTIFACT rather than off the state, so a circuit the
caller can call but the chain never registered is reported as a blank slot
rather than silently skipped.

## The ledger 8 deploy

`deployContract`, called with a ledger 8 contract, composes, submits and waits, and hands back a
`Ledger8DeployedContract`. It is reachable only on a PRE-FORK head: ledger 8
has no post-fork deployment, so the era pairing table refuses a ledger 8
artifact against a post-fork head with `EraMismatchError` (reason `'ledger8-deploy-on-ledger9-network'`), raised before
the constructor runs.

### The maintenance authority

Left alone, a ledger 8 deployment carries whatever authority the ledger 8
constructor left behind, and what it leaves behind is an EMPTY committee with a
threshold of ONE (`committee: []`, `threshold: 1`, `counter: 0n`). A rule change
on such a contract needs one signature from a set of zero keys, which nothing can
ever satisfy: no verifier key could be inserted, removed or replaced on it, and
the authority itself could never be updated either, because updating it is a rule
change.

So `executeConstructor`, in `packages/protocol` — which is where the ledger 8
runtime is reachable from, and so where this belongs if `packages/contracts` is
to keep taking no ledger 8 runtime dependency — writes a one-key committee onto
the constructor's own state before anything serializes it. The ledger 8 runtime
exposes everything needed: `sampleSigningKey()`, `signatureVerifyingKey(sk)`, a
public `ContractMaintenanceAuthority(committee, threshold, counter?)` whose own
documentation states that `counter` must be `0n` at deployment, and a MUTABLE
`ContractState.maintenanceAuthority`. An authority written there survives
serialization, the bridge into ledger 8's `ContractState`, and
`ContractDeploy` — it is readable off the composed `initialContractStateBytes` afterwards,
which `packages/protocol/src/test/v8-deploy.test.ts` measures at both ends. The
era boundary needed no new field: `ComposeDeployOptions` already carries the
serialized `contractStateBytes`, which is where the authority lives.

The key is the caller's own when one is supplied, and a freshly sampled one
otherwise. Either way it is reported at `deployTxData.private.signingKey` and
stored against the minted address through `privateStateProvider.setSigningKey`,
which is where the current era's deploy writes its own key too.

One store holds both eras' keys, and its key type is the current era's
`{ tag, value }` where ledger 8's is a bare hex string. They are the same
thing: both runtimes sample a 32-byte Schnorr key written as 64 hex characters,
and `{ tag: 'schnorr', value: <ledger 8 key> }` satisfies `isValidSigningKey`.
The ledger 8 runtime's `signatureVerifyingKey` also accepts a current-era key's
`value` verbatim, and the ledger 8 path DEPENDS on it: a caller's
`{ tag: 'schnorr', value }` key on a deploy or an authority replacement is handed
to the ledger 8 runtime whichever runtime sampled it. That is asserted end to end:
`governance.v8era.it.test.ts` in testkit-js-e2e and the Hard fork lane sign on the
ledger 8 path with a key the current runtime sampled. The ledger 8 runtime's own
typings describe a `SigningKey` as hex "with a 3-byte version prefix"; the
sampled key carries no such prefix, so the measurement, not that sentence, is
what the wrapper is built on. So
`internal/ledger8-signing-key.ts` adds the wrapper on the way in and strips it on
the way out, and nothing in `packages/types`, in the provider interface, or in
the export/import format changes. That last agreement is the one a future change
is most likely to break without noticing, so
`src/test/ledger8-signing-key.test.ts` samples a key from a ledger 8 runtime,
wraps it and puts it through `isValidSigningKey` on every run: a rule that
tightened would fail there rather than losing keys on a restore.

The wrapper cannot say WHICH era wrote an entry. Both eras sample `schnorr`, and
both paths write one address-keyed slot, so a current-era attach that sampled a
fresh key into an empty slot would leave the ledger 8 path reporting that key as
the chain's authority. This is REACHABLE: recompiled current-era artifacts pass
`verifyContractState` against a contract deployed before the fork (#1416), so a
current-era find on a store that holds no key for that address samples one and
stores it. The ledger 8 path then reports that key as `signingKey`, and it is not
the contract's authority. A maintenance update through the ledger 8 handle signs
nothing with it: the engine finds the key outside the committee and refuses with
`MaintenanceAuthorityMismatchError` before anything is signed or proven. A key the
pre-fork deploy stored is never replaced, because the current era samples only
into an empty slot. Changing the stored record's shape to separate the eras would
change what `exportSigningKeys`/`importSigningKeys` round-trip, so it is recorded
here rather than fixed alongside the persistence change.

On the way OUT, an entry is used only if it is one this framework could have
written: `'schnorr'`, and a value `isValidSigningKey` admits. A current-era
entry at the same address may legitimately be `ecdsa`, and unwrapped blindly
that value would build an authority whose verifying key nobody holds. Anything
else reads as ABSENT rather than failing the read — nothing on the ledger 8 path
consumes the key, so a circuit call must not stop working over a value it never
looks at — and each such case leaves a `ledger8-signing-key-entry` breadcrumb,
which is what keeps absent from meaning silent.

The write happens only after the chain has recorded the deployment, alongside the
private state and in the order below. Before that point the refusals carry the
key themselves, and in the sampled case they hold its ONLY copy — which is why
they say so.

### The verifier keys

A ledger 8 constructor builds every entry-point slot BLANK, and the ledger 8
deploy registers no keys of its own, so the key map is not optional on this path:
a deploy composed without it puts a contract on chain that nothing can ever call.
The map is built from every entry point the ARTIFACT declares —
`Object.keys(compiledContract.impureCircuits)`, the same source the attach path
reads — and must name exactly what the constructed state declares, or the era
refuses the compose with `option: 'verifierKeys'`.

### The order after submission

The finalizing step mirrors the call path's exactly: watch
`watchForDeployTxData(contractAddress)` — the ADDRESS, because a deployment is
recorded against the contract it created — attribute the record against the head
this deploy composed on, refuse a non-success status, and only then store the
private state. That order is load-bearing. A deploy the chain refused must leave
no local private state ahead of it. `TxFailedError` with `operation` `'deploy'`
says the contract was not deployed when the deploy is the only fallible segment in
the record, and that it may have landed otherwise, which differs from the message
for a failed call. It carries the constructor's private state on `privateState`,
unstored.

The private state is written through `privateStateProvider.forContract(contractAddress)`,
so it lands under the deployed contract whatever other flows run at the same time.

The SIGNING KEY is written FIRST, before the private state. It is the only backing
of a one-key authority at threshold 1, so a sampled key that reached only the
returned handle would leave an address nobody can maintain; going second opens a
window in which the private-state write rejects and the only copy of the key dies
with the call. Both writes are wrapped (`Ledger8NotStoredError`), so past the
confirmation every refusal carries the key: a raw store rejection reads as "the
deploy failed, retry", and a retry mints a second contract at a new address.

The constructor's own Zswap local state travels with the deploy. The retired
`executeConstructor` read two of the three members the artifact returns and
dropped `currentZswapLocalState`, so a constructor that minted a coin composed a
deploy carrying an output nothing funded — a transaction the ledger cannot
balance. `ConstructorResultPojo` now reports it decoded, and
`runLedger8DeployPipeline` routes it into the deploy's guaranteed offer.

A deploy also refuses an incomplete verifier-key map BEFORE it runs the
constructor, as `ComposeFailedError` at stage `'deploy-verifier-key'`. The
engine's own `initialize` would refuse it too — it registers a key against every
declared entry point — but its refusal arrives untyped, and this path's
documented contract is a coded error a consumer can switch on.

## Seeding a ledger 8 private state

Two of the three ledger 8 entry points can CREATE a private state. The third still
only reads one, and that asymmetry is the whole of what a caller has to know.

A DEPLOY seeds through `Ledger8DeployContractOptionsWithPrivateState`, which
carries `privateStateId` and `initialPrivateState` together or neither — the
same pairing the current era's `DeployContractOptionsWithPrivateState` makes,
and an unpaired one is `IncompleteDeployContractPrivateStateConfig`, raised
before any provider is touched. What is STORED is not what was supplied:
`initialPrivateState` is the state the CONSTRUCTOR RUNS AGAINST, and what lands
under the id is the state the constructor produced. The write happens only after
the chain has recorded the deployment, in the order above.

An ATTACH seeds through `Ledger8FindDeployedContractOptions.initialPrivateState`,
by the CURRENT era's own rule rather than a second copy of it: both eras reach
`setOrGetInitialPrivateState` in `find-deployed-contract.ts`, because
client-side storage is era-independent and there is nothing about ledger 8
for the rule to differ on. The seeding is deliberately kept out of
`findLedger8Contract`: that function takes a three-member `Pick` of the providers
and is a pure read path, and widening it to write would hide the one storage
decision behind the era-specific chain reads. It runs AFTER the attach has checked every
declared circuit's key, so a state seeded for a contract whose keys turn out not
to match does not outlive the find that failed.

A CALL only reads. `Ledger8CallTxOptions` carries a `privateStateId` and no
`initialPrivateState`, so `readLedger8PrivateState` either finds a state under
the named id or refuses — it has nothing to create one from, and the failure
mode recorded above is why passing `undefined` down instead is not an option.

## The signing key on the attach path

`Ledger8FindDeployedContractOptions.signingKey` is honoured: a key supplied there
is stored against the contract address, and `deployTxData.private.signingKey`
on the found handle reports whatever is then held — the key a deploy on this machine persisted, when
the caller supplies none. `undefined` there means either nothing stored or an
entry this framework did not write; the breadcrumb above is what separates the
two.

It diverges from the current era in THREE cases, each deliberate.

**1. Nothing is sampled.** Where `setOrGetInitialSigningKey` samples a fresh key
when the store holds none, the ledger 8 path reports `undefined`. A key sampled at
attach time bears no relation to the authority the chain already holds for a
contract this caller did not deploy, so a maintenance update signed with it is
refused (`MaintenanceAuthorityMismatchError`). Storing one would put a key on
record that can maintain nothing and report it as though it could.

**2. An unusable or unreadable entry reads as absent**, and the attach still
succeeds — where the current era reports whatever the store answered, unchecked.
An entry is unusable when it names the other signature kind (the current era may
legitimately store `ecdsa` at the same address) or when its value fails the
import rule or ledger 8's own length rule. ABSENT rather than a throw is a choice
about blast radius: this read sits on `findDeployedContract`, whose result is used
to call circuits, and a circuit call never reads the key, so a throw would fail
every attach to the address over a value none of them reads. The maintenance
interfaces on the same handle DO read it, and there the same entry is refused
(`Ledger8SigningKeyError` with reason `'unavailable'`). The remedy is to supply
the ledger 8 key on the attach options with `replaceStoredSigningKey: true`, or
to remove the entry with `privateStateProvider.removeSigningKey(address)`. Absent is never silent: each case
emits a breadcrumb that names the address and never the stored value. The read half
is the catch around the lookup.

**3. A supplied key is REFUSED rather than reported back.** A supplied key is
validated through the read's own rule before it is stored, where the current era
stores whatever it was handed. The option is the current era's `SigningKey`, so
`{ tag: 'ecdsa', value }` and `{ tag: 'schnorr', value: '' }` type-check; stored unchecked it would be reported on THIS
attach and read as absent on the NEXT one, out of the same store, with nothing
erroring either time — and the entry it replaced would already be gone. The
caller passed this value in this call, so a refusal is cheap here in a way it is
not in case 2. The refusal is `Ledger8SigningKeyError` with reason `'unusable'`, raised BEFORE the
write, so a refused key replaces nothing.

The supplied-key guard is `!== undefined`, where the current era's rule uses
truthiness. That difference is load-bearing: a falsy supplied key must reach the
refusal in case 3, not fall through to the read as though nothing had been
supplied.

A supplied key is stored when nothing is held for that address or the same key
is. A different entry, usable or not, is kept and the attach is refused with
`StoredSigningKeyConflictError`, unless `replaceStoredSigningKey` is `true`:
the slot is shared with the current era, so an entry this path cannot use may be
a current-era key. This is the current era's rule, not a second copy of it
(see {@link PrivateStatePairing} "The signing key on find"). With a supplied key
and without the option, an unreadable store rejects the attach instead of
reading as absent, because the attach is about to write to it.

### One key shape on the public surface

A ledger 8 key is published as the current era's `SigningKey`,
`{ tag: 'schnorr', value }`, on every member a caller reads or writes: the
deploy and find options, `deployTxData.private.signingKey`, and the deploy
errors that carry the key. That is the shape the store already holds it in, so
a key read off a handle can be written back, exported or passed to the other
era unchanged. The bare hex string the ledger 8 runtime signs with stays
inside: `requireLedger8SigningKey` unwraps a supplied key at the entry, and
refuses one that is not `schnorr` or not 64 hex characters, before anything is
composed or stored.

The 64-character rule is ledger 8's own (`LEDGER8_SIGNING_KEY_HEX_LENGTH`), kept
apart from `isValidSigningKey`, which is the import-format rule shared with the
current era. Both answer 64 today, but a change to the shared rule must not widen
what the ledger 8 read admits: a truncated 62-character entry would make
`signatureVerifyingKey()` answer an authority nobody holds, with nothing erroring.
The number is measured, not declared: `src/test/ledger8-signing-key.test.ts`
samples a key from a ledger 8 runtime and asserts its length.

### Why the reported key is always present and possibly `undefined`

`deployTxData.private.signingKey` on `Ledger8FoundContract` is declared as
`SigningKey | undefined` rather than as an optional member. It is written on every attach,
`exactOptionalPropertyTypes` is off in this package, and an optional member
invites `found.deployTxData.private.signingKey!` at a call site where the absent case is the ordinary
one.

It is REQUIRED on `Ledger8DeployedContract`, and that is the whole difference
between the two handles: a deploy always has a key, because it built the
authority; an attach has one only if a deploy on this machine stored it, or the
caller supplied one.

`undefined` collapses three cases — nothing stored; something stored this
framework did not write; the entry could not be read at all. Neither of the last
two fails the attach, because a circuit call never CONSUMES the key, and would
otherwise stop working over a value it never reads. On the attach, both are
reported to the logger provider as a DEBUG-level dispatch breadcrumb, which is
the only place the three are distinguishable.

The maintenance interfaces on the same handle do consume the key, and for them
the same three cases are a refusal, `Ledger8SigningKeyError` with reason `'unavailable'`, raised
before anything is composed: a maintenance update cannot proceed without the key.
An unreadable store is carried on that error's `cause`.

## The asynchronous call stores nothing

`submitLedger8CallTxAsync` returns right after submission and stores no private
state. Without finalization there is no evidence the chain accepted the call, and
writing the next private state on the strength of a submission alone leaves the
local state ahead of the chain. The next private state is handed back so the
caller can store it once it has watched the transaction, as the current era's
asynchronous submit does.

## Inputs from a pre-fork execution

A keep-state call executes on ledger 8 and composes against whichever head the chain is on. Once
that head is ledger 10, the shielded-offer builder it reaches is `zswap10-utils.ts`, and the two
eras disagree about what an input is.

A ledger 8 or ledger 9 execution records a tree position on every input — an `mt_index`, making it
a `QualifiedShieldedCoinInfo`. A ledger 10 execution records none: its `ZswapLocalState` has no
`currentIndex` and its inputs are plain `ShieldedCoinInfo`. The v10 builder keys every input through
`serializeCoinInfo`, whose `checkKeys` refuses any key but `value`, `type` and `nonce` — so an
unstripped `mt_index` makes the call impossible to compose at all, with
`Key 'mt_index' should not be present in output data`.

`asLedger10Input` drops the position where inputs enter the builder, once, rather than at each
serialization site: the stored input reaches the dedup key, the transient pairing in
`soleCommitmentFor` and `ZswapInput.newContractOwned` alike, and every one of them wants the coin as
ledger 10 states it.

### Why dropping it is sound rather than lossy

Two facts have to hold together, and both do:

- **Every input reaching this builder is a transient**, created and spent inside the same call.
  `spendsHeldCoin` refuses a keep-state call that spends a coin already settled on chain, which is
  the only kind with a meaningful position on the tree.
- **So collapsing two inputs that differ only by `mt_index` cannot merge two distinct spends.** A
  transient has no position yet, and its `nonce` exists precisely to stop the coin colliding with
  another.

Ledger 10 resolves the position it needs from the rehashed chain state instead, which is why
`ZswapInput.newContractOwned` omits the trailing `mtIndex` argument ledger 10 added.

`tsc` cannot see any of this: `SegmentedOfferBuilder` in `ledger8-pipeline.ts` types the local state
as ledger 9's, so both builders accept it. `test/utils/zswap10-utils.test.ts` is what holds it.

## Contract maintenance on ledger 8

`submitInsertVerifierKeyTx`, `submitRemoveVerifierKeyTx` and
`submitReplaceAuthorityTx`, and the interfaces built on them, take a ledger 8
artifact through the same overloads the current era's artifact takes, and dispatch on
the artifact's era like `deployContract` and `submitCallTx`. The ledger 8 path is
`submitLedger8MaintenanceTx`, in this order:

1. Refuse a circuit the artifact does not declare, and a replacement key
   ledger 8 cannot sign with (`Ledger8SigningKeyError`, reason `'unusable'`). No head, state
   or key is read yet.
2. Acquire the era. A post-fork head is refused with
   `EraMismatchError` (reason `'ledger8-maintenance-on-ledger9-network'`) before the signing key is read.
3. Read the signing key. Missing, unusable or unreadable is
   `Ledger8SigningKeyError` with reason `'unavailable'`.
4. Read ONE snapshot, check the slot the update targets (an insert needs it empty, a
   remove needs a key in it), and hand the snapshot's own bytes to the engine.
5. The engine builds and signs the update through compact-js, after checking the
   authority can be signed for the way compact-js signs: one signature, by its first
   committee member (`MaintenanceAuthorityMismatchError` otherwise). See
   `packages/protocol/docs/ledger8-execution.md`.
6. Prove, balance and submit as a v8 `UnprovenTx` handle, with
   `kind: 'maintenance'` for the fork-crossing diagnosis.
7. Refuse a record from any era but ledger 8, then a non-success status with
   `TxFailedError` (`operation` `'insert-verifier-key'`, `'remove-verifier-key'`
   or `'replace-authority'`). A maintenance update runs in the fallible phase, so
   on either status it was not applied, unless another fallible segment is in the
   record; then the message says it may have landed. A replacement's error carries
   the new key on `signingKey`; when the update was not applied it authorizes
   nothing, and the old key still does.
   For a REPLACEMENT, every failure after the transaction may have landed — a
   submission rejected while the head moved (`ForkCrossedDuringOperationError`,
   `SubmitRejectionUndiagnosedError`), a record that cannot be read back, carries
   no era tag, or comes from another era — is raised as
   `Ledger8UnconfirmedError` (`operation` `'replace-authority'`) with that failure on `cause`. It
   carries the new key, which is not stored, because the replacement may have
   landed and the old key would then authorize nothing.
8. After a confirmed replacement, store the new key. A store that refuses it raises
   `Ledger8NotStoredError` (`operation` `'replace-authority'`, `stage` `'signing-key'`), which carries the key: the old one no longer
   authorizes anything.

The result is `{ era: 'v8', public: Ledger8FinalizedTxData }`. The record is always
the ledger 8 one, because step 2 refuses every other head.

The engine is handed the chain's serialized state rather than the decoded
`ContractStatePojo`: the decoded form carries no maintenance authority, and the
update is signed against that authority's counter and committee.

