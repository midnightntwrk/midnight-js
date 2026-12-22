[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-types](../../README.md) / [index](../README.md) / MidnightLogger

# Interface: MidnightLogger

A narrow logger. A pino instance fits it as is. The indexer's `logger` option takes it today;
[LoggerProvider](LoggerProvider.md) becomes this interface in the next major release.

The framework always calls a method on the logger (`logger.warn(fields, message)`), never a
detached copy, so a logger that reads `this`, such as pino, works. Methods must be synchronous:
an error the logger throws is swallowed and never replaces the framework's own result or error,
but a rejected promise is not caught.

## Properties

### debug?

> `readonly` `optional` **debug?**: [`LogMethod`](../type-aliases/LogMethod.md)

***

### error?

> `readonly` `optional` **error?**: [`LogMethod`](../type-aliases/LogMethod.md)

***

### info?

> `readonly` `optional` **info?**: [`LogMethod`](../type-aliases/LogMethod.md)

***

### warn?

> `readonly` `optional` **warn?**: [`LogMethod`](../type-aliases/LogMethod.md)
