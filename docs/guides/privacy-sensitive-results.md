# Handling privacy-sensitive results

Many results midnight-js returns carry data the zero-knowledge proofs were
designed to keep confidential. This guide says which parts are sensitive, why
midnight-js returns them anyway, and how to handle them.

## What is sensitive

Most results have a `public` part and a `private` part.

- `public` holds what the chain reveals anyway: the transaction id and hash,
  the contract address, the public contract state.
- `private` holds what must not leak:
  - the unproven transaction (`unprovenTx`);
  - new coins and the Zswap local state, which include shielded coin material;
  - the contract's private state (`initialPrivateState`, `nextPrivateState`);
  - the maintenance signing key (`signingKey`), which controls the contract.

A type that contains a `private` part, directly or through a nested field, is
privacy-sensitive as a whole.

## Why midnight-js returns them

The private parts are exposed on purpose. They support retrying, replaying and
debugging a transaction, and telemetry you redact yourself. They are not meant
to be sent as they are to log shippers, error reporters or analytics.

## How to handle them

- Do not log, serialize or transmit a whole result object. Never spread or
  `JSON.stringify` it.
- When you need to log or send something, read only the `public` part, or pick
  the specific non-sensitive fields you need.
- If you need an identifier derived from a deployment, compute it yourself
  outside the result and pass only that across a trust boundary.
- Treat a signing key as a secret: whoever holds it can maintain the contract.
  midnight-js never renders a signing key into an error message, and the key
  is not enumerable on the errors that carry it.

## Related

- [Submitting transactions and handling failure](./submitting-transactions-and-handling-failure.md).
