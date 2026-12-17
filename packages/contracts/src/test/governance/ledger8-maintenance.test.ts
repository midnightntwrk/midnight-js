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

/**
 * Contract maintenance through a ledger 8 artifact on a pre-fork head.
 *
 * The engine is doubled, as in `../v8-native.test.ts`: what it builds is tested in
 * `packages/protocol`. Everything else is real -- the ledger 8 era facade decodes the committed
 * state, and the contract is the real generated artifact -- so these tests pin what this package
 * adds: the era gate, the key read, the slot checks, the provider chain, the record check, and the
 * key store after a replacement.
 */
import { readFileSync } from 'node:fs';

import type * as Protocol from '@midnightntwrk/midnight-js-protocol';
import {
  loadLedger8Protocol,
  MaintenanceAuthorityMismatchError
} from '@midnightntwrk/midnight-js-protocol';
import { InvalidArgumentError, UnknownLedgerEraError } from '@midnightntwrk/midnight-js-protocol/errors';
import { LedgerParameters } from '@midnightntwrk/midnight-js-protocol/v9';
import type { SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import {
  type ContractStateAndParametersRead,
  FailFallible,
  LedgerTransaction,
  type UnboundTx,
  type UnprovenTx,
  type VerifierKey,
  type ZKConfigProvider
} from '@midnightntwrk/midnight-js-types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BlankVerifierKeySlotError,
  EraInvariantViolationError,
  EraMismatchError,
  ForkCrossedDuringOperationError,
  Ledger8NotStoredError,
  Ledger8UnconfirmedError,
  ProviderFailedError,
  SubmitRejectionUndiagnosedError,
  TxFailedError
} from '../../errors';
import { submitInsertVerifierKeyTx } from '../../governance/submit-insert-vk-tx';
import { submitRemoveVerifierKeyTx } from '../../governance/submit-remove-vk-tx';
import { submitReplaceAuthorityTx } from '../../governance/submit-replace-authority-tx';
import {
  createCircuitMaintenanceTxInterfaces,
  createContractMaintenanceTxInterface
} from '../../governance/tx-interfaces';
import type { Ledger8ContractProviders } from '../../ledger8-contract';
import { finalizedLike, handles, unboundLike } from '../ledger-transaction-fixtures';
import type { CoinReceiver016Contract, CoinReceiver016Module } from '../ledger8-fixture-types';
import { hfFixturePath, readHfHexFixture } from '../ledger8-replay';
import { contractStateAndParametersRead, createMockFinalizedTxData, createMockLedger8FinalizedTxData, createMockProviders } from '../test-mocks';

vi.mock('@midnight-ntwrk/compact-runtime', () => import('../ledger8-runtime-stub'));

const engineSlot = vi.hoisted((): { engine?: unknown } => ({}));

vi.mock('@midnightntwrk/midnight-js-protocol', async (importOriginal) => {
  const actual = await importOriginal<typeof Protocol>();
  return {
    ...actual,
    loadLedger8Engine: (): Promise<unknown> =>
      engineSlot.engine === undefined
        ? Promise.reject(new Error('no engine installed for this test'))
        : Promise.resolve(engineSlot.engine)
  };
});

const CIRCUIT_ID = 'receive_coin';
const CONTRACT_ADDRESS = 'ab'.repeat(32);
const PRE_FORK_PROTOCOL_VERSION = 1_000_000;
const POST_FORK_PROTOCOL_VERSION = 2_000_000;
const COIN_PUBLIC_KEY = 'cd'.repeat(32);
const STORED_KEY: SigningKey = { tag: 'schnorr', value: '11'.repeat(32) };
const NEW_KEY: SigningKey = { tag: 'schnorr', value: '22'.repeat(32) };
const NEW_VK = Uint8Array.from(
  readFileSync(hfFixturePath('twin-contract', 'compiled', 'keys', 'increment.verifier'))
) as VerifierKey;

type Providers = Ledger8ContractProviders<CoinReceiver016Contract, typeof CIRCUIT_ID>;

