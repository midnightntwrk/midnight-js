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

import { ContractExecutionError, InvalidArgumentError } from '@midnightntwrk/midnight-js-protocol/errors';
import { ContractAddress } from '@midnightntwrk/midnight-js-protocol/platform-js/effect/ContractAddress';
import { type EncPublicKey, type LedgerParameters, type ZswapChainState } from '@midnightntwrk/midnight-js-protocol/v9';
import { ContractExecutable } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { type Contract, ProvableCircuitId } from '@midnightntwrk/midnight-js-protocol/v9/compact-js/effect/Contract';
import { type CoinPublicKey, type ContractModuleProvider, type ContractState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import { type EncPublicKey as EncPublicKey10, type ZswapChainState as ZswapChainState10 } from '@midnightntwrk/midnight-js-protocol/v10';
import { ContractExecutable as ContractExecutable10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-js';
import { ProvableCircuitId as ProvableCircuitId10 } from '@midnightntwrk/midnight-js-protocol/v10/compact-js/effect/Contract';
import { type ContractModuleProvider as ContractModuleProvider10, type ContractState as ContractState10, ModuleResolutionError } from '@midnightntwrk/midnight-js-protocol/v10/compact-runtime';
import { type AnyProvableCircuitId, exitResultOrError, LedgerTransaction, makeLedger9ContractExecutableRuntime, makeLedger10ContractExecutableRuntime, type MidnightConfig, type MidnightProviders, type PrivateStateId, type PublicDataProvider, type ZKConfigProvider } from '@midnightntwrk/midnight-js-types';
import { assertDefined, assertIsContractAddress, assertNever, assertValidMidnightConfig, parseCoinPublicKeyToHex } from '@midnightntwrk/midnight-js-utils';

import type {
  Ledger9CallOptions,
  Ledger9CallOptionsProviderDataDependencies,
  Ledger9CallOptionsWithArguments,
  Ledger9CallOptionsWithPrivateState,
  Ledger9CallOptionsWithProviderDataDependencies,
  Ledger10CallOptions,
  Ledger10CallOptionsProviderDataDependencies,
  Ledger10CallOptionsWithArguments,
  Ledger10CallOptionsWithPrivateState,
  Ledger10CallOptionsWithProviderDataDependencies} from './call';
import { type Ledger9ContractProviders, type Ledger10ContractProviders } from './contract-providers';
import { EraMismatchError, IncompleteCallTxPrivateStateConfig, isEffectContractError,NetworkVersionReadFailedError } from './errors';
import { getPublicStates, getStates } from './get-states';
import { providersForArtifact } from './internal/artifact-providers';
import {
  decodeLedger9InitialStates,
  decodeLedger9PublicStates,
  decodeLedger10InitialStates,
  decodeLedger10PublicStates,
  type Ledger9ComposeTarget,
  type Ledger9ContractStates,
  type Ledger9PublicStates,
  type Ledger9StatesForCall,
  type Ledger10ContractStates,
  type Ledger10PublicStates,
  requireLedger8Contract,
  requireLedger9Contract,
  requireLedger10Contract,
  resolveEraRequest
} from './internal/era';
import {
  assertLedger8TransactionProviders,
  buildLedger8CallTx,
  buildLedger8CallTxFromStates,
  toLedger8CallEntryOptions
} from './internal/ledger8-entry';
import { ledger8ScopeOf } from './internal/ledger8-scope';
import { composeLedger9CallOntoNewerHead } from './internal/ledger9-on-newer-head';
import { assertCallPrivateStateIdNamed } from './internal/private-state-pairing';
import * as Transaction from './internal/transaction';
import {
  assertCallTxWellFormed, createUnprovenLedgerCallTx, encryptionPublicKeyResolverForZswapState,
  makeCalleeStateResolver, zswapCallsToNewCoins
} from './internal/utils';
import { checkedLedger10ModuleProvider, makeCalleeStateResolver as makeCalleeStateResolver10 } from './internal/utils/contract-state-provider10';
import {
  assertCallTxWellFormed as assertCallTxWellFormed10,
  createUnprovenLedgerCallTx as createUnprovenLedgerCallTx10
} from './internal/utils/ledger10-utils';
import {
  encryptionPublicKeyResolverForZswapState as encryptionPublicKeyResolverForZswapState10,
  zswapCallsToNewCoins as zswapCallsToNewCoins10
} from './internal/utils/zswap10-utils';
import type {
  AnyLedger8CallOptionsWithInitialStates,
  AnyLedger8CallTxOptions,
  AnyLedger8UnsubmittedCallTxData,
  Ledger8CallOptionsWithInitialStates,
  Ledger8CallTxOptions,
  Ledger8CircuitId,
  Ledger8Contract,
  Ledger8ContractProviders,
  Ledger8UnsubmittedCallTxData
} from './ledger8-contract';
import { type AnyLedger8TransactionContext, type Ledger8TransactionContext, type Ledger9TransactionContext } from './transaction';
import type { Ledger9UnsubmittedCallTxData, Ledger10UnsubmittedCallTxData } from './tx-model';

/**
 * Enables cross-contract calls during circuit execution.
 */
export interface Ledger9CrossContractConfig {
  /**
   * Resolves the states of cross-contract call targets.
   */
  readonly publicDataProvider: PublicDataProvider;
  /**
   * The block at which all contract states are read; must be the block at which the initial states
   * given to the call were read.
   */
  readonly blockHash: string;
  /**
   * Resolves a callee's address to the module implementing it. Absent when the application
   * registered none, which a circuit that actually makes a call then fails on.
   */
  readonly moduleProvider?: ContractModuleProvider;
}
export interface Ledger10CrossContractConfig {
  /**
   * Resolves the states of cross-contract call targets.
   */
  readonly publicDataProvider: PublicDataProvider;
  /**
   * The block at which all contract states are read; must be the block at which the initial states
   * given to the call were read.
   */
  readonly blockHash: string;
  /**
   * Resolves a callee's address to the module implementing it. Absent when the application
   * registered none, which a circuit that actually makes a call then fails on.
   */
  readonly moduleProvider?: ContractModuleProvider10;
}

/**
 * What a ledger 9 call needs besides its states: the circuit, its arguments, the caller's keys and
 * the network settings.
 */
type Ledger9CallRequest<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> = Ledger9CallOptionsWithArguments<C, PCK> &
  Pick<Ledger9CallOptionsProviderDataDependencies, 'coinPublicKey' | 'config'>;

type Ledger10CallRequest<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> = Ledger10CallOptionsWithArguments<C, PCK> &
  Pick<Ledger10CallOptionsProviderDataDependencies, 'coinPublicKey' | 'config'>;

// The ledger 9 composition, unchanged: `createUnprovenLedgerCallTx` builds straight from the live
// v9 call objects, which is only possible when the head is v9 too.
const sealLedger9CallTx = (
  calls: readonly ContractExecutable.ContractExecutable.ContractCall[],
  contractStateFor: (address: ContractExecutable.ContractExecutable.ContractCall['contractAddress']) => ContractState | undefined,
  chainStateFor: (address: ContractExecutable.ContractExecutable.ContractCall['contractAddress']) => ZswapChainState | undefined,
  encryptionPublicKeyResolver: ReturnType<typeof encryptionPublicKeyResolverForZswapState>,
  config: MidnightConfig,
  networkId: string,
  ledgerParameters: LedgerParameters
): LedgerTransaction<'Unproven', 'v9'> => {
  const unprovenTx = createUnprovenLedgerCallTx(calls, contractStateFor, chainStateFor, encryptionPublicKeyResolver, config);
  assertCallTxWellFormed(unprovenTx, networkId, ledgerParameters);

  return LedgerTransaction.seal('v9', 'Unproven', unprovenTx);
};

const runLedger9Call = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger9CallRequest<C, PCK>,
  { states, composeTarget, blockHash }: Ledger9StatesForCall,
  initialPrivateState: Contract.PrivateState<C> | undefined,
  walletEncryptionPublicKey: EncPublicKey,
  crossContract?: Ledger9CrossContractConfig
): Promise<Ledger9UnsubmittedCallTxData<C, PCK>> => {
  const { compiledContract, contractAddress, coinPublicKey, config } = options;
  const { contractState: initialContractState, zswapChainState: initialZswapChainState, ledgerParameters } = states;
  assertValidMidnightConfig(config, 'options.config');
  const { networkId } = config;
  assertIsContractAddress(contractAddress);
  const declaredCircuitId = ContractExecutable.make(options.compiledContract)
    .getProvableCircuitIds()
    .find((circuitId) => circuitId as unknown as PCK === options.circuitId); // eslint-disable-line no-restricted-syntax
  if (declaredCircuitId === undefined) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }

  const contractExec = ContractExecutable.make(compiledContract);
  const contractRuntime = makeLedger9ContractExecutableRuntime(zkConfigProvider, {
    coinPublicKey: options.coinPublicKey
  });
  const args = ('args' in options ? options.args : []);

  // Callee states are resolved lazily, pinned to the block the initial states were read at (see
  // CrossContractOffers "Reading the call tree from one block").
  const calleeResolver =
    crossContract === undefined
      ? undefined
      : makeCalleeStateResolver(crossContract.publicDataProvider, crossContract.blockHash);
  const baseCircuitContext = {
    address: ContractAddress(contractAddress),
    contractState: initialContractState,
    privateState: initialPrivateState,
    ledgerParameters,
    // The block reaches the VM's block context whether or not anything is called, so it is set here
    // rather than only alongside the providers.
    parentBlockHash: blockHash ?? crossContract?.blockHash
  };
  // Both providers or neither, so a missing module provider is what the failure names.
  const moduleProvider = crossContract?.moduleProvider;
  const circuitContext =
    calleeResolver === undefined || moduleProvider === undefined
      ? baseCircuitContext
      : {
          ...baseCircuitContext,
          stateProvider: calleeResolver.stateProvider,
          moduleProvider,
          parentBlockHash: calleeResolver.blockHash
        };

  const exitResult = await contractRuntime.runPromiseExit(contractExec.circuit(
    ProvableCircuitId<C>(options.circuitId as any), // eslint-disable-line @typescript-eslint/no-explicit-any, no-restricted-syntax
    circuitContext,
    ...args as any // eslint-disable-line @typescript-eslint/no-explicit-any, no-restricted-syntax
  ));

  try {
    const { result, privateState, zswapLocalState, calls, events } = exitResultOrError(exitResult);
    // The root contract call is the last entry; cross-contract callees precede it.
    const rootCall = calls[calls.length - 1];
    assertDefined(rootCall, 'Circuit execution produced no contract calls');

    // Resolves the on-chain state for any contract in the call tree: the root contract from the
    // input state, and each cross-contract callee from the state the provider resolved during
    // execution.
    const contractStateFor = (
      address: ContractExecutable.ContractExecutable.ContractCall['contractAddress']
    ): ContractState | undefined =>
      address === rootCall.contractAddress
        ? initialContractState
        : calleeResolver?.resolvedStates.get(String(address))?.contractState;

    // Same split for the Zswap chain state, which a call needs only when it spends a coin already
    // settled on chain. Each contract's view has every other contract's commitments collapsed out,
    // so a callee's spend cannot be built against the root's.
    const chainStateFor = (
      address: ContractExecutable.ContractExecutable.ContractCall['contractAddress']
    ): ZswapChainState | undefined =>
      address === rootCall.contractAddress
        ? initialZswapChainState
        : calleeResolver?.resolvedStates.get(String(address))?.zswapChainState;

    const encryptionPublicKeyResolver = encryptionPublicKeyResolverForZswapState(
      networkId,
      zswapLocalState,
      options.coinPublicKey,
      walletEncryptionPublicKey,
      options.additionalCoinEncPublicKeyMappings
    );

    // The ONE place the fork window changes a ledger 9 call, and the only branch in this function.
    // Execution above is untouched whatever the head is -- a compiled contract binds its on-chain
    // runtime at module scope, so a ledger 9 artifact yields ledger 9 objects either way -- but the
    // transaction has to be built by the ledger that will read it. A v9 head falls through to the
    // code below unchanged, byte for byte. See Ledger9OnANewerHead.
    const composeFor = (): Promise<LedgerTransaction<'Unproven', 'v9' | 'v10'>> => {
      switch (composeTarget.era) {
        case 'v9':
          return Promise.resolve(
            sealLedger9CallTx(calls, contractStateFor, chainStateFor, encryptionPublicKeyResolver, config, networkId, ledgerParameters)
          );
        case 'v10':
          return composeLedger9CallOntoNewerHead({
            calls,
            composeTarget: { ...composeTarget, era: composeTarget.era },
            contractStateFor,
            chainStateFor,
            encryptionPublicKeyResolver,
            config
          });
        default:
          return assertNever(composeTarget.era, 'runLedger9Call');
      }
    };
    const unprovenTx = await composeFor();

    return {
      era: 'v9',
      public: {
        nextContractState: rootCall.public.contractState,
        nextContractStateEncoded: rootCall.public.contractState.encode(),
        partitionedTranscript: rootCall.public.partitionedTranscript,
        publicTranscript: rootCall.public.publicTranscript,
        logEvents: events
      },
      private: {
        input: rootCall.private.input,
        output: rootCall.private.output,
        result: result as unknown as Contract.CircuitReturnType<C, PCK>, // eslint-disable-line no-restricted-syntax
        nextPrivateState: privateState,
        nextZswapLocalState: zswapLocalState,
        privateTranscriptOutputs: rootCall.private.privateTranscriptOutputs,
        unprovenTx,
        // Every call, not just the root: the offers are assembled from the whole tree, so a coin a
        // callee addresses to this wallet is genuinely created and belongs in what the caller is
        // handed. `calls` carries the root as its last entry.
        newCoins: zswapCallsToNewCoins(
          parseCoinPublicKeyToHex(coinPublicKey, networkId),
          calls.map((call) => call.private.zswapLocalState)
        )
      },
      calls
    };
  } catch (error: unknown) {
    if (!isEffectContractError(error) || error._tag !== 'ContractRuntimeError') throw error;
    // Lift the root CompactError's message over the generic "Error executing circuit". Test the
    // inherited `isCompactError` brand, not `instanceof` or `name`: every subclass must qualify.
    if (!error.cause.isCompactError) throw error;
    throw new ContractExecutionError(error.cause.message, { cause: error });
  }
};

