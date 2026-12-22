[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-types](../README.md) / ProviderEraDeclarations

# What a provider says it serves, and what happens when it is wrong

Three provider methods carry a transaction: `proveTx`, `balanceTx`, `submitTx`, in
that order. The provider behind each declares a `supportedEras` set. This document records why the
declaration is read up front, why it is not trusted, and which error refuses an
era a provider does not serve.

The transactions these methods carry are handles, described in
[VersionTaggedPayloads](VersionTaggedPayloads.md). The multi-era construction
is `docs/adr/0014-build-provider-seams-from-per-era-handlers.md`, with the handle from
`docs/adr/0024-hold-transactions-as-bytes-decoded-by-the-callers-ledger.md`.

## The pre-flight check is about WHERE it runs

`assertProvidersSupportEra` refuses an operation whose era is not served by all three
providers, before the operation does any work.

The point is the placement, not the test. Proving is the expensive step and it is
the FIRST of the three. A wallet that cannot balance a ledger 8 transaction
otherwise costs a full proving cycle before anything notices. Read up front, the
same gap costs one comparison.

It is generic in the era, so a further ledger era needs no change there.

The framework's entry points (`submitCallTx`, `deployContract` and the others) run
this check. A flow that calls the three methods by hand does not: with a v8 handle,
a proof provider that serves v8 (such as `httpClientProofProvider`) and a wallet
built with `createLedger9WalletProvider`, the transaction proves and is then refused
at `balanceTx` with `ProviderEraUnsupportedError`, after a full proving cycle. Build
the wallet and midnight providers with `createWalletProviderFromHandlers` and
`createMidnightProviderFromHandlers`, each with a `v8` handler.

## The declaration is a claim, and nothing verifies it

The pre-flight check does not make the providers safe by itself, and is not meant to.
`supportedEras` is what an implementation SAYS about itself.

So a provider built by a `…FromHandlers` factory checks again when a handle
arrives: a handle of an era it has no handler for is refused with
`ProviderEraUnsupportedError` before any work. That check is what actually
holds. A provider that implements the interface directly has no such check built
in. If it calls `handle.deserialize({ v9: Transaction })` on a handle of an era
it does not serve, it is refused with a different error,
`TransactionDecoderMissingError` (`MIDNIGHT_JS_PR_TRANSACTION_DECODER_MISSING`);
otherwise it refuses with its own code, or not at all.

## One error, raised in two places

`ProviderEraUnsupportedError` (`MIDNIGHT_JS_PR_PROVIDER_ERA_UNSUPPORTED`) is
raised:

- by `assertProvidersSupportEra`, from the declarations alone, before an
  operation starts;
- by a provider built from handlers, when a handle arrives in an era it has no
  handler for. This can happen after proving, at `balanceTx` or `submitTx`, when
  a declaration was wrong.

Both have the same remedy: wire a provider that serves the era. The message names
the method that refused. For `proveTx` it says the refusal came before any proof
was requested; for `balanceTx` and `submitTx` it says only that the method did no
work, because a proof may already have been paid for.

The READ side has its own refusal, `DecoderEraUnsupportedError`
(`MIDNIGHT_JS_PR_DECODER_ERA_UNSUPPORTED`). It means "this record cannot be
decoded", and its remedy is different: upgrade, or check the indexer. Keeping the
two codes apart lets `hasErrorCode` tell a wiring mistake from a decode failure.

## An unusable handler is refused before the provider exists

The factories check each handler when the provider is built. A handler that is
neither a function nor `undefined` — or, for
`createProofProviderFromProvingProviders`, an entry that is not an object with
callable `check` and `prove` — is refused with `UnusableEraEntryError`. An
object with no key for a ledger era, or with no era served at all, is refused
with `InvalidArgumentError`. This checks shape only: `supportedEras` never names
an era with no handler, but a well-formed handler paired with the wrong era
still passes
(see
[Why an in-process prover needs one proving provider per era](#why-an-in-process-prover-needs-one-proving-provider-per-era)).

## Which providers refuse the v8 era, and why

A refusal of the v8 era does not mean "the framework cannot do this yet". It
means the specific implementation of that provider does not serve v8. Two quite
different cases produce it:

**Permanently, from the lifting adapters.** `createLedger9ProofProvider`,
`createLedger9WalletProvider` and `createLedger9MidnightProvider` each lift a v9-ONLY
implementation into the provider interface. Refusing v8 is the adapter
accurately reporting what it wraps, not a gap to be filled. To serve both eras,
use the `…FromHandlers` factories, or implement the interface directly. For the
proof provider there is a shorter route for the common case:
`createProofProviderFromProvingProviders` takes one `ProvingProvider` per era
and derives the handlers and the declaration from them. The section below says
when you want it.

**Contingently, from a concrete provider.** `httpClientProofProvider` and
`dappConnectorProofProvider` both DO serve v8. Each decodes the handle with the
framework's ledger copy and proves it in this process —
`proveLedger8Transaction(…)` for v8, `.prove(…)` for v9 — and only circuit
preimages cross the wire to the proof server or the wallet.
Serializing the transaction and decoding the answer is what
`dappConnectorWalletProviders` and the testkit wallet do, because they hand the
whole transaction to a wallet with its own ledger copy. Other implementations
that have not been widened still refuse v8.

## Why an in-process prover needs one proving provider per era

A server-backed proving client — the proof server, the DApp Connector — can
serve both eras from one `ProvingProvider`. It frames each request with the
ledger version that produced the transaction, and resolves key material per
request, so the era is a property of the call rather than of the client.

An in-process prover works the other way round. It frames nothing: it drives a
zkir runtime over bytes and never reads a ledger version. What it proves for is
fixed when it is built, by the key material it was given.

From `@midnightntwrk/wallet-sdk-prover-client` 2.0.0-rc.0 that key material is
per era — `makeV8KeyMaterialProvider` and `makeV9KeyMaterialProvider`, where
earlier versions had one line accepted by both. The eras' circuits were
generated as separate generations, and a node rejects a proof made with the
other era's, so one prover instance cannot serve both. The refusal lands at
`submitTx`, after the proving has been paid for.

`createProofProviderFromProvingProviders` is where each prover is paired with the era it
serves. It does not verify the pairing, and cannot:

- the v9 `ProvingProvider` shape is a structural superset of the v8 one, so
  registering the wrong one type-checks;
- one prover's `asProvingProvider()` and `asV8ProvingProvider()` return
  behaviourally identical objects — the era lives in the prover's key material,
  not in the object handed over — so no runtime check can tell them apart
  either.

What the factory gives is one place where the pairing is written down, instead
of every consumer assembling the handlers by hand.

## Why the lifting adapters exist at all

They exist to keep the handle out of implementation code, and the reason is a
compiler diagnostic.

`balanceTx` returns a `FinalizedTx` handle, so an implementation still resolving
a bare `FinalizedTransaction` no longer satisfies `WalletProvider`. TypeScript
reports the PARAMETER mismatch first, so the error is about the ledger methods
the handle does not have — rather than the missing `seal`, which is the actual
problem. An implementer meeting that error has no path from it to the fix.

Going through `createLedger9WalletProvider` or `createLedger9MidnightProvider` means the error
never arises: both adapters hand your function the v9 handle, and the wallet
adapter seals its answer (an object of any ledger copy, or bytes) on the way out.
