[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../README.md) / PrivateStatePairing

# Pairing a private state with its id

Three entry points take a private state id and an initial private state:
`deployContract` (and `submitDeployTx`), `findDeployedContract`, and the call
entry points through `privateStateId`. Each one refuses a half-given pair on
the client. The refusals do not all run at the same point:

- **Deploy** refuses before any provider is touched, in both eras.
- **Find** refuses after the attach: after the chain reads (deploy record,
  contract state, verifier keys) and after the signing key may already have
  been stored. The ledger 8 find refuses after `findLedger8Contract`.
- **Call** refuses after the ZK config provider is asked for the artifact's
  era, and before anything is built, in both eras.

## Presence, not value

For deploy, find and call, "given" means the property is PRESENT
on the options object, not that its value is defined. The two are handled
differently on purpose:

- `initialPrivateState: undefined` means "store `undefined`". A contract that
  declares no private state stores exactly that, so `undefined` is a real
  private state.
- `privateStateId: undefined` (or `null`) is refused with
  `InvalidArgumentError`. A caller who wrote `privateStateId: cfg.someId` with
  an undefined `someId` believes they named an id. Reading that as "no id" would
  run against no state at all, so the configuration is refused instead. For
  deploy and find this check runs ahead of the pairing refusal; on a call it
  runs after `IncompleteCallTxPrivateStateConfig`.

## The rule per entry point

**Deploy.** Both or neither. A state with no id has nowhere to go, and an id
with no state would store `undefined` under a name a later call reads back.
A half-given pair raises `IncompleteDeployContractPrivateStateConfig`; its
message names the missing half. One exception: `initialPrivateState: undefined`
with no id is accepted, because storing `undefined` under no name changes
nothing. Find refuses the same input.

**Find.** Six cases:

1. Both given: the initial private state is stored under the id and reported.
2. Only the id given, and a state is stored under it: the stored state is
   reported as the initial private state.
3. Only the id given, and nothing is stored under it:
   `PrivateStateNotFoundError`.
4. The id given as `undefined` or `null`: `InvalidArgumentError`, with or
   without an initial private state.
5. Only the initial private state given:
   `IncompleteFindContractPrivateStateConfig`.
6. Neither given: no private state is stored.

On the ledger 8 path the state is seeded by the same code, after the attach
and independently of the era (see [KeepStatePipeline](KeepStatePipeline.md)).

**Call.** A `privateStateId` needs a `privateStateProvider`. Naming one without
the other raises `IncompleteCallTxPrivateStateConfig`.

## One family of errors

`IncompleteCallTxPrivateStateConfig`, `IncompleteDeployContractPrivateStateConfig`
and `IncompleteFindContractPrivateStateConfig` are one family: one client-side
rule per entry point. They are published on the package's flat surface next to
each other, so the three related refusals are imported from one place rather
than split across two.

## How the types enforce it

The deploy option types make a half-given pair a compile error: the two
variants are siblings, and the no-state variant declares both members as
`undefined` (see [OverloadTyping](OverloadTyping.md)). The runtime checks above remain for
callers the compiler never checked.