export function createLedger9UnprovenCallTxFromInitialStates<C extends Contract<undefined>, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger9CallOptionsWithProviderDataDependencies<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey,
  crossContract?: Ledger9CrossContractConfig
): Promise<Ledger9UnsubmittedCallTxData<C, PCK>>;

export function createLedger9UnprovenCallTxFromInitialStates<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger9CallOptionsWithPrivateState<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey,
  crossContract?: Ledger9CrossContractConfig
): Promise<Ledger9UnsubmittedCallTxData<C, PCK>>;

/**
 * Calls a circuit using the provided initial `states` and creates an unbalanced,
 * unproven, unsubmitted, call transaction.
 *
 * @param zkConfigProvider Serves the circuit's ZK artifacts.
 * @param options Configuration.
 * @param walletEncryptionPublicKey The calling wallet's encryption public key.
 * @param crossContract Enables cross-contract calls; required for circuits that make them.
 * @returns Data produced by the circuit call and an unproven transaction assembled from the call result.
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a ledger 8 contract, and
 *         `'ledger8-artifacts-in-ledger9-container'` for a ledger 9 container whose artifacts declare
 *         ledger 8, before anything else.
 * @throws InvalidArgumentError If a state is not a serialized state, a provider read mixes eras,
 *         or a running state from `getCurrentStates()` is paired with the wrong contract, block,
 *         ledger parameters or Zswap chain state.
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` If the v8 ledger wrote
 *         the contract state.
 * @throws UnknownLedgerEraError If a state names an era this build does not know.
 * @throws InvalidSerializedStateError If a state's bytes are not of its kind and era.
 * @throws SerializedStateDecodeFailedError, or the framework decoder's coded error, If the bytes after
 *         a tag do not decode.
 * @throws ConfigurationError If `options.config` is missing; InvalidArgumentError if its `networkId` is
 *         not a non-empty string without surrounding whitespace, or `ttlSeconds` is not a positive
 *         whole number that fits a `Date` (see ADR 0016).
 * @throws TxNotWellFormedError If the ledger refuses the call's transaction; nothing is proven.
 *
 * @remarks
 * The returned {@link Ledger9UnsubmittedCallTxData} is privacy-sensitive; see that type.
 */
