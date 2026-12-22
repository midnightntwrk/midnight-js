# 0033. Type callee modules by the executing contract

- Status: Accepted
- Date: 2026-12-21
- Related: [ADR 0012](./0012-read-the-artifact-era-from-what-the-artifact-declares.md), [ADR 0021](./0021-mirror-per-era-functions-and-route-each-role-once.md)

## Context

Ledger 9 and ledger 10 contracts share a compiled contract container. Their
callees take different Compact circuit contexts. Both module providers expose
only `resolve(address)`, which returns a deferred module loader or `undefined`.
The provider itself has no runtime version tag.

Compact 0.38 emits the same JavaScript export names and Compact runtime
version for both targets. The on-chain runtime version is in the compiler
manifest, which the module loader does not return.

## Decision

We will type `contractModuleProvider` with the Compact runtime of the contract
being executed. A bundled table contains modules for a single runtime. Shared
entry points accept either provider set and pass it through unchanged when
dispatching on the contract's artifact era.

For ledger 10, Compact resolves the callee state before loading its module.
We will bind the generated module's `ledger` view to that same state when
the loader runs. This checks runtime compatibility without reading any
ledger fields or executing a circuit. The caller's artifact still decides
the execution era. A missing view or an incompatible binding raises
`EraMismatchError` with the callee address. Compact checks the interface
and verifier keys separately.

## Consequences

- **Positive:** A ledger 10 contract can resolve callees through `callTx`. A
  ledger 9 contract keeps its ledger 9 modules after the network upgrades.
- **Negative:** Custom ledger 10 loaders must preserve the generated `ledger`
  export. Each resolved call constructs a ledger view. A second, incompatible
  copy of the on-chain runtime can also fail this check.
- **Negative:** Shared entry points also accept a ledger 10 provider for a
  ledger 9 caller. Ledger 9 does not check the module's era at runtime because
  existing loaders can omit the `ledger` export. Type the provider set as
  `Ledger9ContractProviders<C>` to catch this pairing at compile time.

## Alternatives considered

Selecting modules by network head would misroute ledger 9 contracts after a
fork. Requiring a new era tag would make existing Compact providers unusable
without an adapter. Loading modules before the call would defeat lazy loading.
Treating every verifier key mismatch as an era mismatch would misdiagnose
a stale build of a ledger 10 contract.
