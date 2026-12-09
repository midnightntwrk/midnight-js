[**Midnight.js API Reference v6.0.0**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js](../README.md) / BarrelPublishedSurface

# What the barrel publishes, and what importing it costs

`@midnightntwrk/midnight-js` is the front door: the package a dApp developer
installs first and imports without thinking about layering. Two decisions
follow from that and are recorded here rather than in the source, because both
are arguments rather than instructions — which names qualify for the top level,
and which protocol entry points the barrel is allowed to reach for.

## The namespaces, plus a named vocabulary

The bulk of the surface is three namespaces — `contracts`, `types`, `utils` —
each a whole package, and `ledger9Protocol`, which holds the ledger 9
`CompiledContract`, `ContractExecutable` and `Contract` (also published as the
`/protocol/v9` subpath). Alongside them sits one group of *named* exports: the
ledger era vocabulary.

The reason it is named rather than namespaced is not import cost. Measured on
the checkout that introduced it, the barrel took ~148.0 ms to import before the
change, ~147.1 ms after it, and ~148.0 ms with a wholesale
`export * as protocol` instead. Those numbers are indistinguishable, and they
are indistinguishable for a reason worth writing down: protocol's root barrel
is *already* on every barrel consumer's eager path, because
`packages/contracts/src/internal/ledger8-entry.ts` statically imports
`loadLedger8Engine` from it. Importing protocol's root after the barrel costs
~0.11 ms — it is already fully loaded.

So the shape was decided on two other grounds:

- The cost equality is an accident of `contracts` reaching for the root.
  `export * as protocol` would convert that accident into a load-bearing
  constraint, blocking the very optimisation someone will eventually want.
- A wholesale namespace would publish `loadLedger8Protocol` and
  `loadLedger8Engine` from the barrel — the opposite of keeping the ledger 8
  runtime off the eager path.

## Which names qualify

A value is published here when a consumer needs it to say which era produced a
payload or a record, or to handle the failure when that resolution has no
answer.