export async function createLedger9UnprovenCallTxFromInitialStates<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger9CallOptions<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey,
  crossContract?: Ledger9CrossContractConfig
): Promise<Ledger9UnsubmittedCallTxData<C, PCK>> {
  await requireLedger9Contract(options.compiledContract, zkConfigProvider, 'createLedger9UnprovenCallTxFromInitialStates');
  const initial = await decodeLedger9InitialStates(
    options,
    options.contractAddress,
    'createLedger9UnprovenCallTxFromInitialStates'
  );
  if (initial.blockHash !== undefined && crossContract !== undefined && crossContract.blockHash !== initial.blockHash) {
    throw new InvalidArgumentError('crossContract.blockHash must match the block of the getCurrentStates() snapshot.');
  }
  const initialPrivateState = 'initialPrivateState' in options ? options.initialPrivateState : undefined;
  return runLedger9Call(zkConfigProvider, options, initial, initialPrivateState, walletEncryptionPublicKey, crossContract);
}


/**
 * Base type for configuration for a call transaction; identical to {@link Ledger9CallOptionsWithArguments}.
 */
export type Ledger9CallTxOptionsBase<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> = Ledger9CallOptionsWithArguments<C, PCK>;

/**
 * Call transaction options with the private state ID to use to store the new private
 * state resulting from the circuit call. Since a private state should already be
 * stored at the given private state ID, we don't need an 'initialPrivateState' like
 * in {@link Ledger9DeployTxOptionsWithPrivateState}.
 */
export type Ledger9CallTxOptionsWithPrivateStateId<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> = Ledger9CallTxOptionsBase<
  C,
  PCK
> & {
  /**
   * The identifier for the private state of the contract.
   */
  readonly privateStateId: PrivateStateId;
};

/**
 * Call transaction configuration.
 */
export type Ledger9CallTxOptions<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  | Ledger9CallTxOptionsBase<C, PCK>
  | Ledger9CallTxOptionsWithPrivateStateId<C, PCK>;

const createCallRequest = <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  callTxOptions: Ledger9CallTxOptions<C, PCK>,
  coinPublicKey: CoinPublicKey,
  config: MidnightConfig
): Ledger9CallRequest<C, PCK> => {
  const request = {
    additionalCoinEncPublicKeyMappings: callTxOptions.additionalCoinEncPublicKeyMappings,
    compiledContract: callTxOptions.compiledContract,
    contractAddress: callTxOptions.contractAddress,
    circuitId: callTxOptions.circuitId,
    ...('args' in callTxOptions ? { args: callTxOptions.args } : {}),
    coinPublicKey,
    config
  };
  return request as Ledger9CallRequest<C, PCK>;
};

/**
 * Reads the current latest block and returns its hash, which pins the chain snapshot a call
 * transaction is built against.
 */
const pinLatestBlockHash = async (publicDataProvider: PublicDataProvider): Promise<string> => {
  const latestBlock = await publicDataProvider.queryBlock();
  if (latestBlock === undefined || latestBlock === null) {
    throw new NetworkVersionReadFailedError('Failed to fetch the latest block from the public data provider');
  }
  return latestBlock.hash;
};

// The state read owns the block pin. On a cache miss it pins the scope to the current latest block
// and reads the states as of it; on a scoped-transaction cache hit it returns the cached states and
// the block the scope was first read at. Either way the returned `blockHash` is the block the
// returned states correspond to, so callers pin `parentBlockHash` and cross-contract callee reads
// to a block coherent with the root states — including across cache hits, which previously paired
// cached states with a freshly-queried latest block.
const getContractStates = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9UnprovenCallTxProvidersWithPrivateState<C>,
  options: Ledger9CallTxOptionsWithPrivateStateId<C, PCK>,
  transactionContext?: Ledger9TransactionContext<C, PCK>
): Promise<{
  readonly states: Ledger9ContractStates<Contract.PrivateState<C>>;
  readonly composeTarget: Ledger9ComposeTarget;
  readonly blockHash: string;
}> => {
  const identity = { contractAddress: options.contractAddress, privateStateId: options.privateStateId };
  const cache = Transaction.scopeStateCacheOf(transactionContext);
  const cached = cache?.[Transaction.GetCurrentStatesForIdentity](identity);
  if (cached) {
    return {
      states: cached.states as Ledger9ContractStates<Contract.PrivateState<C>>,
      composeTarget: cached.composeTarget,
      blockHash: cached.blockHash
    };
  }
  const blockHash = await pinLatestBlockHash(providers.publicDataProvider);
  const { privateState, ...publicStates } = await getStates(
    providers.publicDataProvider,
    providers.privateStateProvider,
    options.contractAddress,
    options.privateStateId,
    blockHash
  );
  const decoded = await decodeLedger9PublicStates(publicStates, options.contractAddress, 'createUnprovenCallTx');
  const states = { ...decoded.states, privateState };
  cache?.[Transaction.CacheStates](states, decoded.composeTarget, publicStates, identity, blockHash);
  return { states, composeTarget: decoded.composeTarget, blockHash };
};

