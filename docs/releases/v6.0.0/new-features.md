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

## 2. Pass a pino logger directly (#1778)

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
