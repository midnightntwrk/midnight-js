import { beforeAll, vi } from 'vitest';
import {
  createLogger,
  tryDeleteDirectory,
  defaultContainersConfiguration,
  setContainersConfiguration
} from '@midnightntwrk/testkit-js';
import path from 'path';
import process from 'node:process';

const logger = await createLogger('default.log');
globalThis.logger = logger;

const dir = path.resolve('./../');
const testKitContainersConfiguration = {
  ...defaultContainersConfiguration,
  standalone: {
    ...defaultContainersConfiguration.standalone,
    path: dir,
    // An image set whose services differ from compose.yml names its own file (env/ledger10.env).
    fileName: process.env.TESTKIT_COMPOSE_FILE || defaultContainersConfiguration.standalone.fileName,
  },
  proofServer: {
    ...defaultContainersConfiguration.proofServer,
    path: dir
  }
};

beforeAll(async () => {
  logger.info(
    'Setting up container configuration to use pinned component versions'
  );
  setContainersConfiguration(testKitContainersConfiguration);
  await tryDeleteDirectory('../midnight-level-db');
});

const MINUTE = 60 * 1000;
let timeout = 3 * MINUTE;
const envVar = import.meta.env.MN_TEST_ENVIRONMENT;
const localNetEnvVarValues = [undefined, '', 'undeployed'];

// live environments take longer to sync wallet
if (!localNetEnvVarValues.includes(envVar)) {
  timeout = 10 * MINUTE;
}
vi.setConfig({ testTimeout: timeout });
logger.info(
  `Setting test timeout to ${timeout / MINUTE} minutes for MN_TEST_ENVIRONMENT='${envVar}'`
);