const getContractPublicStates = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: UnprovenCallTxProvidersBase,
  options: Ledger9CallTxOptionsBase<C, PCK>,
  transactionContext?: Ledger9TransactionContext<C, PCK>
): Promise<{
  readonly states: Ledger9PublicStates;
  readonly composeTarget: Ledger9ComposeTarget;
  readonly blockHash: string;
}> => {
  const identity = { contractAddress: options.contractAddress };
  const cache = Transaction.scopeStateCacheOf(transactionContext);
  const cached = cache?.[Transaction.GetCurrentStatesForIdentity](identity);
  if (cached) {
    return { states: cached.states, composeTarget: cached.composeTarget, blockHash: cached.blockHash };
  }
  const blockHash = await pinLatestBlockHash(providers.publicDataProvider);
  const read = await getPublicStates(providers.publicDataProvider, options.contractAddress, blockHash);
  const { states, composeTarget } = await decodeLedger9PublicStates(read, options.contractAddress, 'createUnprovenCallTx');
  cache?.[Transaction.CacheStates]({ ...states, privateState: undefined }, composeTarget, read, identity, blockHash);
  return { states, composeTarget, blockHash };
};

/**
 * The minimum set of providers needed to create a call transaction, the ZK
 * artifact provider and a wallet. By defining this type, users can choose to
 * omit a private state provider if they're creating a call transaction for a
 * contract with no private state.
 */
export type UnprovenCallTxProvidersBase = Pick<
  MidnightProviders,
  'zkConfigProvider' | 'publicDataProvider' | 'walletProvider' | 'contractModuleProvider' | 'config'
>;

/**
 * Same providers as {@link UnprovenCallTxProvidersBase} with an additional private
 * state provider to store the new private state resulting from the circuit call -
 * only used when creating a call transaction for a contract with a private state.
 */
export type Ledger9UnprovenCallTxProvidersWithPrivateState<C extends Contract.Any> = UnprovenCallTxProvidersBase &
  Pick<Ledger9ContractProviders<C>, 'privateStateProvider'>;

/**
 * Providers needed to create a call transaction.
 */
export type Ledger10CallTxOptionsBase<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> = Ledger10CallOptionsWithArguments<C, PCK>;

/**
 * Call transaction options with the private state ID to use to store the new private
 * state resulting from the circuit call. Since a private state should already be
 * stored at the given private state ID, we don't need an 'initialPrivateState' like
 * in {@link Ledger10DeployTxOptionsWithPrivateState}.
 */
export type Ledger10CallTxOptionsWithPrivateStateId<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> = Ledger10CallTxOptionsBase<
  C,
  PCK
> & {
  /**
   * The identifier for the private state of the contract.
   */
  readonly privateStateId: PrivateStateId;
};

/**
 * Call transaction configuration.
 */
export type Ledger10CallTxOptions<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>> =
  | Ledger10CallTxOptionsBase<C, PCK>
  | Ledger10CallTxOptionsWithPrivateStateId<C, PCK>;






/**
 * {@link UnprovenCallTxProvidersBase} for ledger 10. Separate because `contractModuleProvider`
 * resolves a cross-contract callee to a module of the era's own runtime.
 */
export type Ledger10UnprovenCallTxProvidersBase = Pick<
  MidnightProviders<AnyProvableCircuitId, PrivateStateId, unknown, ContractModuleProvider10>,
  'zkConfigProvider' | 'publicDataProvider' | 'walletProvider' | 'contractModuleProvider' | 'config'
>;

/**
 * Same providers as {@link Ledger10UnprovenCallTxProvidersBase} with an additional private
 * state provider to store the new private state resulting from the circuit call -
 * only used when creating a call transaction for a contract with a private state.
 */
export type Ledger10UnprovenCallTxProvidersWithPrivateState<C extends Contract.Any> = Ledger10UnprovenCallTxProvidersBase &
  Pick<Ledger10ContractProviders<C>, 'privateStateProvider'>;

/**
 * Providers needed to create a ledger 10 call transaction.
 */
export type Ledger10UnprovenCallTxProviders<C extends Contract.Any> =
  | Ledger10UnprovenCallTxProvidersBase
  | Ledger10UnprovenCallTxProvidersWithPrivateState<C>;

/**
 * Providers needed to create a call transaction.
 */
export type UnprovenCallTxProviders<C extends Contract.Any> =
  | UnprovenCallTxProvidersBase
  | Ledger9UnprovenCallTxProvidersWithPrivateState<C>;


export async function createLedger9UnprovenCallTx<C extends Contract<undefined>, PCK extends Contract.ProvableCircuitId<C>>(
  providers: UnprovenCallTxProvidersBase,
  options: Ledger9CallTxOptionsBase<C, PCK>,
  transactionContext?: Ledger9TransactionContext<C, PCK>
): Promise<Ledger9UnsubmittedCallTxData<C, PCK>>;

export async function createLedger9UnprovenCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9UnprovenCallTxProvidersWithPrivateState<C>,
  options: Ledger9CallTxOptionsWithPrivateStateId<C, PCK>,
  transactionContext?: Ledger9TransactionContext<C, PCK>
): Promise<Ledger9UnsubmittedCallTxData<C, PCK>>;

/**
 * Calls a circuit using states fetched from the public data provider and private state
 * provider, then creates an unbalanced, unproven, unsubmitted, call transaction.
 *
 * @param providers The providers to use to create the call transaction.
 * @param options Configuration.
 * @param transactionContext Optional scoped transaction context to participate in an
 *        existing transaction scope.
 *
 * @returns A promise that contains all data produced by the circuit call and an unproven
 *          transaction assembled from the call result.
 *
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a ledger 8 contract, and
 *         `'ledger8-artifacts-in-ledger9-container'` for a ledger 9 container whose artifacts declare
 *         ledger 8, before anything else.
 * @throws EraMismatchError with reason `'ledger9-artifact-on-ledger8-network'` for a ledger 8 scope.
 * @throws InvalidArgumentError If `transactionContext` was not made by `withContractScopedTransaction`.
 * @throws IncompleteCallTxPrivateStateConfig If a `privateStateId` was given but a `privateStateProvider`
 *                                           was not.
 * @throws InvalidArgumentError If `privateStateId` is present but `undefined` or `null`.
 * @throws ConfigurationError If `providers.config` is missing; InvalidArgumentError if its `networkId` is
 *         not a non-empty string without surrounding whitespace, or `ttlSeconds` is not a positive
 *         whole number that fits a `Date` (see ADR 0016).
 * @throws TxNotWellFormedError If the ledger refuses the call's transaction; nothing is proven.
 *
 * @remarks
 * The returned {@link Ledger9UnsubmittedCallTxData} is privacy-sensitive; see that type.
 */
