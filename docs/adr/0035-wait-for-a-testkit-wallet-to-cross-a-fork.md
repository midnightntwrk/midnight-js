# 0035. Wait for a testkit wallet to cross a fork

- Status: Accepted
- Date: 2026-12-21
- Related: [ADR 0007](./0007-never-latch-the-network-head-version.md), [ADR 0014](./0014-build-provider-seams-from-per-era-handlers.md)

## Context

A test that deploys before a fork and calls after it needs one wallet on both
sides. Three facts about the wallet SDK shape how the testkit can offer that:

- The wallet proves its own part of every transaction, and no published proof
  server serves both sides of the ledger 9 to ledger 10 fork.
- The shielded, unshielded and dust parts of a running wallet cross the boundary
  one by one. Until all three have, the wallet refuses to balance: the call
  fails with `ProtocolVersionMismatchError`. The unshielded part has taken 3.5
  minutes.
- The wallet reports this as a phase, `Settled` on one version or `Crossing`
  between two. The testkit otherwise keeps that state behind
  `MidnightWalletProvider`.

## Decision

`MidnightWalletProvider` gains one public method, `waitForEra(era, timeoutMs?)`.
It resolves when the wallet is `Settled` on a version of `era`, and rejects
after the timeout with a message that names where the wallet stopped. It reads
the wallet's own state each time and holds no era.

`EnvironmentConfiguration` gains an optional `proofServerByEra`. When it is set
the wallet is built with a prover per era; otherwise with the single
`proofServer`, as before.

`ForkTestEnvironment` starts wallets on the ledger 9 to ledger 10 crossing only.
`enactFork` waits for every wallet the environment started before it returns,
so a test never sees a forked chain with a wallet that cannot balance.

## Consequences

- **Positive:** a test takes one wallet across the fork with no code of its own
  for the crossing. A wallet built outside the environment has the same wait.
- **Negative:** `enactFork` takes up to 8 minutes longer when a wallet is
  running. The provider's public surface grows by a method that only fork tests
  need.
- **Follow-ups:** the ledger 8 to ledger 9 crossing still refuses wallets. The
  time the unshielded part takes to cross is to be raised with the wallet SDK.

## Alternatives considered

- **Start a new wallet after the fork.** It syncs across the boundary in under a
  minute, but then no test covers a wallet that was running when the chain
  forked, which is what a dApp user has.
- **Retry balancing until it succeeds.** It hides the reason for the delay, and
  a wallet that never crosses fails as a balancing error instead of a named
  timeout.
- **Let the wallet stamp the transaction (`facade.adoptTransaction`).** It stamps
  with the same lagging version, so balancing fails the same way.
- **Keep the wait out of the provider, as a function over `provider.wallet`.**
  Every caller would then depend on the wallet SDK's phase type, which the
  provider exists to hide.