describe('contract maintenance through a ledger 8 artifact', () => {
  let contract: CoinReceiver016Contract;
  let keyedState: Uint8Array;
  let blankState: Uint8Array;
  let emptyState: Uint8Array;
  let ledger8LedgerParameters: Uint8Array;
  let composeMaintenanceTx: ReturnType<typeof vi.fn>;
  let composed: Uint8Array;

  // The parameters are the ones the DATING BLOCK's ledger writes, as a chain serves them: a block
  // carries its own era's parameters whatever era wrote the contract state it also carries. Only
  // the state is a ledger 8 envelope here, which is the fork crossing these tests are about.
  const rawState = (raw: Uint8Array, protocolVersion = PRE_FORK_PROTOCOL_VERSION): ContractStateAndParametersRead =>
    contractStateAndParametersRead(
      raw,
      protocolVersion,
      protocolVersion === PRE_FORK_PROTOCOL_VERSION ? ledger8LedgerParameters : LedgerParameters.initialParameters().serialize()
    );

  const providersOn = (state: Uint8Array, protocolVersion = PRE_FORK_PROTOCOL_VERSION): Providers => {
    const zkConfigProvider: ZKConfigProvider<typeof CIRCUIT_ID> = {
      getArtifactRuntimeVersion: vi.fn().mockResolvedValue('0.16.0'),
      // Declares no on-chain runtime line, which is how a pre-compactc-0.38 artifact set
      // resolves: from `runtime-version` alone.
      getArtifactOnchainRuntimeVersion: vi.fn().mockResolvedValue(undefined),
      getVerifierKeys: vi.fn(),
      getZKIR: vi.fn(),
      getProverKey: vi.fn(),
      getVerifierKey: vi.fn(),
      get: vi.fn(),
      asKeyMaterialProvider: vi.fn()
    };
    const providers: Providers = { ...createMockProviders(), zkConfigProvider };
    providers.publicDataProvider.queryLatestProtocolVersion = vi.fn().mockResolvedValue(protocolVersion);
    providers.publicDataProvider.queryContractState = vi.fn().mockResolvedValue(rawState(state, protocolVersion));
    providers.publicDataProvider.watchForTxData = vi.fn().mockResolvedValue(createMockLedger8FinalizedTxData());
    providers.privateStateProvider.getSigningKey = vi.fn().mockResolvedValue(STORED_KEY);
    providers.walletProvider.getCoinPublicKey = (): string => COIN_PUBLIC_KEY;
    providers.privateStateProvider.setSigningKey = vi.fn().mockResolvedValue(undefined);
    providers.proofProvider.proveTx = vi.fn().mockImplementation((tx: UnprovenTx) => unboundLike(tx));
    providers.walletProvider.balanceTx = vi.fn().mockImplementation((tx: UnboundTx) => finalizedLike(tx));
    providers.midnightProvider.submitTx = vi.fn().mockResolvedValue('maintenance-tx-id');
    return providers;
  };

  beforeAll(async () => {
    const module: CoinReceiver016Module = await import(
      /* @vite-ignore */ hfFixturePath('coin-receiver-016', 'compiled', 'contract', 'index.js')
    );
    contract = new module.Contract({});
    const v8 = await loadLedger8Protocol();
    ledger8LedgerParameters = v8.LedgerParameters.initialParameters().serialize();
    keyedState = readHfHexFixture('coin-receiver-016', 'state-v6-envelope.hex');
    const blank = v8.ContractState.deserialize(keyedState);
    blank.setOperation(CIRCUIT_ID, new v8.ContractOperation());
    blankState = blank.serialize();
    const empty = new v8.ContractState();
    empty.data = blank.data;
    emptyState = empty.serialize();
    composed = (await handles.v8.Unproven()).serialize();
  });

  beforeEach(() => {
    composeMaintenanceTx = vi.fn().mockResolvedValue(composed);
    engineSlot.engine = { composeMaintenanceTx };
  });

  describe('happy paths', () => {
    it('inserts a verifier key into an empty slot and answers with the ledger 8 record', async () => {
      const providers = providersOn(blankState);

      const result = await submitInsertVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID, NEW_VK);

      expect(composeMaintenanceTx).toHaveBeenCalledWith({
        contract,
        contractAddress: CONTRACT_ADDRESS,
        contractStateBytes: blankState,
        coinPublicKey: COIN_PUBLIC_KEY,
        signingKey: STORED_KEY.value,
        networkId: providers.config.networkId,
        ttl: expect.anything(),
        update: { kind: 'insert-verifier-key', circuitId: CIRCUIT_ID, verifierKey: NEW_VK }
      });
      const [proved] = vi.mocked(providers.proofProvider.proveTx).mock.calls[0] ?? [];
      expect(LedgerTransaction.isLedgerTransaction(proved)).toBe(true);
      expect(proved?.era).toBe('v8');
      expect(proved?.serialize()).toEqual(composed);
      expect(providers.publicDataProvider.watchForTxData).toHaveBeenCalledWith('maintenance-tx-id');
      expect(result).toEqual({ era: 'v8', public: createMockLedger8FinalizedTxData() });
    });

    it('inserts a verifier key for a circuit a removal took off the state', async () => {
      const providers = providersOn(emptyState);

      const result = await submitInsertVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID, NEW_VK);

      expect(composeMaintenanceTx).toHaveBeenCalledWith(expect.objectContaining({ contractStateBytes: emptyState }));
      expect(result.era).toBe('v8');
    });

    it('removes the verifier key a slot holds', async () => {
      const providers = providersOn(keyedState);

      const result = await submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID);

      expect(composeMaintenanceTx).toHaveBeenCalledWith(
        expect.objectContaining({
          contractStateBytes: keyedState,
          update: { kind: 'remove-verifier-key', circuitId: CIRCUIT_ID }
        })
      );
      expect(result).toEqual({ era: 'v8', public: createMockLedger8FinalizedTxData() });
    });

    it('replaces the authority and stores the new key only after the chain recorded it', async () => {
      const providers = providersOn(keyedState);

      const result = await submitReplaceAuthorityTx(providers, contract, CONTRACT_ADDRESS)(NEW_KEY);

      expect(composeMaintenanceTx).toHaveBeenCalledWith(
        expect.objectContaining({
          signingKey: STORED_KEY.value,
          update: { kind: 'replace-authority', newSigningKey: NEW_KEY.value }
        })
      );
      expect(providers.privateStateProvider.setSigningKey).toHaveBeenCalledWith(CONTRACT_ADDRESS, NEW_KEY);
      expect(vi.mocked(providers.privateStateProvider.setSigningKey).mock.invocationCallOrder[0]).toBeGreaterThan(
        vi.mocked(providers.publicDataProvider.watchForTxData).mock.invocationCallOrder[0]!
      );
      expect(result).toEqual({ era: 'v8', public: createMockLedger8FinalizedTxData() });
    });

    it('builds handles keyed by the circuits the artifact declares, routed through the ledger 8 pipeline', async () => {
      const providers = providersOn(keyedState);

      const circuits = createCircuitMaintenanceTxInterfaces(providers, contract, CONTRACT_ADDRESS);
      const removed = await circuits[CIRCUIT_ID].removeVerifierKey();
      const replaced = await createContractMaintenanceTxInterface(providers, contract, CONTRACT_ADDRESS).replaceAuthority(
        NEW_KEY
      );

      expect(Object.keys(circuits)).toEqual(Object.keys(contract.provableCircuits));
      expect([removed.era, replaced.era]).toEqual(['v8', 'v8']);
      expect(composeMaintenanceTx).toHaveBeenCalledTimes(2);
    });
  });

  describe('refusals before anything is composed', () => {
    it('refuses an insert into a slot that already holds a key', async () => {
      const providers = providersOn(keyedState);

      await expect(
        submitInsertVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID, NEW_VK)
      ).rejects.toThrow(/already defined for contract/);
      expect(composeMaintenanceTx).not.toHaveBeenCalled();
    });

    it('refuses a remove from a slot that holds no key', async () => {
      const providers = providersOn(blankState);

      await expect(submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID)).rejects.toThrow(
        BlankVerifierKeySlotError
      );
      expect(composeMaintenanceTx).not.toHaveBeenCalled();
    });

    it('refuses a remove for a circuit the state does not declare', async () => {
      const providers = providersOn(emptyState);

      await expect(submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID)).rejects.toThrow(
        /not found for contract/
      );
      expect(composeMaintenanceTx).not.toHaveBeenCalled();
    });

    it('refuses a circuit the artifact does not declare, before the head is read', async () => {
      const providers = providersOn(keyedState);

      await expect(
        submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, 'no_such_circuit' as typeof CIRCUIT_ID)
      ).rejects.toThrow(InvalidArgumentError);
      expect(providers.publicDataProvider.queryLatestProtocolVersion).not.toHaveBeenCalled();
    });

    it.each([
      ['insert', (providers: Providers) => submitInsertVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID, NEW_VK)],
      ['remove', (providers: Providers) => submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID)],
      ['replace authority', (providers: Providers) => submitReplaceAuthorityTx(providers, contract, CONTRACT_ADDRESS)(NEW_KEY)]
    ])('refuses a %s on a post-fork head with the recompile remediation, before the key is read', async (_name, run) => {
      const providers = providersOn(keyedState, POST_FORK_PROTOCOL_VERSION);

      const failure = await run(providers).catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(EraMismatchError);
      expect(failure).toMatchObject({ reason: 'ledger8-maintenance-on-ledger9-network', code: 'MIDNIGHT_JS_C_ERA_MISMATCH' });
      expect(providers.privateStateProvider.getSigningKey).not.toHaveBeenCalled();
      expect(composeMaintenanceTx).not.toHaveBeenCalled();
    });

    it('refuses an ecdsa replacement key before the head is read', async () => {
      const providers = providersOn(keyedState);

      await expect(
        submitReplaceAuthorityTx(providers, contract, CONTRACT_ADDRESS)({ tag: 'ecdsa', value: NEW_KEY.value })
      ).rejects.toMatchObject({ name: 'Ledger8SigningKeyError', reason: 'unusable' });
      expect(providers.publicDataProvider.queryLatestProtocolVersion).not.toHaveBeenCalled();
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    });

    it.each([
      ['nothing is stored', (): Promise<SigningKey | null> => Promise.resolve(null)],
      ['an ecdsa key is stored', (): Promise<SigningKey> => Promise.resolve({ tag: 'ecdsa', value: STORED_KEY.value })],
      ['a truncated key is stored', (): Promise<SigningKey> => Promise.resolve({ tag: 'schnorr', value: '11'.repeat(31) })]
    ])('refuses when %s', async (_case, read) => {
      const providers = providersOn(keyedState);
      providers.privateStateProvider.getSigningKey = vi.fn(read);

      await expect(submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID)).rejects.toMatchObject({
        name: 'Ledger8SigningKeyError',
        reason: 'unavailable',
        contractAddress: CONTRACT_ADDRESS
      });
      expect(composeMaintenanceTx).not.toHaveBeenCalled();
    });

    it('refuses when the store cannot be read, carrying the read failure', async () => {
      const providers = providersOn(keyedState);
      const readFailure = new Error('wrong store password');
      providers.privateStateProvider.getSigningKey = vi.fn().mockRejectedValue(readFailure);

      await expect(submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID)).rejects.toMatchObject({
        name: 'Ledger8SigningKeyError',
        reason: 'unavailable',
        cause: readFailure
      });
      expect(composeMaintenanceTx).not.toHaveBeenCalled();
    });

    it('lets a foreign key refusal through before anything is proven', async () => {
      const providers = providersOn(keyedState);
      composeMaintenanceTx.mockRejectedValue(
        new MaintenanceAuthorityMismatchError('v8', CONTRACT_ADDRESS, 'not-first-member')
      );

      await expect(submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID)).rejects.toThrow(
        MaintenanceAuthorityMismatchError
      );
      expect(providers.proofProvider.proveTx).not.toHaveBeenCalled();
    });
  });

  describe('a replacement whose outcome is unknown', () => {
    const expectStranded = async (providers: Providers, causeClass: abstract new (...args: never[]) => Error) => {
      // Act
      const failure = await submitReplaceAuthorityTx(providers, contract, CONTRACT_ADDRESS)(NEW_KEY).catch(
        (error: unknown) => error
      );

      // Assert
      expect(failure).toBeInstanceOf(Ledger8UnconfirmedError);
      expect(failure).toMatchObject({
        operation: 'replace-authority',
        contractAddress: CONTRACT_ADDRESS,
        signingKey: NEW_KEY
      });
      expect((failure as Error).cause).toBeInstanceOf(causeClass);
      expect((failure as Error).message).not.toContain(NEW_KEY.value);
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    };

    it('hands back the new key when the record cannot be read', async () => {
      // Arrange
      const providers = providersOn(keyedState);
      providers.publicDataProvider.watchForTxData = vi.fn().mockRejectedValue(new Error('subscription closed'));

      // Act & Assert
      await expectStranded(providers, Error);
    });

    it('hands back the new key when the record carries no era tag', async () => {
      // Arrange
      const providers = providersOn(keyedState);
      const { era: _version, ...untagged } = createMockLedger8FinalizedTxData();
      providers.publicDataProvider.watchForTxData = vi.fn().mockResolvedValue(untagged);

      // Act & Assert
      await expectStranded(providers, UnknownLedgerEraError);
    });

    it('hands back the new key when the record comes back from the ledger 9 era', async () => {
      // Arrange
      const providers = providersOn(keyedState);
      providers.publicDataProvider.watchForTxData = vi.fn().mockResolvedValue(createMockFinalizedTxData());

      // Act & Assert
      await expectStranded(providers, EraInvariantViolationError);
    });

    it('hands back the new key when the submission was rejected while the head crossed the fork', async () => {
      // Arrange
      const providers = providersOn(keyedState);
      providers.publicDataProvider.queryLatestProtocolVersion = vi
        .fn()
        .mockResolvedValueOnce(PRE_FORK_PROTOCOL_VERSION)
        .mockResolvedValueOnce(POST_FORK_PROTOCOL_VERSION);
      providers.midnightProvider.submitTx = vi.fn().mockRejectedValue(new Error('node refused the transaction'));

      // Act & Assert
      await expectStranded(providers, ForkCrossedDuringOperationError);
    });

    it('hands back the new key when the submission was rejected and the head could not be re-read', async () => {
      // Arrange
      const providers = providersOn(keyedState);
      providers.publicDataProvider.queryLatestProtocolVersion = vi
        .fn()
        .mockResolvedValueOnce(PRE_FORK_PROTOCOL_VERSION)
        .mockRejectedValueOnce(new Error('indexer unreachable'));
      providers.midnightProvider.submitTx = vi.fn().mockRejectedValue(new Error('node refused the transaction'));

      // Act & Assert
      await expectStranded(providers, SubmitRejectionUndiagnosedError);
    });

    it('does not claim an unknown outcome for a submission rejected on an unmoved head', async () => {
      // Arrange
      const providers = providersOn(keyedState);
      providers.midnightProvider.submitTx = vi.fn().mockRejectedValue(new Error('node refused the transaction'));

      // Act
      const failure = await submitReplaceAuthorityTx(providers, contract, CONTRACT_ADDRESS)(NEW_KEY).catch(
        (error: unknown) => error
      );

      // Assert
      expect(failure).toBeInstanceOf(ProviderFailedError);
    });

    it('does not claim an unknown outcome when proving failed and nothing was submitted', async () => {
      // Arrange
      const providers = providersOn(keyedState);
      providers.proofProvider.proveTx = vi.fn().mockRejectedValue(new Error('prover down'));

      // Act
      const failure = await submitReplaceAuthorityTx(providers, contract, CONTRACT_ADDRESS)(NEW_KEY).catch(
        (error: unknown) => error
      );

      // Assert
      expect(failure).toBeInstanceOf(ProviderFailedError);
      expect(providers.midnightProvider.submitTx).not.toHaveBeenCalled();
    });
  });

  describe('a verifier key update rejected while the head crossed the fork', () => {
    it('refuses with the maintenance remediation', async () => {
      // Arrange
      const providers = providersOn(keyedState);
      providers.publicDataProvider.queryLatestProtocolVersion = vi
        .fn()
        .mockResolvedValueOnce(PRE_FORK_PROTOCOL_VERSION)
        .mockResolvedValueOnce(POST_FORK_PROTOCOL_VERSION);
      providers.midnightProvider.submitTx = vi.fn().mockRejectedValue(new Error('node refused the transaction'));

      // Act
      const failure = await submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID).catch(
        (error: unknown) => error
      );

      // Assert
      expect(failure).toBeInstanceOf(ForkCrossedDuringOperationError);
      expect(failure).toMatchObject({ kind: 'maintenance', circuitId: CIRCUIT_ID, contractAddress: CONTRACT_ADDRESS });
    });
  });

  describe('refusals after submission', () => {
    it.each([
      [
        'an insert',
        (providers: Providers) => submitInsertVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID, NEW_VK),
        'insert-verifier-key',
        true
      ],
      [
        'a remove',
        (providers: Providers) => submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID),
        'remove-verifier-key',
        false
      ],
      [
        'a replacement',
        (providers: Providers) => submitReplaceAuthorityTx(providers, contract, CONTRACT_ADDRESS)(NEW_KEY),
        'replace-authority',
        false
      ]
    ] as const)('refuses %s the chain recorded as failed, carrying the record', async (_case, run, operation, blank) => {
      const providers = providersOn(blank ? blankState : keyedState);
      providers.publicDataProvider.watchForTxData = vi.fn().mockResolvedValue(createMockLedger8FinalizedTxData(FailFallible));

      const failure = await run(providers).catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(TxFailedError);
      expect(failure).toMatchObject({ operation, record: createMockLedger8FinalizedTxData(FailFallible) });
      expect((failure as Error).message).toContain(CONTRACT_ADDRESS);
      expect(providers.privateStateProvider.setSigningKey).not.toHaveBeenCalled();
    });

    it.each([
      ['an insert', true, (providers: Providers) => submitInsertVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID, NEW_VK)],
      ['a remove', false, (providers: Providers) => submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID)]
    ] as const)('names the circuit on %s the chain recorded as failed', async (_case, blank, run) => {
      // Arrange
      const providers = providersOn(blank ? blankState : keyedState);
      providers.publicDataProvider.watchForTxData = vi.fn().mockResolvedValue(createMockLedger8FinalizedTxData(FailFallible));

      // Act
      const failure = await run(providers).catch((error: unknown) => error);

      // Assert
      expect(failure).toBeInstanceOf(TxFailedError);
      expect(failure).toMatchObject({ circuitId: CIRCUIT_ID });
      expect((failure as Error).message).toContain(`'${CIRCUIT_ID}'`);
    });

    it('carries the new key on a FailFallible replacement', async () => {
      // Arrange
      const providers = providersOn(keyedState);
      providers.publicDataProvider.watchForTxData = vi.fn().mockResolvedValue(createMockLedger8FinalizedTxData(FailFallible));

      // Act
      const failure = await submitReplaceAuthorityTx(providers, contract, CONTRACT_ADDRESS)(NEW_KEY).catch(
        (error: unknown) => error
      );

      // Assert
      expect(failure).toBeInstanceOf(TxFailedError);
      expect(failure).toMatchObject({ contractAddress: CONTRACT_ADDRESS, signingKey: NEW_KEY });
      expect((failure as Error).message).not.toContain(NEW_KEY.value);
    });

    it('refuses a record the ledger 9 era recorded', async () => {
      const providers = providersOn(keyedState);
      providers.publicDataProvider.watchForTxData = vi.fn().mockResolvedValue(createMockFinalizedTxData());

      await expect(submitRemoveVerifierKeyTx(providers, contract, CONTRACT_ADDRESS, CIRCUIT_ID)).rejects.toThrow(
        EraInvariantViolationError
      );
    });

    it('hands back the new key when the store refuses it after a confirmed replacement', async () => {
      const providers = providersOn(keyedState);
      const storeFailure = new Error('disk full');
      providers.privateStateProvider.setSigningKey = vi.fn().mockRejectedValue(storeFailure);

      const failure = await submitReplaceAuthorityTx(providers, contract, CONTRACT_ADDRESS)(NEW_KEY).catch(
        (error: unknown) => error
      );

      expect(failure).toBeInstanceOf(Ledger8NotStoredError);
      expect(failure).toMatchObject({
        operation: 'replace-authority',
        stage: 'signing-key',
        contractAddress: CONTRACT_ADDRESS,
        signingKey: NEW_KEY,
        cause: storeFailure
      });
      expect((failure as Error).message).not.toContain(NEW_KEY.value);
    });
  });
});