export async function createLedger9UnprovenCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: UnprovenCallTxProviders<C>,
  options: Ledger9CallTxOptions<C, PCK>,
  transactionContext?: Ledger9TransactionContext<C, PCK>
): Promise<Ledger9UnsubmittedCallTxData<C, PCK>> {
  await requireLedger9Contract(options.compiledContract, providers.zkConfigProvider, 'createLedger9UnprovenCallTx');
  const scope = Transaction.ledger9ScopeOf<C, PCK>(transactionContext, options.circuitId, 'createLedger9UnprovenCallTx');
  assertValidMidnightConfig(providers.config);
  assertIsContractAddress(options.contractAddress);
  const declaredCircuitId = ContractExecutable.make(options.compiledContract)
    .getProvableCircuitIds()
    .find((a) => a as unknown as PCK === options.circuitId); // eslint-disable-line no-restricted-syntax
  if (declaredCircuitId === undefined) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }

  const hasPrivateStateProvider = 'privateStateProvider' in providers;
  const hasPrivateStateId = 'privateStateId' in options;

  if (hasPrivateStateId && !hasPrivateStateProvider) {
    throw new IncompleteCallTxPrivateStateConfig();
  }
  if (hasPrivateStateId) {
    assertCallPrivateStateIdNamed(options.privateStateId);
  }

  // The whole transaction is read from one coherent chain snapshot: the state read pins the block
  // (the current latest block on a fresh read, or the scope's original block on a cache hit) and
  // returns it, and that same block is used for `parentBlockHash` and cross-contract callee reads.
  if (hasPrivateStateId && hasPrivateStateProvider) {
    const initial = await getContractStates(providers, options, scope);
    return runLedger9Call(
      providers.zkConfigProvider,
      createCallRequest(
        options,
        parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId),
        providers.config
      ),
      initial,
      initial.states.privateState,
      providers.walletProvider.getEncryptionPublicKey(),
      { publicDataProvider: providers.publicDataProvider, blockHash: initial.blockHash, moduleProvider: providers.contractModuleProvider }
    );
  }

  const initial = await getContractPublicStates(providers, options, scope);
  return runLedger9Call(
    providers.zkConfigProvider,
    createCallRequest(
      options,
      parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId),
      providers.config
    ),
    initial,
    undefined,
    providers.walletProvider.getEncryptionPublicKey(),
    { publicDataProvider: providers.publicDataProvider, blockHash: initial.blockHash, moduleProvider: providers.contractModuleProvider }
  );
}

export async function createLedger8UnprovenCallTx<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  providers: Ledger8ContractProviders<C, PCK>,
  options: Ledger8CallTxOptions<C, PCK>,
  transactionContext?: Ledger8TransactionContext<C, PCK>
): Promise<Ledger8UnsubmittedCallTxData<C, PCK>>;

/**
 * Calls a ledger 8 circuit against the network's contract state and the stored private state, and
 * creates an unproven call transaction. Proves, submits and stores nothing.
 *
 * Given a ledger 8 scope, it runs against the scope's last states and is not added to the scope
 * (see ADR 0025). Before the fork the result is a ledger 8 transaction, after it a ledger 9 one
 * that keeps the ledger 8 verifier keys: read `result.private.unprovenTx.era`, submit with `submitTx`
 * or `submitTxAsync`, and store `result.private.nextPrivateState` yourself once it is final.
 *
 * @param providers The providers to use. `privateStateProvider`, when given, is pointed at
 *        `options.contractAddress`; its state is read only with `options.privateStateId`.
 * @param options Configuration.
 * @param transactionContext Optional ledger 8 scope to build the call in.
 * @returns All data produced by the circuit call and the unproven transaction.
 *
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a contract whose artifacts
 *         do not declare ledger 8, before anything else.
 * @throws EraMismatchError with reason `'ledger8-call-in-scope'` for a ledger 9 scope.
 * @throws InvalidArgumentError For a `transactionContext` that is not this package's ledger 8 scope.
 * @throws ScopedTransactionIdentityMismatchError If the scope holds a call of another contract or
 *         private state.
 * @throws InvalidArgumentError If the contract address is malformed, the artifact declares no such
 *         circuit, or `providers.config` is invalid, or `privateStateId` is present but `undefined` or
 *         `null`; ConfigurationError if `providers.config` is missing.
 * @throws ProviderEraUnsupportedError If a transaction provider does not serve the network's ledger era.
 * @throws IncompleteCallTxPrivateStateConfig If a `privateStateId` is given without a `privateStateProvider`.
 * @throws PrivateStateNotFoundError If nothing is stored under `privateStateId`.
 * @throws Ledger8CallUnsupportedError If the circuit spends a coin the contract already holds, or pays
 *         a recipient whose encryption key is unknown.
 * @remarks The returned {@link Ledger8UnsubmittedCallTxData} is privacy-sensitive; see that type.
 */
export async function createLedger8UnprovenCallTx(
  providers: Ledger8ContractProviders<Ledger8Contract, Ledger8CircuitId<Ledger8Contract>>,
  options: AnyLedger8CallTxOptions,
  transactionContext?: AnyLedger8TransactionContext
): Promise<AnyLedger8UnsubmittedCallTxData> {
  await requireLedger8Contract(options.compiledContract, providers.zkConfigProvider, 'createLedger8UnprovenCallTx');
  const scope = ledger8ScopeOf(options.circuitId, transactionContext, 'createLedger8UnprovenCallTx');
  return (await buildLedger8CallTx(providers, toLedger8CallEntryOptions(options), scope)).data;
}


export function createLedger8UnprovenCallTxFromInitialStates<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger8CallOptionsWithInitialStates<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey
): Promise<Ledger8UnsubmittedCallTxData<C, PCK>>;

/**
 * Calls a circuit of a ledger 8 contract against states the caller read itself, then creates an
 * unproven, unsubmitted call transaction. Reads neither the network head nor the contract state, and
 * stores nothing; the ZK config provider is still read for the contract's artifacts.
 *
 * `options.head` decides the ledger: `'v8'` builds a ledger 8 transaction, `'v9'` a ledger 9 one
 * that keeps the ledger 8 verifier keys. After the fork the state is a ledger 9 one; pass the states
 * as a read returns them.
 *
 * @param zkConfigProvider The source of the circuit's verifier key and of the artifact era.
 * @param options Configuration, including the states to run against.
 * @param walletEncryptionPublicKey The calling wallet's encryption key.
 *
 * @returns All data produced by the circuit call and the unproven transaction.
 *
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a contract whose artifacts
 *         do not declare ledger 8, before anything else.
 * @throws InvalidArgumentError If the contract address is malformed, the artifact declares no such
 *         circuit, `options.config` is invalid, a state is not a serialized state, or the contract
 *         state was written by a later ledger than `options.head`; ConfigurationError if
 *         `options.config` is missing.
 * @throws UnknownLedgerEraError If `options.head`, or the era a state names, is not a ledger era.
 * @throws InvalidSerializedStateError If a state's bytes do not carry the kind and era it names.
 * @throws PublicStatesEraMismatchError If the ledger parameters were written by another ledger than
 *         `options.head`.
 * @throws Ledger8CallUnsupportedError If the circuit spends a coin the contract already holds, or pays
 *         a recipient whose encryption key is unknown.
 * @remarks The returned {@link Ledger8UnsubmittedCallTxData} is privacy-sensitive; see that type.
 */
export async function createLedger8UnprovenCallTxFromInitialStates(
  zkConfigProvider: ZKConfigProvider<string>,
  options: AnyLedger8CallOptionsWithInitialStates,
  walletEncryptionPublicKey: EncPublicKey
): Promise<AnyLedger8UnsubmittedCallTxData> {
  await requireLedger8Contract(options.compiledContract, zkConfigProvider, 'createLedger8UnprovenCallTxFromInitialStates');
  return buildLedger8CallTxFromStates(zkConfigProvider, options, walletEncryptionPublicKey);
}

