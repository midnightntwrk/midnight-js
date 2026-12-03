# New Features v6.0.0

## 1. `findDeployedContract` checks only named circuits (#1743)

### Problem

`findDeployedContract` refused a ledger 9 contract unless every circuit had a verifier key on chain.
A dApp that deploys some circuits now and adds the rest later through maintenance could not attach.

### Solution

A new optional field `circuitIds` on the ledger 9 find options.

```typescript
const deployed = await findDeployedContract(providers, {
  compiledContract,
  contractAddress,
  privateStateId: 'my-state',
  circuitIds: ['increment']
});

await deployed.callTx.increment();
```

Rules:

- Only the named circuits are checked against the chain.
- `callTx` for any other circuit throws `InvalidArgumentError` before proving.
- An empty list or an undeclared circuit id is refused before any chain read.
- Without `circuitIds`, nothing changes.
- `circuitMaintenanceTx` still covers all circuits, so you can insert the missing keys.
- Ledger 8 is not affected.

## 2. The ledger checks a ledger 9 call before proving (#1803)

### Problem

A call the ledger would refuse was only found out at submission, after its proof was paid for.

### Solution

The unproven transaction of every ledger 9 call is checked with `Transaction.wellFormed` against
the chain's ledger parameters before proving. A refusal throws `TxNotWellFormedError`; the ledger's
error is on `cause`.

```typescript
try {
  await deployed.callTx.increment();
} catch (error) {
  if (error instanceof TxNotWellFormedError) {
    console.error('Refused by the ledger before proving:', error.cause);
  }
  throw error;
}
```

- Do not retry the same call. A `ttlSeconds` above the chain's `global_ttl` is fixed with a smaller
  value; other refusals are a contract or midnight-js fault to report.
- Cost: about 10 ms per call.
- Ledger 8 calls and a scope's merged transaction are not checked yet.

## 3. `TxFailedError` carries the computed private state (#1806)

### Problem

On `FailFallible`, part of a call or deploy can be on chain, but the private state it computed was
dropped. For a call, that state existed nowhere else.

### Solution

`TxFailedError.privateState` holds it: the next private state for a call or scope, the
constructor's private state for a deploy. It is hidden like `signingKey` (not in the message, not
enumerable, not in JSON) and never stored automatically. Read the chain, then decide whether to
store it with your `privateStateProvider`.

## 4. Pass a pino logger directly (#1778)

### Problem

The `logger-provider` wrapper broke pino output (no `msg`, errors as `{}`, no `redact`), and the
indexer provider could not take a logger at all.

### Solution

`types` adds a narrow logger shape. A pino instance fits it as it is.

```typescript
export type LogMethod = (fields: object, message: string) => void;

export interface MidnightLogger {
  readonly debug?: LogMethod;
  readonly info?: LogMethod;
  readonly warn?: LogMethod;
  readonly error?: LogMethod;
}
```

```typescript
import pino from 'pino';

const logger = pino({ level: 'info' });

const providers = {
  // ...
  loggerProvider: logger,
  publicDataProvider: indexerPublicDataProvider({ queryURL, subscriptionURL, logger })
};
```

- `IndexerProviderConfig` has an optional `logger`. Subscription transport warnings go there.
  `loggerProvider` does not reach the indexer, so pass the logger to both.
- A logger that throws no longer replaces the original failure in `contracts`, and no longer stops
  the indexer socket from closing.
- The `logger-provider` package still works (its forwarding is fixed) but is deprecated. Its
  README shows `console` and `winston` adapters.
