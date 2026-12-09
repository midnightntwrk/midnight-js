# Logger Provider

> **Deprecated.** Pass a [pino](https://getpino.io/) instance directly as `loggerProvider`. It already
> fits the interface. This package will be removed in the next major release.

## Pass pino directly

```typescript
import pino from 'pino';
import { indexerPublicDataProvider } from '@midnightntwrk/midnight-js-indexer-public-data-provider';

const logger = pino({ level: 'debug' });

const providers = {
  loggerProvider: logger,
  publicDataProvider: indexerPublicDataProvider({ queryURL, subscriptionURL, logger }),
  // ... other providers
};
```

`loggerProvider` does not reach the indexer provider. Pass the same logger to `indexerPublicDataProvider` as `logger`
to get its subscription transport warnings.

The framework logs structured fields first, then a fixed message: `logger.warn({ ...fields }, 'message')`.
Your own calls should use the same order, so pino keeps the fields:

```typescript
logger.debug({ endpoint: '/api/data' }, 'External API call');
```

## Other loggers

`console` methods take the arguments as they are. Until the next major release, add a stub `isLevelEnabled`:

```typescript
const loggerProvider = {
  debug: console.debug,
  warn: console.warn,
  error: console.error,
  isLevelEnabled: () => true
};
```

winston takes the message first, so swap the arguments. This adapter supports only the `(fields, message)` form the framework uses; a message-only call such as `loggerProvider.warn('text')` loses its text:

```typescript
import winston from 'winston';

const winstonLogger = winston.createLogger({ transports: [new winston.transports.Console()] });
const toWinston =
  (log: (message: string, meta?: object) => void) =>
  (...[fields, message]: unknown[]): void =>
    log(String(message), Object(fields));

const loggerProvider = {
  debug: toWinston((message, meta) => winstonLogger.debug(message, meta)),
  warn: toWinston((message, meta) => winstonLogger.warn(message, meta)),
  error: toWinston((message, meta) => winstonLogger.error(message, meta)),
  isLevelEnabled: () => true
};
```

`isLevelEnabled` is deprecated and never called. It is only required until the next major release.

## Existing code using this package

`LoggerProvider` forwards every call to the pino instance unchanged:

```typescript
import pino from 'pino';
import { LoggerProvider } from '@midnightntwrk/midnight-js-logger-provider';

const loggerProvider = new LoggerProvider(pino({ level: 'debug' }));
```

Replace `new LoggerProvider(logger)` with `logger`.

## Resources

- [Midnight Network](https://midnight.network)
- [Developer Hub](https://midnight.network/developer-hub)
- [Pino Logger](https://getpino.io/)

## Terms & License

By using this package, you agree to [Midnight's Terms and Conditions](https://midnight.network/static/terms.pdf) and [Privacy Policy](https://midnight.network/static/privacy-policy.pdf).

Licensed under [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0).