const runLedger10Call = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger10CallRequest<C, PCK>,
  states: Ledger10PublicStates,
  initialPrivateState: Contract.PrivateState<C> | undefined,
  walletEncryptionPublicKey: EncPublicKey10,
  crossContract?: Ledger10CrossContractConfig
): Promise<Ledger10UnsubmittedCallTxData<C, PCK>> => {
  const { compiledContract, contractAddress, coinPublicKey, config } = options;
  const { contractState: initialContractState, zswapChainState: initialZswapChainState, ledgerParameters } = states;
  assertValidMidnightConfig(config, 'options.config');
  const { networkId } = config;
  assertIsContractAddress(contractAddress);
  const declaredCircuitId = ContractExecutable10.make(options.compiledContract)
    .getProvableCircuitIds()
    .find((circuitId) => circuitId as unknown as PCK === options.circuitId); // eslint-disable-line no-restricted-syntax
  if (declaredCircuitId === undefined) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }

  const contractExec = ContractExecutable10.make(compiledContract);
  const contractRuntime = makeLedger10ContractExecutableRuntime(zkConfigProvider, {
    coinPublicKey: options.coinPublicKey
  });
  const args = ('args' in options ? options.args : []);

  // Callee states are resolved lazily, pinned to the block the initial states were read at (see
  // CrossContractOffers "Reading the call tree from one block").
  const calleeResolver =
    crossContract === undefined
      ? undefined
      : makeCalleeStateResolver10(crossContract.publicDataProvider, crossContract.blockHash);
  const baseCircuitContext = {
    address: ContractAddress(contractAddress),
    contractState: initialContractState,
    privateState: initialPrivateState,
    ledgerParameters,
    // The block reaches the VM's block context whether or not anything is called, so it is set here
    // rather than only alongside the providers.
    parentBlockHash: crossContract?.blockHash
  };
  // Both providers or neither, so a missing module provider is what the failure names.
  const moduleProvider = crossContract?.moduleProvider;
  const circuitContext =
    calleeResolver === undefined || moduleProvider === undefined
      ? baseCircuitContext
      : {
          ...baseCircuitContext,
          stateProvider: calleeResolver.stateProvider,
          moduleProvider: checkedLedger10ModuleProvider(moduleProvider, calleeResolver.resolvedStates),
          parentBlockHash: calleeResolver.blockHash
        };

  const exitResult = await contractRuntime.runPromiseExit(contractExec.circuit(
    ProvableCircuitId10<C>(options.circuitId as any), // eslint-disable-line @typescript-eslint/no-explicit-any, no-restricted-syntax
    circuitContext,
    ...args as any // eslint-disable-line @typescript-eslint/no-explicit-any, no-restricted-syntax
  ));

  try {
    const { result, privateState, zswapLocalState, calls, events } = exitResultOrError(exitResult);
    // The root contract call is the last entry; cross-contract callees precede it.
    const rootCall = calls[calls.length - 1];
    assertDefined(rootCall, 'Circuit execution produced no contract calls');

    // Resolves the on-chain state for any contract in the call tree: the root contract from the
    // input state, and each cross-contract callee from the state the provider resolved during
    // execution.
    const contractStateFor = (
      address: ContractExecutable10.ContractExecutable.ContractCall['contractAddress']
    ): ContractState10 | undefined =>
      address === rootCall.contractAddress
        ? initialContractState
        : calleeResolver?.resolvedStates.get(String(address))?.contractState;

    // Same split for the Zswap chain state, which a call needs only when it spends a coin already
    // settled on chain. Each contract's view has every other contract's commitments collapsed out,
    // so a callee's spend cannot be built against the root's.
    const chainStateFor = (
      address: ContractExecutable10.ContractExecutable.ContractCall['contractAddress']
    ): ZswapChainState10 | undefined =>
      address === rootCall.contractAddress
        ? initialZswapChainState
        : calleeResolver?.resolvedStates.get(String(address))?.zswapChainState;

    const unprovenTx = createUnprovenLedgerCallTx10(
      calls,
      contractStateFor,
      chainStateFor,
      encryptionPublicKeyResolverForZswapState10(
        networkId,
        zswapLocalState,
        options.coinPublicKey,
        walletEncryptionPublicKey,
        options.additionalCoinEncPublicKeyMappings
      ),
      config
    );
    assertCallTxWellFormed10(unprovenTx, networkId, ledgerParameters);

    return {
      era: 'v10',
      public: {
        nextContractState: rootCall.public.contractState,
        nextContractStateEncoded: rootCall.public.contractState.encode(),
        partitionedTranscript: rootCall.public.partitionedTranscript,
        publicTranscript: rootCall.public.publicTranscript,
        logEvents: events
      },
      private: {
        input: rootCall.private.input,
        output: rootCall.private.output,
        result: result as unknown as Contract.CircuitReturnType<C, PCK>, // eslint-disable-line no-restricted-syntax
        nextPrivateState: privateState,
        nextZswapLocalState: zswapLocalState,
        privateTranscriptOutputs: rootCall.private.privateTranscriptOutputs,
        unprovenTx: LedgerTransaction.seal('v10', 'Unproven', unprovenTx),
        // Every call, not just the root: the offers are assembled from the whole tree, so a coin a
        // callee addresses to this wallet is genuinely created and belongs in what the caller is
        // handed. `calls` carries the root as its last entry.
        newCoins: zswapCallsToNewCoins10(
          parseCoinPublicKeyToHex(coinPublicKey, networkId),
          calls.map((call) => call.private.zswapLocalState)
        )
      },
      calls
    };
  } catch (error: unknown) {
    if (!isEffectContractError(error) || error._tag !== 'ContractRuntimeError') throw error;
    // Compact wraps rejected module thunks. Keep the address and reason on the public error.
    if (ModuleResolutionError.is(error.cause) && error.cause.failure.kind === 'ModuleLoadRejected' &&
        error.cause.failure.cause instanceof EraMismatchError) {
      throw error.cause.failure.cause;
    }
    // Lift the root CompactError's message over the generic "Error executing circuit". Test the
    // inherited `isCompactError` brand, not `instanceof` or `name`: every subclass must qualify.
    if (!error.cause.isCompactError) throw error;
    throw new ContractExecutionError(error.cause.message, { cause: error });
  }
};

/**
 * Builds an unproven call transaction from the supplied public states.
 *
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export function createLedger10UnprovenCallTxFromInitialStates<C extends Contract<undefined>, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger10CallOptionsWithProviderDataDependencies<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey10,
  crossContract?: Ledger10CrossContractConfig
): Promise<Ledger10UnsubmittedCallTxData<C, PCK>>;

/**
 * Builds an unproven call transaction from the supplied public and private states.
 *
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export function createLedger10UnprovenCallTxFromInitialStates<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger10CallOptionsWithPrivateState<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey10,
  crossContract?: Ledger10CrossContractConfig
): Promise<Ledger10UnsubmittedCallTxData<C, PCK>>;

/**
 * Calls a circuit using the provided initial `states` and creates an unbalanced,
 * unproven, unsubmitted, call transaction.
 *
 * @param zkConfigProvider Serves the circuit's ZK artifacts.
 * @param options Configuration.
 * @param walletEncryptionPublicKey The calling wallet's encryption public key.
 * @param crossContract Enables cross-contract calls; required for circuits that make them.
 * @returns Data produced by the circuit call and an unproven transaction assembled from the call result.
 * @throws EraMismatchError with reason `'contract-era-unsupported'` for a contract of another era,
 *         or `'ledger8-artifacts-in-ledger9-container'` when a compiled contract declares ledger 8.
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 * @throws InvalidArgumentError If a state is not a serialized state, or the ledger parameters or the
 *         zswap chain state were not written by the v10 ledger.
 * @throws EraMismatchError with reason `'ledger8-contract-state-unsupported'` for ledger 8 contract
 *         state or `'older-contract-state-unsupported'` for ledger 9 contract state.
 * @throws UnknownLedgerEraError If a state names an era this build does not know.
 * @throws InvalidSerializedStateError If a state's bytes are not of its kind and era.
 * @throws SerializedStateDecodeFailedError, or the framework decoder's coded error, If the bytes after
 *         a tag do not decode.
 * @throws ConfigurationError If `options.config` is missing; InvalidArgumentError if its `networkId` is
 *         not a non-empty string without surrounding whitespace, or `ttlSeconds` is not a positive
 *         whole number that fits a `Date` (see ADR 0016).
 * @throws TxNotWellFormedError If the ledger refuses the call's transaction; nothing is proven.
 *
 * @remarks
 * The returned {@link Ledger10UnsubmittedCallTxData} is privacy-sensitive; see that type.
 */
