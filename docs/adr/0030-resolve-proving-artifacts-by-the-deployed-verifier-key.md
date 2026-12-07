# 0030. Resolve proving artifacts by the deployed verifier key, and fail closed

- Status: Accepted
- Date: 2026-12-02
- Related: [ADR 0012](./0012-read-the-artifact-era-from-what-the-artifact-declares.md)

## Context

A cross-contract call carries one proof per contract in the call tree, so proving
needs the artifacts (prover key, verifier key, ZKIR) of several compiled contracts.
A proof preimage names what it needs with a key location. For a contract call the
grammar comes from `@midnightntwrk/compact-js`:
`contract:<address-hex>/<circuitId>?vk=<sha-256 of the deployed verifier key>`.

The application already builds one `ZKConfigProvider` per compiled contract. Several
deployments of one contract share artifacts, a redeploy changes the address, and two
contracts can declare a circuit of the same name.

Artifact sources fail in more than one way. A source can lack a circuit, which is
normal when several sources are searched. It can also be down, or serve a file that
fails its integrity check. A key location that is not a contract call
(`midnight/...`) is a protocol builtin that the proof server supplies itself.

## Decision

We will resolve a contract key location with `ZKConfigRegistry`, by joining on the
verifier key: the registry picks the source whose own verifier key for the circuit
hashes to the `vk=` value in the location. Applications pass the registry their sources,
never addresses.

The join is sound because it is the predicate the chain enforces: a proof must verify
against the deployed key. It does not depend on the address, so redeploys, several
deployments of one contract and circuit-name collisions resolve correctly.

The registry memoizes the location-to-source binding and each source's verifier-key
hash per circuit. It holds no artifact bytes: they are fetched again from the bound
source on each resolution. It keeps one source reference per resolved location.

We will fail closed:

- A source that throws while being probed does not stop the search, and its error is
  kept. When no source matches, the registry looks for a coded error in each kept
  error's `cause` chain (`findCodedCause`). It throws the first one in the INTEGRITY
  category, else the first in the TRANSIENT category, else `ZKArtifactNotFoundError`
  carrying every kept error. The error thrown is the coded cause found, which can be
  nested inside what the source raised. A failure that carries an INTEGRITY or
  TRANSIENT code is never reported as "not found". An uncoded failure (for example a
  raw file-system error) is reported as "not found", with the original kept as its
  `cause`.
- A builtin location resolves to no key material, for the proof server to supply.
- When the HTTP proving client falls back to a single flat provider for a location
  the registry did not resolve, it rethrows a `ZkArtifactIntegrityError` or an error
  with code `ZK_ARTIFACT_FETCH_FAILED`, and turns every other error into "no key
  material". This test is narrower than the registry's: it checks the top-level error
  only.

## Consequences

- **Positive:** no address registration, and resolution survives redeploys and name
  collisions. A tampered or unreachable artifact with a coded error surfaces as itself,
  before proving.
- **Negative:** a source's verifier key is fetched and hashed once per circuit before
  it can match. Large artifacts are re-fetched on every resolution.

## Alternatives considered

- **Register each deployed address with its artifact source:** the application would
  have to know every callee address in advance, and every redeploy would need a
  registration change.
- **Resolve by circuit name:** two contracts with a circuit of the same name would
  pick the wrong artifacts, and the proof would be refused on chain.
- **Treat any source error as "absent":** a source that is down, or serves a tampered
  file, would read as a missing artifact, and the real cause would be lost.
