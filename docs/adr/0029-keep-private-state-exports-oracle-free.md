# 0029. Keep private-state exports oracle-free

- Status: Accepted
- Date: 2026-12-02
- Related: [ADR 0023](./0023-reach-private-states-through-a-per-contract-view.md)

## Context

`levelPrivateStateProvider` exports private states and signing keys as encrypted blobs that
leave the process, and imports them back. The encryption is AES-256-GCM under a key derived
with PBKDF2-SHA256 (see the package README, "Security"). Whoever holds an exported blob can try
passwords against it offline, or change it and watch how the import fails. The blob format is
persisted by users, so changing it later breaks old exports.

## Decision

We will encrypt each export under a fresh random salt, not the storage salt. An export
therefore never carries the store's salt, and the key that opens an export is never the key
that opens the store, even when both come from the same password.

We will put the export's metadata (format version, export time, and the number of states or
keys) inside the encrypted payload, so the authentication tag covers it and a changed count or
version is detected.

We will report every import decryption failure with one generic `ExportDecryptionError`,
whether the password was wrong, the blob was corrupted, or its decrypted structure is invalid,
so an import cannot be used as an oracle that tells a wrong password apart from tampered data.

## Consequences

- **Positive:** an exported blob reveals neither the storage salt nor the storage key, and an
  import decryption failure reveals nothing about why it failed.
- **Negative:** without a custom `password` option, an export is encrypted with the storage
  password, so the blob is still an offline guessing target for that password. Pass a separate
  export password to avoid this. A caller who mistypes an import password gets the same error
  as one who imports a corrupted file.

## Alternatives considered

- **Reuse the storage salt for exports:** saves one derivation, but every export would carry
  what is needed to attack the store it came from.
- **Distinct import errors for "wrong password" and "corrupted data":** easier to diagnose,
  but turns the import into an oracle.