export async function createLedger10UnprovenCallTxFromInitialStates<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger10CallOptions<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey10,
  crossContract?: Ledger10CrossContractConfig
): Promise<Ledger10UnsubmittedCallTxData<C, PCK>> {
  await requireLedger10Contract(options.compiledContract, zkConfigProvider, 'createLedger10UnprovenCallTxFromInitialStates');
  const states = decodeLedger10InitialStates(options, options.contractAddress, 'createLedger10UnprovenCallTxFromInitialStates');
  const initialPrivateState = 'initialPrivateState' in options ? options.initialPrivateState : undefined;
  return runLedger10Call(zkConfigProvider, options, states, initialPrivateState, walletEncryptionPublicKey, crossContract);
}

const createLedger10CallRequest = <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  callTxOptions: Ledger10CallTxOptions<C, PCK>,
  coinPublicKey: CoinPublicKey,
  config: MidnightConfig
): Ledger10CallRequest<C, PCK> => {
  const request = {
    additionalCoinEncPublicKeyMappings: callTxOptions.additionalCoinEncPublicKeyMappings,
    compiledContract: callTxOptions.compiledContract,
    contractAddress: callTxOptions.contractAddress,
    circuitId: callTxOptions.circuitId,
    ...('args' in callTxOptions ? { args: callTxOptions.args } : {}),
    coinPublicKey,
    config
  };
  return request as Ledger10CallRequest<C, PCK>;
};

// Ledger 10 reads the chain fresh on every call: there is no scoped-transaction machinery for it
// yet, so there is no scope cache to consult and no pinned block to reuse. The block is still
// pinned per call, which is what keeps one call's states, `parentBlockHash` and cross-contract
// callee reads on a single coherent snapshot.
const getLedger10ContractStates = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger10UnprovenCallTxProvidersWithPrivateState<C>,
  options: Ledger10CallTxOptionsWithPrivateStateId<C, PCK>
): Promise<{ readonly states: Ledger10ContractStates<Contract.PrivateState<C>>; readonly blockHash: string }> => {
  const blockHash = await pinLatestBlockHash(providers.publicDataProvider);
  const { privateState, ...publicStates } = await getStates(
    providers.publicDataProvider,
    providers.privateStateProvider,
    options.contractAddress,
    options.privateStateId,
    blockHash
  );
  return {
    states: { ...decodeLedger10PublicStates(publicStates, options.contractAddress, 'createUnprovenCallTx'), privateState },
    blockHash
  };
};

/** {@link getLedger10ContractStates} for a contract that carries no private state. */
const getLedger10ContractPublicStates = async <C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger10UnprovenCallTxProvidersBase,
  options: Ledger10CallTxOptionsBase<C, PCK>
): Promise<{ readonly states: Ledger10PublicStates; readonly blockHash: string }> => {
  const blockHash = await pinLatestBlockHash(providers.publicDataProvider);
  const read = await getPublicStates(providers.publicDataProvider, options.contractAddress, blockHash);
  return { states: decodeLedger10PublicStates(read, options.contractAddress, 'createUnprovenCallTx'), blockHash };
};

/**
 * Builds an unproven ledger 10 call transaction, reading the caller and callees at the same block.
 *
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export async function createLedger10UnprovenCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger10UnprovenCallTxProviders<C>,
  options: Ledger10CallTxOptions<C, PCK>,
): Promise<Ledger10UnsubmittedCallTxData<C, PCK>> {
  await requireLedger10Contract(options.compiledContract, providers.zkConfigProvider, 'createLedger10UnprovenCallTx');
  assertValidMidnightConfig(providers.config);
  assertIsContractAddress(options.contractAddress);
  const declaredCircuitId = ContractExecutable10.make(options.compiledContract)
    .getProvableCircuitIds()
    .find((a) => a as unknown as PCK === options.circuitId); // eslint-disable-line no-restricted-syntax
  if (declaredCircuitId === undefined) {
    throw new InvalidArgumentError(`Circuit '${options.circuitId}' is undefined`);
  }

  const hasPrivateStateProvider = 'privateStateProvider' in providers;
  const hasPrivateStateId = 'privateStateId' in options;

  if (hasPrivateStateId && !hasPrivateStateProvider) {
    throw new IncompleteCallTxPrivateStateConfig();
  }
  if (hasPrivateStateId) {
    assertCallPrivateStateIdNamed(options.privateStateId);
  }

  if (hasPrivateStateId && hasPrivateStateProvider) {
    const { states, blockHash } = await getLedger10ContractStates(providers, options);
    return runLedger10Call(
      providers.zkConfigProvider,
      createLedger10CallRequest(
        options,
        parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId),
        providers.config
      ),
      states,
      states.privateState,
      providers.walletProvider.getEncryptionPublicKey(),
      { publicDataProvider: providers.publicDataProvider, blockHash, moduleProvider: providers.contractModuleProvider }
    );
  }

  const { states, blockHash } = await getLedger10ContractPublicStates(providers, options);
  return runLedger10Call(
    providers.zkConfigProvider,
    createLedger10CallRequest(
      options,
      parseCoinPublicKeyToHex(providers.walletProvider.getCoinPublicKey(), providers.config.networkId),
      providers.config
    ),
    states,
    undefined,
    providers.walletProvider.getEncryptionPublicKey(),
    { publicDataProvider: providers.publicDataProvider, blockHash, moduleProvider: providers.contractModuleProvider }
  );
}

export function createUnprovenCallTxFromInitialStates<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger8CallOptionsWithInitialStates<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey
): Promise<Ledger8UnsubmittedCallTxData<C, PCK>>;

/**
 * Builds an unproven call transaction from the supplied public states.
 *
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export function createUnprovenCallTxFromInitialStates<C extends Contract<undefined>, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger9CallOptionsWithProviderDataDependencies<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey,
  crossContract?: Ledger9CrossContractConfig | Ledger10CrossContractConfig
): Promise<Ledger9UnsubmittedCallTxData<C, PCK> | Ledger10UnsubmittedCallTxData<C, PCK>>;

/**
 * Builds an unproven call transaction from the supplied public and private states.
 *
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export function createUnprovenCallTxFromInitialStates<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger9CallOptionsWithPrivateState<C, PCK>,
  walletEncryptionPublicKey: EncPublicKey,
  crossContract?: Ledger9CrossContractConfig | Ledger10CrossContractConfig
): Promise<Ledger9UnsubmittedCallTxData<C, PCK> | Ledger10UnsubmittedCallTxData<C, PCK>>;

/**
 * Creates an unproven call transaction from the supplied initial states using the contract's artifact era.
 * See {@link createLedger8UnprovenCallTxFromInitialStates}, {@link createLedger9UnprovenCallTxFromInitialStates}
 * and {@link createLedger10UnprovenCallTxFromInitialStates} for the parameters and privacy-sensitive result.
 *
 * @throws EraMismatchError with the reasons of the artifact era read: `'unwrapped-ledger9-contract'`,
 *         `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`. Any other failure
 *         of the ZK config provider propagates unchanged.
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 * @throws InvalidArgumentError If `crossContract` is given for a ledger 8 contract.
 */
