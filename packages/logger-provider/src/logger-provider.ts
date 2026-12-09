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

import type { LoggerProvider as LoggerProviderContract, LogLevel } from '@midnightntwrk/midnight-js-types';
import type { LogFn, Logger } from 'pino';

/**
 * Implementation of the `LoggerProvider` interface from `@midnightntwrk/midnight-js-types` that
 * forwards every call to a pino `Logger`.
 *
 * @deprecated Pass a pino instance directly as `loggerProvider`; it already satisfies the interface.
 * This package will be removed in the next major release.
 */
export class LoggerProvider implements LoggerProviderContract {
  private instance: Logger;

  /**
   * @param logger - The pino logger that receives every call.
   */
  constructor(logger: Logger) {
    this.instance = logger;
  }

  // The method is looked up on every call: pino replaces it when its level changes.
  public info: LogFn = (...args: unknown[]): void => {
    Reflect.apply(this.instance.info, this.instance, args);
  };
  public error: LogFn = (...args: unknown[]): void => {
    Reflect.apply(this.instance.error, this.instance, args);
  };
  public warn: LogFn = (...args: unknown[]): void => {
    Reflect.apply(this.instance.warn, this.instance, args);
  };
  public debug: LogFn = (...args: unknown[]): void => {
    Reflect.apply(this.instance.debug, this.instance, args);
  };
  public trace: LogFn = (...args: unknown[]): void => {
    Reflect.apply(this.instance.trace, this.instance, args);
  };
  public fatal: LogFn = (...args: unknown[]): void => {
    Reflect.apply(this.instance.fatal, this.instance, args);
  };
  /**
   * @param level - The log level to check.
   * @returns Whether the pino logger has `level` enabled.
   * @deprecated The framework never calls it. It will be removed in the next major release.
   */
  public isLevelEnabled = (level: LogLevel): boolean => {
    return this.instance.isLevelEnabled(level);
  };
}
