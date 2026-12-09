[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / submitTx

# Function: submitTx()

> **submitTx**\<`PCK`\>(`providers`, `options`): `Promise`\<[`FinalizedTxRead`](../../../midnight-js/types/type-aliases/FinalizedTxRead.md)\>

Proves, balances, and submits an unproven deployment or call transaction using
the given providers, according to the given options.

It reads the network's ledger version once, and the handle's `era` must match it; otherwise it
refuses with `EraMismatchError` before proving. If the node rejects the submission, the head is
read once more (see [ForkCrossedRemediation](../../documents/ForkCrossedRemediation.md)).

It **waits indefinitely** for the record via `publicDataProvider.watchForTxData(txId)`. If the
caller abandons it, the transaction may still finalize and nothing local is updated. To bound
the wait, use [submitTxAsync](submitTxAsync.md) and then `publicDataProvider.watchForTxData(txId, { maxWaitMs })`. See `docs/guides/submitting-transactions-and-handling-failure.md`.

## Type Parameters

### PCK

`PCK` *extends* `string`

## Parameters

### providers

`Omit`\<[`MidnightProviders`](../../../midnight-js/types/interfaces/MidnightProviders.md)\<`PCK`\>, `"privateStateProvider"`\>

The providers used to manage the transaction lifecycle.

### options

[`SubmitTxOptions`](../interfaces/SubmitTxOptions.md)\<`PCK`\>

Configuration.

## Returns

`Promise`\<[`FinalizedTxRead`](../../../midnight-js/types/type-aliases/FinalizedTxRead.md)\>

A promise that resolves with the finalized transaction data, tagged with the era of
         the head it ran on, or rejects if an error occurs along the way.

## Throws

InvalidTransactionHandleError if `unprovenTx` is not an unproven handle of this package,
        before the head is read.

## Throws

EraMismatchError for a transaction whose era is not the head's.

## Throws

ProviderFailedError if a provider rejects, with its failure sanitized onto `cause`. A
        rejected submission arrives as this error only when the head has not moved.

## Throws

ForkCrossedDuringOperationError if the node rejects the submission and the head now
        reports a later era.

## Throws

SubmitRejectionUndiagnosedError if the node rejects the submission and the head cannot be
        read again, or reports an earlier era.

## Throws

EraInvariantViolationError if a provider answers in the other era, or the record's era
        differs from the head's. In the record's case the
        transaction is already on chain; its id is on `txId`.