export async function createUnprovenCallTxFromInitialStates<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  zkConfigProvider: ZKConfigProvider<string>,
  options: Ledger9CallOptions<C, PCK> | AnyLedger8CallOptionsWithInitialStates,
  walletEncryptionPublicKey: EncPublicKey,
  crossContract?: Ledger9CrossContractConfig | Ledger10CrossContractConfig
): Promise<Ledger9UnsubmittedCallTxData<C, PCK> | Ledger10UnsubmittedCallTxData<C, PCK> | AnyLedger8UnsubmittedCallTxData> {
  const request = await resolveEraRequest<AnyLedger8CallOptionsWithInitialStates, Ledger9CallOptions<C, PCK>>(
    options,
    zkConfigProvider
  );
  switch (request.era) {
    case 'v9':
      return createLedger9UnprovenCallTxFromInitialStates(
        zkConfigProvider, request.options, walletEncryptionPublicKey, providersForArtifact(request.era, crossContract)
      );
    case 'v10':
      return createLedger10UnprovenCallTxFromInitialStates(
        zkConfigProvider, request.options, walletEncryptionPublicKey, providersForArtifact(request.era, crossContract)
      );
    case 'v8':
      if (crossContract !== undefined) {
        throw new InvalidArgumentError(
          'createUnprovenCallTxFromInitialStates was passed a crossContract config for a ledger 8 contract. A ' +
            'ledger 8 contract makes no cross-contract calls; omit the argument.'
        );
      }
      return buildLedger8CallTxFromStates(zkConfigProvider, request.options, walletEncryptionPublicKey);
    default:
      return assertNever(request, 'createUnprovenCallTxFromInitialStates');
  }
}

export async function createUnprovenCallTx<C extends Ledger8Contract, PCK extends Ledger8CircuitId<C>>(
  providers: Ledger8ContractProviders<C, PCK>,
  options: Ledger8CallTxOptions<C, PCK>,
  transactionContext?: Ledger8TransactionContext<C, PCK>
): Promise<Ledger8UnsubmittedCallTxData<C, PCK>>;

/**
 * Builds an unproven call transaction for a contract without private state.
 *
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export async function createUnprovenCallTx<C extends Contract<undefined>, PCK extends Contract.ProvableCircuitId<C>>(
  providers: UnprovenCallTxProvidersBase | Ledger10UnprovenCallTxProvidersBase,
  options: Ledger9CallTxOptionsBase<C, PCK>,
  transactionContext?: Ledger9TransactionContext<C, PCK>
): Promise<Ledger9UnsubmittedCallTxData<C, PCK> | Ledger10UnsubmittedCallTxData<C, PCK>>;

/**
 * Builds an unproven call transaction using the named private state.
 *
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export async function createUnprovenCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: Ledger9UnprovenCallTxProvidersWithPrivateState<C> | Ledger10UnprovenCallTxProvidersWithPrivateState<C>,
  options: Ledger9CallTxOptionsWithPrivateStateId<C, PCK>,
  transactionContext?: Ledger9TransactionContext<C, PCK>
): Promise<Ledger9UnsubmittedCallTxData<C, PCK> | Ledger10UnsubmittedCallTxData<C, PCK>>;

/**
 * Creates an unproven call transaction using the contract's artifact era. See {@link createLedger8UnprovenCallTx},
 * {@link createLedger9UnprovenCallTx} and {@link createLedger10UnprovenCallTx} for the parameters and
 * privacy-sensitive result.
 *
 * @throws EraMismatchError with reason `'ledger8-call-in-scope'` for a ledger 8 contract called with a
 *         ledger 9 transaction context: after the hard fork a ledger 8 call cannot join a scoped transaction.
 * @throws EraMismatchError with reason `'ledger9-artifact-on-ledger8-network'` for a ledger 9 contract called
 *         with a ledger 8 transaction context.
 * @throws InvalidArgumentError for a ledger 8 contract given without `publicDataProvider`,
 *         `proofProvider` or `midnightProvider`, before the network is read.
 *
 * @throws EraMismatchError with the reasons of the artifact era read: `'unwrapped-ledger9-contract'`,
 *         `'unrecognised-contract-shape'`, `'artifact-era-undeclared'`, `'provider-cannot-declare-era'`,
 *         `'unknown-artifact-runtime-version'`, `'ledger8-artifacts-in-ledger9-container'`. Any other failure
 *         of the ZK config provider propagates unchanged.
 * @throws EraMismatchError with reason `'incompatible-callee-module'` if a module cannot read the
 *         callee's ledger 10 state. `contractAddress` identifies the callee.
 */
export async function createUnprovenCallTx<C extends Contract.Any, PCK extends Contract.ProvableCircuitId<C>>(
  providers: UnprovenCallTxProviders<C> | Ledger10UnprovenCallTxProviders<C>,
  options: Ledger9CallTxOptions<C, PCK> | AnyLedger8CallTxOptions,
  transactionContext?: Ledger9TransactionContext<C, PCK> | AnyLedger8TransactionContext
): Promise<Ledger9UnsubmittedCallTxData<C, PCK> | Ledger10UnsubmittedCallTxData<C, PCK> | AnyLedger8UnsubmittedCallTxData> {
  const request = await resolveEraRequest<AnyLedger8CallTxOptions, Ledger9CallTxOptions<C, PCK>>(
    options,
    providers.zkConfigProvider
  );
  switch (request.era) {
    case 'v9':
      return createLedger9UnprovenCallTx(
        providersForArtifact(request.era, providers),
        request.options,
        Transaction.ledger9ScopeOf<C, PCK>(transactionContext, request.options.circuitId, 'createUnprovenCallTx')
      );
    case 'v10': {
      // No scoped-transaction machinery for ledger 10 yet: a scope context handed in here is
      // refused by name rather than silently ignored, which would submit the call on its own.
      if (transactionContext !== undefined) {
        throw new InvalidArgumentError(
          'createUnprovenCallTx was given a transaction context for a ledger 10 contract. Scoped ' +
            'transactions are not available on ledger 10 yet; call without a scope.'
        );
      }
      return createLedger10UnprovenCallTx(
        providersForArtifact(request.era, providers),
        request.options
      );
    }
    case 'v8': {
      const scope = ledger8ScopeOf(request.options.circuitId, transactionContext, 'createUnprovenCallTx');
      assertLedger8TransactionProviders(providers, 'createUnprovenCallTx');
      return (await buildLedger8CallTx(providers, toLedger8CallEntryOptions(request.options), scope)).data;
    }
    default:
      return assertNever(request, 'createUnprovenCallTx');
  }
}
