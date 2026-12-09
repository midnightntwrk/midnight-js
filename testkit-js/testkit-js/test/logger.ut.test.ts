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

import os from 'node:os';

import { afterEach, describe, expect, it } from 'vitest';

import { getContainersConfiguration, setContainersConfiguration } from '../src/configuration';
import { createLogger } from '../src/logger';

describe('createLogger', () => {
  const originalConfiguration = getContainersConfiguration();

  afterEach(() => {
    setContainersConfiguration(originalConfiguration);
  });

  it('uses the log level set through setContainersConfiguration before the logger is created', () => {
    // Arrange
    setContainersConfiguration({
      ...originalConfiguration,
      log: { ...originalConfiguration.log, level: 'debug' }
    });

    // Act
    const logger = createLogger('level-test.log', os.tmpdir());

    // Assert
    expect(logger.level).toBe('debug');
  });
});
