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

import { loadLedger8Protocol } from '@midnightntwrk/midnight-js-protocol';
import { InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import { type CompiledContract, type Contract, ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import {
  type ContractAddress,
  sampleSigningKey,
  type SigningKey
} from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { ContractExecutable as ContractExecutable10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-js';
import {
  type AnyProvableCircuitId,
  type ContractPrivateStates,
  type FinalizedTxRead,  type PrivateStateId,
  type PrivateStateProvider,
  type SerializedContractState,
  type VerifierKey} from '@midnightntwrk/midnight-js-types';
import {
  assertIsContractAddress,
  assertNever,
  deserializeLedger9CompactContractState,
  deserializeLedger10CompactContractState,
  toHex
} from '@midnightntwrk/midnight-js-utils';

import { type ContainerContractProviders, type Ledger9ContractProviders, type Ledger10ContractProviders } from './contract-providers';
import {
  ContractTypeError,
  EraInvariantViolationError,
  IncompleteFindContractPrivateStateConfig,
  PrivateStateNotFoundError,
  StoredSigningKeyConflictError
} from './errors';
import {
  createCircuitMaintenanceTxInterfaces,
  createContractMaintenanceTxInterface,
  type Ledger9CircuitMaintenanceTxInterfaces,
  type Ledger9ContractMaintenanceTxInterface,
  type Ledger10CircuitMaintenanceTxInterfaces,
  type Ledger10ContractMaintenanceTxInterface
} from './governance/tx-interfaces';
import { providersForArtifact } from './internal/artifact-providers';
import { type BreadcrumbSink, emitLedger8SigningKeyEntry } from './internal/breadcrumbs';
import {
  ownContractState,
  refuseUnknownEra,
  requireContractStateRead,
  requireLedger10ContractStateRead,
  requirePostForkContractStateRead,
  requireTaggedRecord,
  resolveEraRequest
} from './internal/era';
import { findLedger8Contract } from './internal/ledger8-entry';
import {
  fromStoredLedger8SigningKey,
  requireLedger8SigningKey,
  toStoredLedger8SigningKey
} from './internal/ledger8-signing-key';
import { requireDeployedContract } from './internal/required-reads';
import { createResolvedMaintenance } from './internal/resolved-maintenance';
import {
  type AnyLedger8FindDeployedContractOptions,
  type AnyLedger8FoundContract,
  type Ledger8CircuitId,
  type Ledger8Contract,
  type Ledger8ContractProviders,
  type Ledger8FindDeployedContractOptions,
  type Ledger8FoundContract,
  type Ledger8PrivateState
} from './ledger8-contract';
import {
  type ContainerCircuitCallTxInterface,  createCircuitCallTxInterface,
  createLedger8CircuitCallTxInterface,
  type Ledger9CircuitCallTxInterface} from './tx-interfaces';
import type { FoundDeployTxPublicData, Ledger9FoundDeployTxData, Ledger10FoundDeployTxData } from './tx-model';

const isSameSigningKey = (stored: SigningKey, supplied: SigningKey): boolean =>
  stored.tag === supplied.tag &&
  typeof stored.value === 'string' &&
  typeof supplied.value === 'string' &&
  stored.value.toLowerCase() === supplied.value.toLowerCase();

const signingKeySlots = new Map<string, Promise<void>>();

// Runs the key read-then-write of one address one at a time in this process. Keyed by the address,
// not the provider: two provider instances can share a store (see PrivateStatePairing).
const withSigningKeySlot = async <A>(contractAddress: ContractAddress, operation: () => Promise<A>): Promise<A> => {
  const slot = contractAddress.toLowerCase();
  const run = (signingKeySlots.get(slot) ?? Promise.resolve()).then(operation);
  const settled = run.then(
    () => undefined,
    () => undefined
  );
  signingKeySlots.set(slot, settled);
  try {
    return await run;
  } finally {
    if (signingKeySlots.get(slot) === settled) {
      signingKeySlots.delete(slot);
    }
  }
};

// One rule for every era (see PrivateStatePairing "The signing key on find"). The stored entry is
// compared as held, usable or not: on ledger 8 it may be a current-era key this path cannot read.
// Call it inside `withSigningKeySlot`.
const storeSuppliedSigningKey = async (
  privateStateProvider: Pick<PrivateStateProvider, 'getSigningKey' | 'setSigningKey'>,
  contractAddress: ContractAddress,
  signingKey: SigningKey,
  replaceStored: boolean | undefined
): Promise<void> => {
  if (replaceStored !== true) {
    const stored = await privateStateProvider.getSigningKey(contractAddress);
    if (stored) {
      if (!isSameSigningKey(stored, signingKey)) {
        throw new StoredSigningKeyConflictError(contractAddress);
      }
      return;
    }
  }
  await privateStateProvider.setSigningKey(contractAddress, signingKey);
};

const setOrGetInitialSigningKey = <C extends Contract.Any>(
  privateStateProvider: PrivateStateProvider,
  options: Ledger9FindDeployedContractOptions<C>
): Promise<SigningKey> =>
  withSigningKeySlot(options.contractAddress, async () => {
    if (options.signingKey) {
      await storeSuppliedSigningKey(
        privateStateProvider,
        options.contractAddress,
        options.signingKey,
        options.replaceStoredSigningKey
      );
      return options.signingKey;
    }
    const existingSigningKey = await privateStateProvider.getSigningKey(options.contractAddress);
    if (existingSigningKey) {
      return existingSigningKey;
    }
    const freshSigningKey = sampleSigningKey();
    await privateStateProvider.setSigningKey(options.contractAddress, freshSigningKey);
    return freshSigningKey;
  });

const queryFoundDeployTxPublicData = async (
  publicDataProvider: Ledger9ContractProviders['publicDataProvider'],
  deployRecord: FinalizedTxRead,
  contractAddress: ContractAddress
): Promise<FoundDeployTxPublicData> => {
  const deployState = requireDeployedContract(
    await publicDataProvider.queryDeployContractState(contractAddress),
    contractAddress
  );
  switch (deployRecord.era) {
    case 'v8':
      return {
        ...deployRecord,
        contractAddress,
        initialContractState: requireContractStateRead(deployState, 'queryDeployContractState')
      };
    case 'v9': {
      const stateEra: unknown = deployState?.contractState?.era;
      // eslint-disable-next-line no-restricted-syntax -- names v8 only to throw EraInvariantViolationError for it; the read below refuses every other era
      if (stateEra === 'v8') {
        throw new EraInvariantViolationError('queryDeployContractState', undefined, 'v9', 'v8', contractAddress);
      }
      return {
        ...deployRecord,
        contractAddress,
        // NOT pinned to v9: once the head crosses the ledger 10 fork the indexer serves this
        // contract's deploy state translated to v10, and refusing it would make every contract
        // deployed before the fork unfindable (#1872). The deploy RECORD stays v9 either way.
        initialContractState: requirePostForkContractStateRead(
          deployState,
          contractAddress,
          'findDeployedContract',
          'queryDeployContractState'
        )
      };
    }
    case 'v10': {
      const stateEra: unknown = deployState?.contractState?.era;
      // eslint-disable-next-line no-restricted-syntax -- names v8 only to throw EraInvariantViolationError for it; requireLedger10ContractStateRead below refuses every other era
      if (stateEra === 'v8') {
        throw new EraInvariantViolationError('queryDeployContractState', undefined, 'v10', 'v8', contractAddress);
      }
      return {
        ...deployRecord,
        contractAddress,
        initialContractState: requireLedger10ContractStateRead(
          deployState,
          contractAddress,
          'findDeployedContract',
          'queryDeployContractState'
        )
      };
    }
    default:
      return assertNever(deployRecord, 'findDeployedContract');
  }
};

// The ledger 8 signing-key rule (see KeepStatePipeline "The signing key on the attach path"). The
// supplied-key guard is `!== undefined`, not truthiness: a falsy supplied key must reach the
// refusal. Throws Ledger8SigningKeyError 'unusable' before the write, so a refused key replaces nothing.
const setOrGetLedger8SigningKey = async (
  privateStateProvider: Pick<PrivateStateProvider, 'getSigningKey' | 'setSigningKey'>,
  contractAddress: ContractAddress,
  signingKey: SigningKey | undefined,
  replaceStored: boolean | undefined,
  sink: BreadcrumbSink | undefined
): Promise<SigningKey | undefined> => {
  if (signingKey !== undefined) {
    // Through the read's own rule and re-wrapped, so a key accepted here is one a later attach reports.
    const entry = toStoredLedger8SigningKey(requireLedger8SigningKey(signingKey, contractAddress));
    await withSigningKeySlot(contractAddress, () =>
      storeSuppliedSigningKey(privateStateProvider, contractAddress, entry, replaceStored)
    );
    return entry;
  }
  let stored: SigningKey | null;
  try {
    stored = await privateStateProvider.getSigningKey(contractAddress);
  } catch {
    // Swallows only this read: nothing on the attach path consumes the key (see KeepStatePipeline).
    // The cause is deliberately not on the breadcrumb (see Breadcrumbs "Privacy").
    emitLedger8SigningKeyEntry(sink, contractAddress, 'unreadable-entry');
    return undefined;
  }
  // Truthiness rather than `=== null`: the interface answers `null` for "nothing stored", and a
  // provider that simply returns nothing answers `undefined`. Both are the same fact here.
  if (!stored) {
    return undefined;
  }
  return fromStoredLedger8SigningKey(stored, contractAddress, sink) === undefined ? undefined : stored;
};

// Structural, because both eras reach the one rule. DO NOT DROP the `& object` on any use: this
// is a weak type, and without it the current-era find stops compiling (see OverloadTyping).
interface FindContractPrivateStateConfig<PS> {
  readonly privateStateId?: PrivateStateId;
  readonly initialPrivateState?: PS;
}

// On the key's presence, not its value: see PrivateStatePairing "Presence, not value".
const hasInitialPrivateState = <PS>(
  options: FindContractPrivateStateConfig<PS> & object
): options is FindContractPrivateStateConfig<PS> & { readonly initialPrivateState: PS } =>
  'initialPrivateState' in options;

const setOrGetInitialPrivateState = async <PS>(
  privateStates: ContractPrivateStates<PrivateStateId, PS>,
  options: FindContractPrivateStateConfig<PS> & object
): Promise<PS> => {
  // The six-case rule: see PrivateStatePairing "The rule per entry point".
  if ('privateStateId' in options) {
    const { privateStateId } = options;
    // An id given as undefined is refused, not read as "no id" (see PrivateStatePairing).
    if (privateStateId === undefined || privateStateId === null) {
      throw new InvalidArgumentError(
        "'privateStateId' was given as undefined. Name a private state id, or omit the property entirely " +
          'for a contract that carries no private state.'
      );
    }
    if (hasInitialPrivateState(options)) {
      await privateStates.set(privateStateId, options.initialPrivateState);
      return options.initialPrivateState;
    }
    const currentPrivateState = await privateStates.get(privateStateId);
    if (currentPrivateState === undefined || currentPrivateState === null) {
      throw new PrivateStateNotFoundError(`No private state found at private state ID '${privateStateId}'`);
    }
    return currentPrivateState;
  }
  if (hasInitialPrivateState(options)) {
    throw new IncompleteFindContractPrivateStateConfig();
  }
  // Cast to 'PS' because if we've reached this point, the private state of
  // the contract should be 'undefined'.
  return undefined as PS;
};

/**
 * Checks that two verifier keys are equal. Does initial length check match for efficiency.
 *
 * @param a First verifier key.
 * @param b Second verifier key.
 */
export const verifierKeysEqual = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && toHex(a) === toHex(b);

interface VerifiableContractState {
  operation(circuitId: string): { readonly verifierKey?: Uint8Array } | undefined;
}

const decodeForVerification = async (contractState: SerializedContractState): Promise<VerifiableContractState> => {
  switch (contractState.era) {
    case 'v8': {
      const { ContractState: Ledger8ContractState } = await loadLedger8Protocol();
      return contractState.deserialize({ v8: { deserialize: (bytes): VerifiableContractState => Ledger8ContractState.deserialize(bytes) } });
    }
    case 'v10':
      return contractState.deserialize({
        v10: {
          deserialize: (bytes): VerifiableContractState =>
            deserializeLedger10CompactContractState(bytes, {
              caller: '@midnightntwrk/midnight-js-contracts:verifyContractState'
            })
        }
      });
    case 'v9':
      break;
    default:
      return assertNever(contractState.era, 'decodeForVerification');
  }
  return contractState.deserialize({
    v9: {
      deserialize: (bytes): VerifiableContractState =>
        deserializeLedger9CompactContractState(bytes, { caller: '@midnightntwrk/midnight-js-contracts:verifyContractState' })
    }
  });
};

/**
 * Checks that the given `contractState` contains the given `verifierKeys`.
 *
 * A circuit fails the check when the state registers no operation for it, when the registered
 * operation carries no verifier key at all, or when the deployed key differs from the local one.
 * The three are reported separately on the thrown error, because only the last one means the local
 * artifacts are at fault.
 *
 * @param verifierKeys The verifier keys the client has for the deployed contract we're checking.
 * @param contractState The (typically already deployed) contract state containing verifier keys, of
 *                      either ledger era, as a read returns it: pass `read.contractState`. A state
 *                      written by the v8 ledger loads the ledger 8 runtime to be decoded.
 * @param contractAddress The address `contractState` was read from, used to identify the contract
 *                        in the thrown error.
 *
 * @throws UnknownLedgerEraError When `contractState` names an era this build does not know.
 * @throws InvalidArgumentError When `contractState` is not a `SerializedContractState`.
 * @throws InvalidSerializedStateError When its bytes are not a contract state of its era, for example
 *                                     ledger parameters, or a state from another copy of the types
 *                                     package whose bytes carry another tag.
 * @throws SerializedStateDecodeFailedError, or the framework decoder's coded error, When the bytes
 *                                     after the tag do not decode.
 * @throws Ledger8RuntimeMissingError When a v8 state is passed and the ledger 8 runtime cannot load.
 * @throws ContractTypeError When any circuit is missing from `contractState`, has no deployed
 *                           verifier key, or has a key differing from the local one.
 */
export const verifyContractState = async (
  verifierKeys: [AnyProvableCircuitId, VerifierKey][],
  contractState: SerializedContractState,
  contractAddress?: ContractAddress
): Promise<void> => {
  const state = ownContractState(contractState);
  if (state === undefined) {
    refuseUnknownEra(contractState);
    throw new InvalidArgumentError(
      'verifyContractState was passed a contractState that is not a SerializedContractState. Pass ' +
        '`read.contractState` of a PublicDataProvider read as it is.'
    );
  }
  const decoded = await decodeForVerification(state);
  const missing: AnyProvableCircuitId[] = [];
  const keyless: AnyProvableCircuitId[] = [];
  const mismatched: AnyProvableCircuitId[] = [];
  for (const [circuitId, localVk] of verifierKeys) {
    const operation = decoded.operation(circuitId);
    if (operation === undefined) {
      missing.push(circuitId);
      continue;
    }
    // Widened on purpose. The runtime declares 'verifierKey' as a non-optional 'Uint8Array', but a
    // registered operation can carry none, so the guard below is unreachable to the type checker
    // and load-bearing at runtime.
    const deployedVk: Uint8Array | undefined = operation.verifierKey;
    if (deployedVk === undefined) {
      keyless.push(circuitId);
    } else if (!verifierKeysEqual(localVk, deployedVk)) {
      mismatched.push(circuitId);
    }
  }
  if (missing.length > 0 || keyless.length > 0 || mismatched.length > 0) {
    throw new ContractTypeError(state, { missing, keyless, mismatched }, contractAddress);
  }
};

/**
 * Base type for the configuration options for {@link findDeployedContract}.
 */
export interface Ledger9FindDeployedContractOptionsBase<C extends Contract.Any> {
  /**
   * The compiled contract to use to execute circuits.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly compiledContract: CompiledContract.CompiledContract<C, any>;
  /**
   * The address of a previously deployed contract.
   */
  readonly contractAddress: ContractAddress;
  /**
   * The signing key to use to perform contract maintenance updates. If defined, the given signing
   * key is stored for this contract address. This is useful when someone has already added the given signing
   * key to the contract maintenance authority. If a different signing key is already stored for the
   * contract address, the find is refused with `StoredSigningKeyConflictError` and the stored key is
   * kept, unless `replaceStoredSigningKey` is `true`. If undefined, and there is an existing signing key for the
   * contract address locally, the existing signing key is kept. This is useful when the contract was
   * deployed locally. If undefined, and there is not an existing signing key for the contract address
   * locally, a fresh signing key is generated and stored for the contract address locally. This is
   * useful when you want to give a signing key to someone else to add you as a maintenance authority.
   */
  readonly signingKey?: SigningKey;
  /**
   * Set to `true` to let `signingKey` replace a different signing key already stored for this
   * contract address. The replaced key cannot be recovered: a contract whose maintenance authority
   * is the replaced key can no longer be maintained from this store.
   */
  readonly replaceStoredSigningKey?: boolean;
  /**
   * The circuits to check and to call. Use it for a contract that has only some of its circuits on
   * chain, for example one that receives more verifier keys later through maintenance updates.
   *
   * When given, only these circuits must be on chain with the local verifier key, and a call through
   * `callTx` to any other circuit is refused before a proof is made. The check runs once, when the
   * contract is found: after a verifier key is inserted, replaced or removed, find the contract again.
   * Maintenance through `circuitMaintenanceTx` stays available for every circuit.
   *
   * When omitted, every circuit the compiled contract declares is checked.
   *
   * @throws InvalidArgumentError when the list is empty or names a circuit the compiled contract does
   *                              not declare.
   */
  readonly circuitIds?: readonly Contract.ProvableCircuitId<C>[];
}

/**
 * {@link findDeployedContract} configuration that names the private state ID of a
 * private state that is already stored. The stored private state is reused, not
 * overwritten.
 */
export interface Ledger9FindDeployedContractOptionsExistingPrivateState<C extends Contract.Any>
  extends Ledger9FindDeployedContractOptionsBase<C> {
  /**
   * An identifier for the private state of the contract being found.
   */
  readonly privateStateId: PrivateStateId;
}

/**
 * {@link findDeployedContract} configuration that includes an initial private
 * state to store and the private state ID at which to store it. Only used if
 * the intention is to overwrite the private state currently stored at the given
 * private state ID.
 */
export interface Ledger9FindDeployedContractOptionsStorePrivateState<C extends Contract.Any>
  extends Ledger9FindDeployedContractOptionsExistingPrivateState<C> {
  /**
   * For types of contract that make no use of private state and or witnesses that operate upon it, this
   * property may be `undefined`. Otherwise, the value provided via this property should be same initial
   * state that was used when calling {@link deployContract}.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
}

/**
 * Configuration for {@link findDeployedContract}.
 */
export type Ledger9FindDeployedContractOptions<C extends Contract.Any> =
  | Ledger9FindDeployedContractOptionsBase<C>
  | Ledger9FindDeployedContractOptionsExistingPrivateState<C>
  | Ledger9FindDeployedContractOptionsStorePrivateState<C>;

/**
 * Base type for a deployed contract that has been found on the blockchain.
 */
export interface Ledger9FoundContract<C extends Contract.Any> {
  /**
   * The pipeline that produced this result: always ledger 9 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v9';
  /**
   * The compiled contract this handle executes circuits from, exactly as the
   * caller supplied it.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly compiledContract: CompiledContract.CompiledContract<C, any>;
  /**
   * The ledger address this handle is attached to.
   */
  readonly contractAddress: ContractAddress;
  /**
   * Data for the finalized deploy transaction corresponding to this contract. The deploy record is
   * tagged with the ledger era that recorded it: narrow on `public.era` before reading `tx` or
   * `initialContractState`.
   */
  readonly deployTxData: Ledger9FoundDeployTxData<C>;
  /**
   * Interface for creating call transactions for a contract. When the contract was found with
   * `circuitIds`, a call to any other circuit rejects with {@link InvalidArgumentError}.
   */
  readonly callTx: Ledger9CircuitCallTxInterface<C>;
  /**
   * An interface for creating maintenance transactions for circuits defined in the
   * contract that was deployed.
   */
  readonly circuitMaintenanceTx: Ledger9CircuitMaintenanceTxInterfaces<C>;
  /**
   * Interface for creating maintenance transactions for the contract that was
   * deployed.
   */
  readonly contractMaintenanceTx: Ledger9ContractMaintenanceTxInterface;
}

const ledger8FindFlow = async <C extends Contract.Any>(
  providers: Ledger9ContractProviders<C>,
  options: AnyLedger8FindDeployedContractOptions
): Promise<AnyLedger8FoundContract> => {
  const found = await findLedger8Contract(providers, {
    contract: options.compiledContract,
    contractAddress: options.contractAddress,
    // EVERY circuit the artifact declares, off the ARTIFACT rather than off
    // the state -- see the attach section of `docs/keep-state-pipeline.md` for
    // what this costs and why both eras pay it by default.
    circuitIds: Object.keys(options.compiledContract.provableCircuits)
  });
  // The key first, as on the current era, so a refused key leaves the stored private state as it was.
  const signingKey = await setOrGetLedger8SigningKey(
    providers.privateStateProvider,
    options.contractAddress,
    options.signingKey,
    options.replaceStoredSigningKey,
    providers.loggerProvider
  );
  // Seeded here, after the attach and era-independently (see KeepStatePipeline "Seeding a
  // ledger 8 private state"). At the era top type: the overloads type the caller.
  const initialPrivateState = await setOrGetInitialPrivateState<Ledger8PrivateState<Ledger8Contract>>(
    providers.privateStateProvider.forContract(options.contractAddress),
    options
  );
  return {
    era: 'v8',
    compiledContract: options.compiledContract,
    contractAddress: options.contractAddress,
    deployTxData: {
      era: 'v8',
      public: {
        ...found.deployTxData,
        contractAddress: options.contractAddress,
        initialContractState: found.initialContractState
      },
      private: { signingKey, initialPrivateState }
    },
    // Built AFTER the attach has checked every declared circuit's key, so a
    // handle a caller receives is one whose circuits the chain can serve.
    callTx: createLedger8CircuitCallTxInterface(
      providers,
      options.compiledContract,
      options.contractAddress,
      options.privateStateId
    ),
    circuitMaintenanceTx: createCircuitMaintenanceTxInterfaces(providers, options.compiledContract, options.contractAddress),
    contractMaintenanceTx: createContractMaintenanceTxInterface(providers, options.compiledContract, options.contractAddress)
  };
};

const selectCircuitIds = <C extends Contract.Any>(
  requested: readonly Contract.ProvableCircuitId<C>[],
  declared: readonly Contract.ProvableCircuitId<C>[],
  contractAddress: ContractAddress
): Contract.ProvableCircuitId<C>[] => {
  const selected = [...new Set(requested)];
  if (selected.length === 0) {
    throw new InvalidArgumentError(
      `Contract at '${contractAddress}' cannot be found with an empty circuitIds: name at least one ` +
        'circuit to check, or omit circuitIds to check every circuit.'
    );
  }
  const undeclared = selected.filter((circuitId) => !declared.includes(circuitId));
  if (undeclared.length > 0) {
    throw new InvalidArgumentError(
      `Contract at '${contractAddress}' cannot be found with circuitIds the compiled contract does not ` +
        `declare: ${undeclared.join(', ')}.`
    );
  }
  return selected;
};

const refuseUncheckedCircuits = <C extends Contract.Any, Calls extends ContainerCircuitCallTxInterface<C>>(
  callTx: Calls,
  checked: readonly Contract.ProvableCircuitId<C>[]
): Calls => {
  const checkedSet = new Set<string>(checked);
  return Object.fromEntries(
    Object.entries(callTx).map(([circuitId, call]) => [
      circuitId,
      checkedSet.has(circuitId)
        ? call
        : () =>
            Promise.reject(
              new InvalidArgumentError(
                `Circuit '${circuitId}' was not checked when this contract was found. ` +
                  `Find it again with '${circuitId}' in circuitIds.`
              )
            )
    ])
  ) as Calls;
};

const ledger9FindFlow = async <C extends Contract.Any>(
  providers: Ledger9ContractProviders<C>,
  options: Ledger9FindDeployedContractOptions<C>
): Promise<Ledger9FoundContract<C>> => {
  const { compiledContract, contractAddress, circuitIds: requestedCircuitIds } = options;
  assertIsContractAddress(contractAddress);
  const declaredCircuitIds = ContractExecutable.make(compiledContract).getProvableCircuitIds();
  const checkedCircuitIds =
    requestedCircuitIds === undefined
      ? declaredCircuitIds
      : selectCircuitIds(requestedCircuitIds, declaredCircuitIds, contractAddress);

  const deployRecord = requireTaggedRecord(
    await providers.publicDataProvider.watchForDeployTxData(contractAddress),
    'watchForDeployTxData'
  );
  const deployPublicData = await queryFoundDeployTxPublicData(
    providers.publicDataProvider,
    deployRecord,
    contractAddress
  );

  // Same reason as the deploy state above: a ledger 9 contract is still findable on a ledger 10
  // head. `verifyContractState` below decodes whichever era this is with that era's own runtime.
  const currentContractState = requirePostForkContractStateRead(
    requireDeployedContract(await providers.publicDataProvider.queryContractState(contractAddress), contractAddress),
    contractAddress,
    'findDeployedContract',
    'queryContractState'
  );

  const verifierKeys = await providers.zkConfigProvider.getVerifierKeys(checkedCircuitIds);
  await verifyContractState(verifierKeys, currentContractState, contractAddress);

  const signingKey = await setOrGetInitialSigningKey(providers.privateStateProvider, options);
  const initialPrivateState = await setOrGetInitialPrivateState(
    providers.privateStateProvider.forContract(contractAddress),
    options
  );

  const callTx = createCircuitCallTxInterface(
    providers,
    compiledContract,
    contractAddress,
    'privateStateId' in options ? options.privateStateId : undefined
  );

  return {
    compiledContract,
    contractAddress,
    deployTxData: {
      era: 'v9',
      private: {
        signingKey,
        initialPrivateState
      },
      public: deployPublicData
    },
    callTx: requestedCircuitIds === undefined ? callTx : refuseUncheckedCircuits(callTx, checkedCircuitIds),
    ...createResolvedMaintenance('v9', providers, compiledContract, contractAddress)
  };
};

/**
 * Base type for the configuration options for {@link findDeployedContract}.
 */
export interface Ledger10FindDeployedContractOptionsBase<C extends Contract.Any> {
  /**
   * The compiled contract to use to execute circuits.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly compiledContract: CompiledContract.CompiledContract<C, any>;
  /**
   * The address of a previously deployed contract.
   */
  readonly contractAddress: ContractAddress;
  /**
   * The signing key to use to perform contract maintenance updates. If defined, the given signing
   * key is stored for this contract address. This is useful when someone has already added the given signing
   * key to the contract maintenance authority. If a different signing key is already stored for the
   * contract address, the find is refused with `StoredSigningKeyConflictError` and the stored key is
   * kept, unless `replaceStoredSigningKey` is `true`. If undefined, and there is an existing signing key for the
   * contract address locally, the existing signing key is kept. This is useful when the contract was
   * deployed locally. If undefined, and there is not an existing signing key for the contract address
   * locally, a fresh signing key is generated and stored for the contract address locally. This is
   * useful when you want to give a signing key to someone else to add you as a maintenance authority.
   */
  readonly signingKey?: SigningKey;
  /**
   * Set to `true` to let `signingKey` replace a different signing key already stored for this
   * contract address. The replaced key cannot be recovered: a contract whose maintenance authority
   * is the replaced key can no longer be maintained from this store.
   */
  readonly replaceStoredSigningKey?: boolean;
  /**
   * The circuits to check and to call. Use it for a contract that has only some of its circuits on
   * chain, for example one that receives more verifier keys later through maintenance updates.
   *
   * When given, only these circuits must be on chain with the local verifier key, and a call through
   * `callTx` to any other circuit is refused before a proof is made. The check runs once, when the
   * contract is found: after a verifier key is inserted, replaced or removed, find the contract again.
   * Maintenance through `circuitMaintenanceTx` stays available for every circuit.
   *
   * When omitted, every circuit the compiled contract declares is checked.
   *
   * @throws InvalidArgumentError when the list is empty or names a circuit the compiled contract does
   *                              not declare.
   */
  readonly circuitIds?: readonly Contract.ProvableCircuitId<C>[];
}
/**
 * {@link findDeployedContract} configuration that names the private state ID of a
 * private state that is already stored. The stored private state is reused, not
 * overwritten.
 */
export interface Ledger10FindDeployedContractOptionsExistingPrivateState<C extends Contract.Any>
  extends Ledger10FindDeployedContractOptionsBase<C> {
  /**
   * An identifier for the private state of the contract being found.
   */
  readonly privateStateId: PrivateStateId;
}
/**
 * {@link findDeployedContract} configuration that includes an initial private
 * state to store and the private state ID at which to store it. Only used if
 * the intention is to overwrite the private state currently stored at the given
 * private state ID.
 */
export interface Ledger10FindDeployedContractOptionsStorePrivateState<C extends Contract.Any>
  extends Ledger10FindDeployedContractOptionsExistingPrivateState<C> {
  /**
   * For types of contract that make no use of private state and or witnesses that operate upon it, this
   * property may be `undefined`. Otherwise, the value provided via this property should be same initial
   * state that was used when calling {@link deployContract}.
   */
  readonly initialPrivateState: Contract.PrivateState<C>;
}
/**
 * Configuration for {@link findDeployedContract}.
 */
export type Ledger10FindDeployedContractOptions<C extends Contract.Any> =
  | Ledger10FindDeployedContractOptionsBase<C>
  | Ledger10FindDeployedContractOptionsExistingPrivateState<C>
  | Ledger10FindDeployedContractOptionsStorePrivateState<C>;
/**
 * Base type for a deployed contract that has been found on the blockchain.
 */
export interface Ledger10FoundContract<C extends Contract.Any> {
  /**
   * The pipeline that produced this result: always ledger 10 here. Read off the compiled artifact,
   * not a transaction record (see ADR 0011).
   */
  readonly era: 'v10';
  /**
   * The compiled contract this handle executes circuits from, exactly as the
   * caller supplied it.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly compiledContract: CompiledContract.CompiledContract<C, any>;
  /**
   * The ledger address this handle is attached to.
   */
  readonly contractAddress: ContractAddress;
  /**
   * Data for the finalized deploy transaction corresponding to this contract. The deploy record is
   * tagged with the ledger era that recorded it: narrow on `public.era` before reading `tx` or
   * `initialContractState`.
   */
  readonly deployTxData: Ledger10FoundDeployTxData<C>;
  /**
   * Interface for creating call transactions for a contract. When the contract was found with
   * `circuitIds`, a call to any other circuit rejects with {@link InvalidArgumentError}.
   */
  readonly callTx: ContainerCircuitCallTxInterface<C>;
  /**
   * An interface for creating maintenance transactions for circuits defined in the
   * contract that was deployed.
   */
  readonly circuitMaintenanceTx: Ledger10CircuitMaintenanceTxInterfaces<C>;
  /**
   * Interface for creating maintenance transactions for the contract that was
   * deployed.
   */
  readonly contractMaintenanceTx: Ledger10ContractMaintenanceTxInterface;
}
const ledger10FindFlow = async <C extends Contract.Any>(
  providers: Ledger10ContractProviders<C>,
  options: Ledger10FindDeployedContractOptions<C>
): Promise<Ledger10FoundContract<C>> => {
  const { compiledContract, contractAddress, circuitIds: requestedCircuitIds } = options;
  assertIsContractAddress(contractAddress);
  const declaredCircuitIds = ContractExecutable10.make(compiledContract).getProvableCircuitIds();
  const checkedCircuitIds =
    requestedCircuitIds === undefined
      ? declaredCircuitIds
      : selectCircuitIds(requestedCircuitIds, declaredCircuitIds, contractAddress);

  const deployRecord = requireTaggedRecord(
    await providers.publicDataProvider.watchForDeployTxData(contractAddress),
    'watchForDeployTxData'
  );
  const deployPublicData = await queryFoundDeployTxPublicData(
    providers.publicDataProvider,
    deployRecord,
    contractAddress
  );

  const currentContractState = requireLedger10ContractStateRead(
    requireDeployedContract(await providers.publicDataProvider.queryContractState(contractAddress), contractAddress),
    contractAddress,
    'findDeployedContract',
    'queryContractState'
  );

  const verifierKeys = await providers.zkConfigProvider.getVerifierKeys(checkedCircuitIds);
  await verifyContractState(verifierKeys, currentContractState, contractAddress);

  const signingKey = await setOrGetInitialSigningKey(providers.privateStateProvider, options);
  const initialPrivateState = await setOrGetInitialPrivateState(
    providers.privateStateProvider.forContract(contractAddress),
    options
  );

  const callTx = createCircuitCallTxInterface(
    providers,
    compiledContract,
    contractAddress,
    'privateStateId' in options ? options.privateStateId : undefined
  );

  return {
    compiledContract,
    contractAddress,
    deployTxData: {
      era: 'v10',
      private: {
        signingKey,
        initialPrivateState
      },
      public: deployPublicData
    },
    callTx: requestedCircuitIds === undefined ? callTx : refuseUncheckedCircuits(callTx, checkedCircuitIds),
    ...createResolvedMaintenance('v10', providers, compiledContract, contractAddress)
  };
};

// Overload order is load-bearing, and every overload keeps its own TSDoc: see OverloadTyping.
/**
 * The ledger 8 overload. Accepts a contract produced by the PREVIOUS Compact toolchain, passed as
 * the raw contract instance rather than inside a `CompiledContract` container.
 *
 * Nothing is composed or submitted. It reads the network's ledger version, checks the fetched
 * state's version tag against it, and byte-matches every local verifier key against the slot the
 * chain holds, so a mismatch is caught at attach time.
 *
 * It writes locally: `initialPrivateState` with `privateStateId` is stored under that id; see
 * {@link PrivateStatePairing} for the refused combinations. The deploy record is returned
 * era-tagged, so narrow it on `era` before reading `tx`.
 *
 * @throws IncompleteFindContractPrivateStateConfig if an `initialPrivateState` is supplied with no
 *         `privateStateId` to store it under.
 * @throws InvalidArgumentError if `privateStateId` is present with an undefined value.
 * @throws PrivateStateNotFoundError if a `privateStateId` is given without `initialPrivateState`
 *         and nothing is stored under it.
 * @throws StoredSigningKeyConflictError if a `signingKey` is supplied, a different entry is stored for
 *         `contractAddress`, and `replaceStoredSigningKey` is not `true`. Nothing is stored.
 *
 * @see {@link OverloadTyping}
 */
export async function findDeployedContract<C extends Ledger8Contract>(
  providers: Ledger8ContractProviders<C, Ledger8CircuitId<C>>,
  options: Ledger8FindDeployedContractOptions<C>
): Promise<Ledger8FoundContract<C>>;

/**
 * Attaches to a deployed contract that declares no private state.
 */
export async function findDeployedContract<C extends Contract<undefined>>(
  providers: ContainerContractProviders<C, Contract.ProvableCircuitId<C>, unknown>,
  options: Ledger9FindDeployedContractOptionsBase<C>
): Promise<Ledger9FoundContract<C> | Ledger10FoundContract<C>>;

/**
 * Attaches to a deployed contract, reusing the private state already stored at `privateStateId`.
 */
export async function findDeployedContract<C extends Contract.Any>(
  providers: ContainerContractProviders<C>,
  options: Ledger9FindDeployedContractOptionsExistingPrivateState<C>
): Promise<Ledger9FoundContract<C> | Ledger10FoundContract<C>>;

/**
 * Attaches to a deployed contract, storing the given `initialPrivateState` at `privateStateId`.
 */
export async function findDeployedContract<C extends Contract.Any>(
  providers: ContainerContractProviders<C>,
  options: Ledger9FindDeployedContractOptionsStorePrivateState<C>
): Promise<Ledger9FoundContract<C> | Ledger10FoundContract<C>>;

/**
 * Creates a {@link Ledger9FoundContract} for a deployed contract. With `privateStateId`, the state
 * stored there is reported as `initialPrivateState` (see {@link PrivateStatePairing}).
 *
 * @param providers The providers used to manage transaction lifecycles.
 * @param options Configuration.
 *
 * @throws InvalidArgumentError `privateStateId` is present with an undefined value.
 * @throws PrivateStateNotFoundError `privateStateId` is named, no `initialPrivateState` is given, and
 *                                   nothing is stored under it.
 * @throws ContractNotFoundError No contract state could be found at `contractAddress`.
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` The current contract state was written by the v8
 * ledger, and these artifacts come from the current toolchain.
 * @throws EraInvariantViolationError A v9 deploy record whose deploy state the provider tags v8. The
 *                                    error names `contractAddress`.
 * @throws UnknownLedgerEraError The deploy record carries no readable era tag, or its deploy state is
 *                              not a `SerializedContractState` (a pre-5.0.0 provider).
 * @throws InvalidArgumentError `contractAddress` is malformed, or `circuitIds` is empty or names a
 *                              circuit `compiledContract` does not declare. Raised before any chain read.
 * @throws ContractTypeError One or more circuits defined on `compiledContract` (only those named in
 *                           `circuitIds`, when it is given) are undefined on the contract
 *                           state found at `contractAddress`, carry no deployed verifier key, or
 *                           have mis-matched verifier keys.
 * @throws IncompleteFindContractPrivateStateConfig If an `initialPrivateState` is given with no `privateStateId`.
 * @throws StoredSigningKeyConflictError A `signingKey` is supplied, a different key is stored for
 *                                       `contractAddress`, and `replaceStoredSigningKey` is not `true`.
 *                                       Nothing is stored.
 * @throws EraMismatchError With the reasons of the artifact era read (`'unwrapped-ledger9-contract'`,
 *         `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`), before
 *         anything is read from the chain. Only the ZK config provider is asked; any other failure
 *         of it propagates unchanged.
 */
export async function findDeployedContract<C extends Contract.Any>(
  providers: ContainerContractProviders<C>,
  options: Ledger9FindDeployedContractOptions<C> | AnyLedger8FindDeployedContractOptions
): Promise<Ledger9FoundContract<C> | Ledger10FoundContract<C> | AnyLedger8FoundContract> {
  const request = await resolveEraRequest<AnyLedger8FindDeployedContractOptions, Ledger9FindDeployedContractOptions<C>>(
    options,
    providers.zkConfigProvider
  );
  switch (request.era) {
    case 'v8':
      return ledger8FindFlow(providersForArtifact(request.era, providers), request.options);
    case 'v9':
      return ledger9FindFlow(providersForArtifact(request.era, providers), request.options);
    case 'v10':
      return ledger10FindFlow(providersForArtifact(request.era, providers), request.options);
    default:
      return assertNever(request, 'findDeployedContract');
  }
}
