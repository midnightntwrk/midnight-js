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

import { NetworkId } from '@midnightntwrk/wallet-sdk';

import type { EnvironmentConfiguration } from '../src/test-environment/environment-configuration';
import { mapEnvironmentToConfiguration } from '../src/wallet/wallet-configuration-mapper';

const PROOF_SERVER = 'http://127.0.0.1:6300';
const LEDGER9_PROOF_SERVER = 'http://127.0.0.1:6309';
const LEDGER10_PROOF_SERVER = 'http://127.0.0.1:6310';

const environment: EnvironmentConfiguration = {
  walletNetworkId: NetworkId.NetworkId.Undeployed,
  networkId: 'undeployed',
  indexer: 'http://127.0.0.1:8088/api/v4/graphql',
  indexerWS: 'ws://127.0.0.1:8088/api/v4/graphql/ws',
  node: 'http://127.0.0.1:9944',
  nodeWS: 'ws://127.0.0.1:9944',
  proofServer: PROOF_SERVER,
  faucet: undefined
};

describe('mapEnvironmentToConfiguration', () => {
  it('proves every era on the one proof server when the environment names no server per era', () => {
    const configuration = mapEnvironmentToConfiguration(environment);

    expect(configuration.provingServerUrl).toEqual(new URL(PROOF_SERVER));
    expect(configuration.provers).toBeUndefined();
  });

  it('proves each era on its own server, and names no shared one, on a chain that crosses a fork', () => {
    const configuration = mapEnvironmentToConfiguration({
      ...environment,
      proofServerByEra: { v9: LEDGER9_PROOF_SERVER, v10: LEDGER10_PROOF_SERVER }
    });

    expect(configuration.provers).toEqual({
      v9: { kind: 'server', url: new URL(LEDGER9_PROOF_SERVER) },
      v10: { kind: 'server', url: new URL(LEDGER10_PROOF_SERVER) }
    });
    expect(configuration.provingServerUrl).toBeUndefined();
  });
});
