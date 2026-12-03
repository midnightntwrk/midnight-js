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

import { LogLevel } from '@midnightntwrk/midnight-js-types';
import pino from 'pino';
import pinoPretty from 'pino-pretty';

import { LoggerProvider } from '../index';

const capture = (options: pino.LoggerOptions = {}) => {
  const lines: Record<string, unknown>[] = [];
  const logger = pino(options, { write: (line: string) => lines.push(JSON.parse(line)) });
  return { logger, lines };
};

describe('Logger Provider', () => {
  test.each([
    ['trace', 10],
    ['debug', 20],
    ['info', 30],
    ['warn', 40],
    ['error', 50],
    ['fatal', 60]
  ] as const)('%s writes one line at its own level', (name, level) => {
    // Arrange
    const { logger, lines } = capture({ level: 'trace' });
    const provider = new LoggerProvider(logger);

    // Act
    provider[name]({ a: 1 }, 'Test');

    // Assert
    expect(lines).toEqual([expect.objectContaining({ level, a: 1, msg: 'Test' })]);
  });

  test('interpolates the message like pino does', () => {
    // Arrange
    const { logger, lines } = capture();
    const provider = new LoggerProvider(logger);

    // Act
    provider.info('hello %s', 'world');

    // Assert
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ msg: 'hello world' });
    expect(lines[0]).not.toHaveProperty('0');
  });

  test('keeps structured fields at the top level so pino redact applies', () => {
    // Arrange
    const { logger, lines } = capture({ redact: ['secret'] });
    const provider = new LoggerProvider(logger);

    // Act
    provider.warn({ secret: 's3', a: 1 }, 'msg');

    // Assert
    expect(lines[0]).toMatchObject({ secret: '[Redacted]', a: 1, msg: 'msg' });
  });

  test('serializes an error under err with its message and stack', () => {
    // Arrange
    const { logger, lines } = capture();
    const provider = new LoggerProvider(logger);
    const err = new Error('boom');

    // Act
    provider.error({ err }, 'failed');

    // Assert
    expect(lines[0]).toMatchObject({
      msg: 'failed',
      err: { type: 'Error', message: 'boom', stack: err.stack }
    });
  });

  test('follows a level change made after the provider was created', () => {
    // Arrange
    const { logger, lines } = capture({ level: 'info' });
    const { debug } = new LoggerProvider(logger);

    // Act
    logger.level = 'debug';
    debug('now visible');
    logger.level = 'error';
    debug('now hidden');

    // Assert
    expect(lines.map((line) => line.msg)).toEqual(['now visible']);
  });

  test("'loggerProvider' returns true for enabled log level", async () => {
    // Set up a typical pino logger.
    const pretty: pinoPretty.PrettyStream = pinoPretty({
      colorize: true,
      sync: true
    });
    const level = 'debug' as const;
    const pinoLogger = pino(
      {
        level,
        depthLimit: 20
      },
      pino.multistream([
        { stream: pretty, level: 'info' },
        { stream: pretty, level: 'debug' }
      ])
    );
    const logger = new LoggerProvider(pinoLogger);
    expect(logger.isLevelEnabled(LogLevel.DEBUG)).toBe(true);
    expect(logger.isLevelEnabled(LogLevel.TRACE)).toBe(false);
  });
});
