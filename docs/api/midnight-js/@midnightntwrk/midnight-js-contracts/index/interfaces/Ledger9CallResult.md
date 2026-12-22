[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger9CallResult

# Interface: Ledger9CallResult\<C, PCK\>

Contains all information resulting from circuit execution.

## Remarks

**Privacy-sensitive type.** The `private` field is a [Ledger9CallResultPrivate](../type-aliases/Ledger9CallResultPrivate.md) carrying
ZK-confidential data. Read only `public` when logging or sending it; see
`docs/guides/privacy-sensitive-results.md`.

## Extended by

- [`Ledger9UnsubmittedCallTxData`](Ledger9UnsubmittedCallTxData.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

### PCK

`PCK` *extends* [`Contract.ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>

## Properties

### calls

> `readonly` **calls**: readonly [`ContractCall`](https://github.com/midnightntwrk/compact-js)[]

Proof data for every contract call made while executing the circuit, in execution-trace order:
cross-contract callees first, the root call last. For a circuit that performs no cross-contract
calls this contains a single entry (the root). Consistent with `compact-js`'s
`ContractExecutable.CallResult.calls`.

#### Remarks

**Privacy-sensitive.** Each entry carries ZK input/output and private transcript data
for a call in the tree. Treat as confidential alongside [private](#private).

***

### era

> `readonly` **era**: `"v9"`

The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
not a transaction record (see ADR 0011).

***

### private

> `readonly` **private**: [`Ledger9CallResultPrivate`](../type-aliases/Ledger9CallResultPrivate.md)\<`C`, `PCK`\>

The private/sensitive data produced by the circuit execution.

#### Remarks

Describes the **root** contract call. Equivalent to the last entry of [calls](#calls).

***

### public

> `readonly` **public**: [`Ledger9CallResultPublic`](Ledger9CallResultPublic.md)

The public/non-sensitive data produced by the circuit execution.

#### Remarks

Describes the **root** contract call (the circuit that was invoked). It is the
application-facing view; equivalent to the last entry of [calls](#calls).
