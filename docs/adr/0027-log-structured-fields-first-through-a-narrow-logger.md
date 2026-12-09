# 0027. Log structured fields first through a narrow logger

- Status: Accepted
- Date: 2026-11-30
- Related: [ADR 0017](./0017-error-codes-are-the-contract.md)

## Context

The framework writes a few diagnostics: era dispatch breadcrumbs (`debug`),
deflate transport warnings (`warn`) and scoped transaction failures (`error`).
It writes them to a logger the consumer supplies.

`LoggerProvider` in `types` is built on pino's `LogFn`. So `types` depends on
pino for a type, `console` does not fit it, and it requires `isLevelEnabled`,
which the framework never calls. The `logger-provider` package wrapped pino and
passed all arguments as one array. Pino then logged them as fields `"0"` and
`"1"`: no `msg`, an empty `err`, and `redact` no longer applied.

A logger call sits on the success path and on the failure path of real
operations. A logger that throws must not change their outcome.

## Decision

We will log through `MidnightLogger` from `types`: optional `debug`, `info`,
`warn` and `error` methods, each `(fields: object, message: string) => void`.
This is pino's own order, so a pino instance fits it as is and its `redact`,
`err` serializer and level filter all work.

- The framework calls a method on the logger (`logger.warn.call(logger, ...)`),
  never a detached copy, because pino reads `this`.
- Data goes in `fields`, and `Error` objects go under `err`, so pino serializes
  them and `redact` applies. The message names what happened.
- Every call site catches and swallows an error thrown by the logger itself, so
  the caller gets the operation's own result or error unchanged. The guard wraps
  the logging call and nothing else. Logger methods must be synchronous.
- Consumers pass pino directly, as `loggerProvider` and as the indexer's
  `logger` option. `loggerProvider` does not reach the indexer, which is built
  before the providers object. The `logger-provider` package is deprecated.

`LoggerProvider` keeps its current shape until the next major release, where it
becomes this narrow interface. `isLevelEnabled` and `LogLevel` are deprecated.

## Consequences

- **Positive:** pino output is structured and redactable. `console` and other
  loggers fit with a short adapter. A broken logger cannot hide a failure.
- **Negative:** pino's `LogFn` is generic, so the compile-time check that pino
  fits `MidnightLogger` proves only that the methods exist. The argument order
  is checked by runtime tests.
- **Follow-ups:** in the next major release, make `LoggerProvider` the narrow
  interface, remove `pino` from `types`, and delete `logger-provider`.

## Alternatives considered

- **Keep the pino-bound interface.** It keeps the pino dependency in `types` and
  excludes `console`.
- **Fix the wrapper by binding pino's methods once.** Pino replaces its methods
  when its level changes, so a bound copy ignores later level changes.
- **One shared logging helper in `utils`.** It would add a public name for three
  call sites. Each site keeps a small local guard instead.
