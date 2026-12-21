# Submitting transactions and handling failure

This guide explains what happens to a transaction after you submit it, what
midnight-js stores locally, and what you must do yourself when you use the
non-blocking entry points.

## The two phases of a transaction

The ledger applies a transaction in two phases.

1. **Guaranteed phase.** Fees, guaranteed coin movements and the guaranteed
   part of each call's transcript. If this phase fails, nothing of the
   transaction applies. The node normally refuses such a transaction when it
   is submitted, so the submission itself rejects. If it only fails when the
   block is built, the chain records it with status `FailEntirely`.
2. **Fallible phase.** The fallible part of each call's transcript, contract
   deployment and contract maintenance (inserting or removing a verifier key,
   replacing the maintenance authority). A failed fallible segment is dropped
   whole. The guaranteed effects stay, and the chain records the transaction
   with status `FailFallible`.

So on `FailFallible`:

- a **call** kept its guaranteed effects, but its fallible effects did not
  apply;
- a **deploy** did not deploy the contract;
- a **maintenance update** was not applied, and the old maintenance authority
  still controls the contract.

The last two hold only when the deploy or the update was the transaction's
only fallible segment. If the record holds another fallible segment, the
`TxFailedError` message says the deploy or the update may have landed.

## What midnight-js stores, and when

The blocking entry points (`submitCallTx`, `deployContract`, `submitDeployTx`,
`submitInsertVerifierKeyTx`, `submitRemoveVerifierKeyTx`,
`submitReplaceAuthorityTx`) wait for the record and check its status.

- On `SucceedEntirely` they store the new private state (when a
  `privateStateId` was given) and, for a deploy or an authority replacement,
  the signing key.
- On any other status they store nothing and throw `TxFailedError`. The error
  carries the record (`error.record`), so you can read the status and the
  failed segments. For a call or a deploy it also carries the private state the
  circuit or the constructor computed (`error.privateState`), unstored.
- On the deploy and authority-replacement paths, an outcome that cannot be
  confirmed throws `Ledger8UnconfirmedError`, `Ledger9UnconfirmedError` or `Ledger10UnconfirmedError`
  instead, and nothing is stored. On ledger 8 that is a record that is
  unreadable or from an era the head could not have recorded; on ledgers 9 and 10 also
  a failed `submitTx` call. It carries the signing key and, for a deploy, the
  private state (`error.signingKey`, `error.privateState`).
- On the same paths, a success the store refuses to record throws
  `Ledger8NotStoredError`, `Ledger9NotStoredError` or `Ledger10NotStoredError`. `error.stage` says which
  write was refused; the signing key is written first. It carries the same
  values. Do not deploy again: the contract exists.

`submitTx` proves, balances and submits a transaction you built yourself. It
returns the record without checking its status, and it stores no private
state; both are your job.

## Blocking calls wait indefinitely

`submitCallTx`, `submitTx` and the other blocking entry points wait for the
transaction to appear on chain through `publicDataProvider.watchForTxData`. They
return only when the record arrives or when proving, balancing or submission
fails. There is no timeout. If the record never arrives (the transaction was
dropped, or the read surface never serves it), the call waits forever, and
recovering the local state is a manual job.

If your application stops waiting (it is closed, or you abandon the promise):

- the transaction may still finalize on chain;
- the private state is **not** stored, even if the transaction later succeeds;
- a signing key from a deploy or an authority replacement is **not** stored.

Your local state is then out of step with the chain. When you need a timeout or
control over this, use the non-blocking entry points below.

## Non-blocking submission

`submitCallTxAsync` and `submitTxAsync` return right after submission, with the
transaction id. They do not wait for the record, check its status or store
private state. You do all of that:

1. Watch for the record with `providers.publicDataProvider.watchForTxData(txId)`.
2. Narrow the record on `era`; the read surface reports both ledger eras.
3. Check that the status is `SucceedEntirely`. On any other status, store
   nothing.
4. On success, store the new private state if you passed a `privateStateId`.

```typescript
import {
  EraInvariantViolationError,
  type Ledger9CallTxOptions,
  type Ledger9ContractProviders,
  submitCallTxAsync,
  TxFailedError
} from '@midnightntwrk/midnight-js/contracts';
import type { Contract } from '@midnightntwrk/midnight-js/protocol/v9';
import { SucceedEntirely } from '@midnightntwrk/midnight-js/types';

export async function callAndConfirm<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9ContractProviders<C>,
  options: Ledger9CallTxOptions<C, PCK>
): Promise<void> {
  const { txId, callTxData } = await submitCallTxAsync(providers, options);

  // 1. Watch for the record.
  const record = await providers.publicDataProvider.watchForTxData(txId);

  // 2. Narrow on era. This flow submits ledger 9 transactions only, so a v8
  //    record means the provider is pointed at the wrong network.
  if (record.era !== 'v9') {
    throw new EraInvariantViolationError('watchForTxData', options.circuitId);
  }

  // 3. Check the status. On any other status, store nothing.
  if (record.status !== SucceedEntirely) {
    throw new TxFailedError('call', record, { circuitId: options.circuitId });
  }

  // 4. Store the new private state if you named one.
  if ('privateStateId' in options) {
    await providers.privateStateProvider
      .forContract(options.contractAddress)
      .set(options.privateStateId, callTxData.private.nextPrivateState);
  }
}
```

## Which era a submission runs on

`submitTx` reads the network's ledger version once and runs on that era. The
transaction handle's `era` must match it; otherwise it refuses with
`EraMismatchError` before proving. If the node rejects the submission, the head
is read once more: when the network crossed the hard fork in between, the
rejection arrives as `ForkCrossedDuringOperationError`. Check that the
transaction did not finalize, then build it again for the new era.

## Related

- Privacy of the results these functions return:
  [Handling privacy-sensitive results](./privacy-sensitive-results.md).
- Error classes and codes: `packages/contracts/docs/error-taxonomy.md`.
