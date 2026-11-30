/*
 * This file is part of midnight-js.
 * Copyright (C) Midnight Foundation
 * SPDX-License-Identifier: Apache-2.0
 * Licensed under the Apache License, Version 2.0 (the "License");
 * You may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 * http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type { LogFn, Logger } from 'pino';

/**
 * A valid named log level.
 *
 * @deprecated The framework does not read log levels. It will be removed in the next major release.
 */
export enum LogLevel {
  /**
   * Log levels typically used by DAapp developers.
   */
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  FATAL = 'fatal',
  /**
   * Log levels used by Midnight.JS to report internal state.
   */
  DEBUG = 'debug',
  TRACE = 'trace'
}

/**
 * A provider for logging functions.
 */
export interface LoggerProvider {
  info?: LogFn;
  warn?: LogFn;
  error?: LogFn;
  debug?: LogFn;
  fatal?: LogFn;
  /**
   * @deprecated The framework never calls it. It will be removed in the next major release.
   */
  isLevelEnabled(level: LogLevel): boolean;
}

/**
 * One log method: structured fields first, then a fixed message. This is the order pino expects.
 */
export type LogMethod = (fields: object, message: string) => void;

/**
 * A narrow logger. A pino instance fits it as is. The indexer's `logger` option takes it today;
 * {@link LoggerProvider} becomes this interface in the next major release.
 *
 * The framework always calls a method on the logger (`logger.warn(fields, message)`), never a
 * detached copy, so a logger that reads `this`, such as pino, works. Methods must be synchronous:
 * an error the logger throws is swallowed and never replaces the framework's own result or error,
 * but a rejected promise is not caught.
 */
export interface MidnightLogger {
  readonly debug?: LogMethod;
  readonly info?: LogMethod;
  readonly warn?: LogMethod;
  readonly error?: LogMethod;
}

// Compile-time only: checks that the methods exist. Pino's `LogFn` is generic, so the argument order is pinned by tests.
type Assert<T extends true> = T;
type _PinoIsAMidnightLogger = Assert<[Logger] extends [MidnightLogger] ? true : false>;
type _LoggerProviderIsAMidnightLogger = Assert<[LoggerProvider] extends [MidnightLogger] ? true : false>;
