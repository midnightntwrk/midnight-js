/*
 * This file is part of midnight-js.
 * Copyright (C) 2025-2026 Midnight Foundation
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

import { playwright } from '@vitest/browser-playwright';
import { devices } from 'playwright';
import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config.mjs';

/** A device descriptor also names its default engine, which is not a context option. */
const mobileContext = ({ userAgent, viewport, deviceScaleFactor, isMobile, hasTouch }) => ({
  userAgent,
  viewport,
  deviceScaleFactor,
  isMobile,
  hasTouch
});

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // Not `*.test.mjs`: `yarn test:workflow-scripts` collects that glob from the repository root.
      include: ['*.browser-test.mjs'],
      reporters: ['default'],
      browser: {
        enabled: true,
        headless: true,
        screenshotFailures: false,
        provider: playwright(),
        instances: [
          { browser: 'chromium' },
          { browser: 'firefox' },
          { browser: 'webkit' },
          // Emulated profiles on the desktop engines, not real mobile browsers.
          {
            browser: 'chromium',
            name: 'mobile-chromium',
            provider: playwright({ contextOptions: mobileContext(devices['Pixel 7']) })
          },
          {
            browser: 'webkit',
            name: 'mobile-webkit',
            provider: playwright({ contextOptions: mobileContext(devices['iPhone 15']) })
          }
        ]
      }
    }
  })
);