The error base qualifies on a wider ground: a consumer must be able to handle
every midnight-js error from the barrel, whichever package raised it. See
[The error base and the general errors](#the-error-base-and-the-general-errors).

A **type** is published when it is named in the public shape of a value
published here — a parameter of an exported function, its return type, or a
public field of an exported error class. A **constant** a published field is
compared against qualifies on the same grounds, which is why `NO_CIRCUIT`
travels with `ComposeFailedError`: it is the value that error's `circuitId`
carries when the refusal names no circuit. That rule is why
`VersionResolutionPath` is present (the error's `path`) and why
`Ledger8Subpath`, `ComposeStage` and `ComposeOption` came in with the
classes whose payloads name them. `CURRENT_LEDGER_ERA` and
`CurrentLedgerEra` qualify the same way: a current-era result's `era` (on
the `contracts` results) is compared against them, and without them a barrel
consumer would have to write `'v9'` by hand and update it at the next fork.

Two deliberate exclusions:

- **`protocolVersionToLedger`.** Its own documentation says most call sites
  should not call it directly, and its `path` parameter defaults to
  `'construct'`. A consumer holding a record's `protocolVersion` naturally
  writes `protocolVersionToLedger(record.protocolVersion)`, gets an error
  tagged `construct`, and a handler written for the `read` code silently does
  not fire. `versionOfRecord` and `latestNetworkLedgerVersion` cover both paths and tag
  each one automatically, so the raw resolver adds a footgun and no capability.
- **`ProtocolErrorCode`.** Nothing on this surface names it. EVERY published
  class declares `code` as its own literal, so a `switch` over
  `PROTOCOL_ERROR_CODES` members narrows without the alias. `ComposeFailedError`,
  `ComposeOptionError` and `StateDecodeFailedError` are called out only because
  they were declared as the wide alias until they were narrowed to make this
  paragraph true — they are examples, not the whole set, which also includes
  `UnknownProtocolVersionError` (a two-member union), `Ledger8RuntimeMissingError`,
  `UnknownLedgerEraError` and `PayloadNotATransactionError`. Declaring `code`
  as the alias on any class published here breaks the rule again. A consumer who wants the union as a *declaration* can reach
  `utils.MidnightJsErrorCode`, which is already published and is a strict
  superset.

## Error codes travel with their classes

`PROTOCOL_ERROR_CODES` is published whole. That adds no information a consumer
did not already have — `utils.MIDNIGHT_JS_ERROR_CODES` already aggregates every
protocol code, and `utils` is one of the namespaces — but it gives named
members to discriminate on instead of hand-written strings.

Publishing codes alone was not enough. `contracts` calls into the ledger 8
pipeline from public entry points without wrapping what it throws, so these
protocol errors reach a barrel consumer directly:

| Class | Raised from | Payload the consumer needs |
|---|---|---|
| `Ledger8RuntimeMissingError` | `lib/v8/load.ts`, `lib/v8/load-engine.ts`, via `contracts/src/internal/ledger8-entry.ts` | `subpath` — which chunk failed |
| `ComposeFailedError` | `lib/shared/assemble-call.ts` and the era compose legs | `version`, `stage`, `circuitId` |
| `ComposeOptionError` | `lib/shared/compose-options.ts` and the era adapt legs | `version`, `option` |
| `StateDecodeFailedError` | `lib/shared/contract-state.ts` | `version` |
| `StateInconsistentError` | `lib/shared/contract-state.ts` | `version` |
| `UnknownLedgerEraError` | `contracts/src/internal/era.ts`, `lib/era/load-era.ts` | `requestedVersion` |
| `PayloadNotATransactionError` | `deserializeTransactionAtStage` (`./transaction`) | none; caught, not constructed |
| `ContractExecutionError` | `lib/v8/executable.ts`; `contracts` call and deploy builders on a Compact error; `types` `exitResultOrError` when several failures arrive together | `cause` — the underlying failure; `errors` — every failure when several arrived together |

`hasErrorCode` narrows only to `Error & { code }`, so without the class a
consumer could detect one of these and then not read the field that decides the
remediation — `Ledger8RuntimeMissingError` names the failed chunk only on
`subpath`. Reading it would have required a cast,
which this repo does not accept. Publishing each class next to its code is what
closes that.

`PayloadNotATransactionError` is the one that does not come from the era
pipeline: `deserializeTransactionAtStage` raises it when bytes are not a
transaction of the requested era and stage. Its constructor is private and its
public members are `code` and `category`, which `hasErrorCode` and
`errorCategory` already read, so the class adds no field a consumer would
otherwise miss. It is published with the other classes above.

The barrel's class set does not match its code set. Three codes in
`PROTOCOL_ERROR_CODES` have a class the barrel does not publish:
`STATE_CONVERSION_FAILED` (`StateConversionFailedError`),
`LEDGER8_RUNTIME_INVALID` (`Ledger8RuntimeInvalidError`) and
`MAINTENANCE_AUTHORITY_MISMATCH` (`MaintenanceAuthorityMismatchError`). Each has
a live thrower in protocol — `StateConversionFailedError` comes from
`decodeExecutableStateValue` in `lib/v8/executable.ts`, which refuses a state
that does not decode or does not re-encode to its source. Recognise them by code
with `utils.hasErrorCode`, or import the class from
`@midnightntwrk/midnight-js-protocol/errors`.
`LEDGER8_INSTANCE_MISMATCH` and its class were removed: nothing raised them.
A transaction handle holds bytes, not a ledger object, so it cannot carry an
object of another WASM instance; `proveLedger8Transaction` refuses such an
object with `InvalidArgumentError`.

## The error base and the general errors

`MidnightJsError`, `MIDNIGHT_JS_ERROR_CATEGORIES` and the type
`MidnightJsErrorCategory` are published so a consumer can handle every
midnight-js error from the barrel without importing a leaf package.
`COMMON_ERROR_CODES` and the four general errors travel with them:

| Class | Raised when |
|---|---|
| `InvalidArgumentError` | a caller passes a value the API refuses |
| `ConfigurationError` | required setup is missing or was done in the wrong order |
| `EnvironmentUnsupportedError` | the runtime cannot do what the call needs |
| `InvariantViolationError` | the framework reaches a state it should not |

These four can reach a consumer from any package, so they are published next to
the base rather than with one era's errors.

Recognise an error by its code, not by `instanceof`: two copies of a package
make `instanceof` fail silently. `utils.hasErrorCode`, `utils.isMidnightJsError`
and `utils.errorCategory` are already on the barrel under `utils`, which is why
they are not re-exported by name. See
[ADR 0017](../../../_media/0017-error-codes-are-the-contract.md).

## Which protocol entry points the barrel may reach for

The vocabulary comes off the `protocol/version` and `protocol/errors` leaf
subpaths. `version` reaches exactly `errors` and the `ledger-version`
declaration the two share, and neither pulls anything further at runtime.
Protocol's root barrel by contrast eagerly pulls the v9 ledger,
onchain-runtime, compact-js, compact-runtime and platform bindings.

Stated plainly, because the distinction is easy to lose: **importing the barrel
is not cheap today.** It loads on the order of a hundred modules and
instantiates the v9 ledger and onchain-runtime WASM artifacts, because
`contracts` pulls protocol's root. What the leaf subpaths buy is that the
*barrel itself* does not add a second, direct pin of that cost — so shaking it
out later stays possible instead of becoming a breaking change.

The pre-fork ledger 8 runtime is a different matter, and the promise there
is absolute: it is absent from the barrel's static closure entirely, reached
only through the loaders that dynamically import it. There is no `protocol/v8`
re-export in any form. The mechanism is decided in
`docs/adr/0004-lazy-v8-era-access-via-protocol-subpath.md`; this document does
not restate it.

Both halves are held by `src/test/dist-laziness.test.ts`, which walks the built
static closure. Without it, repointing the re-exports at protocol's root would
look identical in review, typecheck clean, and leave every other test green.
