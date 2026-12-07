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

import type { ContractAddress,SigningKey } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';

/**
 * A type representing an ID used to store a contract's private state.
 */
export type PrivateStateId = string;

/**
 * Represents the exported private state data structure.
 * All metadata is included in the encrypted payload to prevent tampering.
 */
export interface PrivateStateExport {
  /**
   * Format identifier. Must be 'midnight-private-state-export'.
   */
  readonly format: 'midnight-private-state-export';

  /**
   * Encrypted payload containing version, metadata, and serialized private states.
   * Format: base64-encoded AES-256-GCM encrypted JSON.
   */
  readonly encryptedPayload: string;

  /**
   * Salt used for key derivation (hex-encoded, 32 bytes / 64 characters).
   * Required for decryption with the export password.
   */
  readonly salt: string;
}

/**
 * Maximum number of states that can be exported/imported.
 * This limit prevents memory exhaustion attacks.
 */
export const MAX_EXPORT_STATES = 10000;

/**
 * Options for exporting private states.
 */
export interface ExportPrivateStatesOptions {
  /**
   * Password used to encrypt the export. It must pass the implementation's password policy
   * (in the level provider, `validatePassword`: at least 16 characters, among other rules).
   * If not provided, uses the storage password.
   */
  readonly password?: string;

  /**
   * Maximum number of states to export.
   * Defaults to MAX_EXPORT_STATES (10000).
   * Set to a lower value to limit memory usage.
   */
  readonly maxStates?: number;
}

/**
 * Options for importing private states.
 */
export interface ImportPrivateStatesOptions {
  /**
   * Password used to decrypt the import.
   * Must match the password used during export.
   * If not provided, uses the storage password.
   */
  readonly password?: string;

  /**
   * How to handle conflicts when a private state ID already exists.
   * - 'skip': Keep existing state, ignore imported state
   * - 'overwrite': Replace existing state with imported state
   * - 'error': Throw an error if any conflict is detected
   * Default: 'error'
   */
  readonly conflictStrategy?: 'skip' | 'overwrite' | 'error';

  /**
   * Maximum number of states to import.
   * Defaults to MAX_EXPORT_STATES (10000).
   * Set to a lower value to limit memory usage.
   */
  readonly maxStates?: number;
}

/**
 * Result of an import operation.
 */
export interface ImportPrivateStatesResult {
  /**
   * Number of states successfully imported.
   */
  readonly imported: number;

  /**
   * Number of states skipped due to conflicts (when conflictStrategy is 'skip').
   */
  readonly skipped: number;

  /**
   * Number of states that overwrote existing states (when conflictStrategy is 'overwrite').
   */
  readonly overwritten: number;
}

/**
 * Represents the exported signing key data structure.
 * All metadata is included in the encrypted payload to prevent tampering.
 */
export interface SigningKeyExport {
  /**
   * Format identifier. Must be 'midnight-signing-key-export'.
   */
  readonly format: 'midnight-signing-key-export';

  /**
   * Encrypted payload containing version, metadata, and signing keys.
   * Format: base64-encoded AES-256-GCM encrypted JSON.
   */
  readonly encryptedPayload: string;

  /**
   * Salt used for key derivation (hex-encoded, 32 bytes / 64 characters).
   * Required for decryption with the export password.
   */
  readonly salt: string;
}

/**
 * Maximum number of signing keys that can be exported/imported.
 * This limit prevents memory exhaustion attacks.
 */
export const MAX_EXPORT_SIGNING_KEYS = 10000;

/**
 * Options for exporting signing keys.
 */
export interface ExportSigningKeysOptions {
  /**
   * Password used to encrypt the export. It must pass the implementation's password policy
   * (in the level provider, `validatePassword`: at least 16 characters, among other rules).
   * If not provided, uses the storage password.
   */
  readonly password?: string;

  /**
   * Maximum number of keys to export.
   * Defaults to MAX_EXPORT_SIGNING_KEYS (10000).
   * Set to a lower value to limit memory usage.
   */
  readonly maxKeys?: number;
}

/**
 * Options for importing signing keys.
 */
export interface ImportSigningKeysOptions {
  /**
   * Password used to decrypt the import.
   * Must match the password used during export.
   * If not provided, uses the storage password.
   */
  readonly password?: string;

  /**
   * How to handle conflicts when a signing key already exists for an address.
   * - 'skip': Keep existing key, ignore imported key
   * - 'overwrite': Replace existing key with imported key
   * - 'error': Throw an error if any conflict is detected
   * Default: 'error'
   */
  readonly conflictStrategy?: 'skip' | 'overwrite' | 'error';

  /**
   * Maximum number of keys to import.
   * Defaults to MAX_EXPORT_SIGNING_KEYS (10000).
   * Set to a lower value to limit memory usage.
   */
  readonly maxKeys?: number;
}

/**
 * Result of a signing key import operation.
 */
export interface ImportSigningKeysResult {
  /**
   * Number of keys successfully imported.
   */
  readonly imported: number;

  /**
   * Number of keys skipped due to conflicts (when conflictStrategy is 'skip').
   */
  readonly skipped: number;

  /**
   * Number of keys that overwrote existing keys (when conflictStrategy is 'overwrite').
   */
  readonly overwritten: number;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * The private states of one contract, reached through
 * {@link PrivateStateProvider.forContract}.
 *
 * The contract address is fixed when the view is created, so views for different
 * contracts never interfere, even when their operations run concurrently.
 *
 * @typeParam PSI - Parameter indicating the private state ID, sometimes a union of string literals.
 * @typeParam PS - Parameter indicating the private state type stored, sometimes a union of private state types.
 */
export interface ContractPrivateStates<PSI extends PrivateStateId = PrivateStateId, PS = any> {
  /**
   * The address of the contract this view reaches, in lower case.
   */
  readonly contractAddress: ContractAddress;

  /**
   * Store the given private state at the given private state ID.
   *
   * Private state must be plain data — objects, arrays and the common built-in
   * value types. Functions, symbols and class instances are not stored, because a
   * dropped member would otherwise surface much later as a missing field during
   * witness evaluation. Which built-ins survive depends on how an implementation
   * serializes, so each documents its own set.
   *
   * @param privateStateId The private state identifier.
   * @param state The private state to store.
   *
   * @throws {PrivateStateSerializationError} If the state holds something that
   *         cannot be stored. Nothing is written when it does. An implementation
   *         that keeps state in memory by reference preserves every member and so
   *         does not raise it — though such a state may still lose those members
   *         when it is exported.
   */
  set(privateStateId: PSI, state: PS): Promise<void>;

  /**
   * Retrieve the private state at the given private state ID.
   *
   * @param privateStateId The private state identifier.
   * @returns The stored private state, or `null` when the key is absent or the stored value is
   *   `undefined`; the two are not told apart (store a sentinel if it matters).
   *
   * @throws If the password from the password provider fails the password policy; it is checked
   *   on every call, not cached.
   * @throws If the password does not match the store, even when nothing is stored, or if
   *   decryption fails (for example a salt mismatch, an unsupported encryption version, an
   *   authentication tag mismatch, a parse error or a missing crypto backend). A decryption
   *   failure is thrown, never turned into `null`.
   * @throws Store I/O errors, unchanged; redact paths and OS metadata before showing them to users.
   *
   * @remarks
   * An implementation may migrate a legacy or unencrypted entry on read, so a read can write: on
   * read-only or quota-exhausted storage, `get` may reject with an I/O error even when the value is
   * present and decryptable.
   */
  get(privateStateId: PSI): Promise<PS | null>;

  /**
   * Remove the value at the given private state ID.
   *
   * @param privateStateId The private state identifier.
   * @throws If the password does not match the store. Nothing is removed then.
   */
  remove(privateStateId: PSI): Promise<void>;

  /**
   * Remove all private states of this contract. Other contracts are not touched.
   *
   * @throws If the password does not match the store. Nothing is removed then.
   */
  clear(): Promise<void>;

  /**
   * Export this contract's private states as an encrypted JSON-serializable structure.
   *
   * Signing keys are not exported.
   *
   * @param options Export options including optional custom password and state limit.
   * @returns A JSON-serializable export structure that can be saved or transmitted.
   * @throws {PrivateStateExportError} If no states exist to export, the state
   *   limit is exceeded, or a caller-supplied `options.password` does not
   *   satisfy the password policy.
   * @throws If the password returned by the configured password provider
   *   does not satisfy the password policy (validation runs on every invocation).
   * @throws If reading existing entries fails for any of the reasons listed
   *   on {@link ContractPrivateStates.get} (wrong password, decryption
   *   failure, store I/O).
   */
  exportPrivateStates(options?: ExportPrivateStatesOptions): Promise<PrivateStateExport>;

  /**
   * Import private states from a previously exported structure into this contract.
   *
   * An export does not record the contract it came from: the states are written
   * into the contract of this view, whichever contract exported them.
   *
   * @param exportData The export data structure to import.
   * @param options Import options including password, conflict strategy, and state limit.
   * @returns Result indicating how many states were imported/skipped/overwritten.
   * @throws {ExportDecryptionError} If decryption fails (wrong password or corrupted data).
   * @throws {InvalidExportFormatError} If the export format is invalid or unsupported.
   * @throws {ImportConflictError} If conflictStrategy is 'error' and conflicts exist.
   * @throws {ImportPasswordValidationError} If a caller-supplied `options.password`
   *   does not satisfy the password policy. The failed check is on `passwordError`.
   * @throws If reading or writing the underlying store fails for any of the
   *   reasons listed on {@link ContractPrivateStates.get} or
   *   {@link ContractPrivateStates.set}.
   */
  importPrivateStates(
    exportData: PrivateStateExport,
    options?: ImportPrivateStatesOptions
  ): Promise<ImportPrivateStatesResult>;
}

/**
 * Interface for a typed key-valued store containing contract private states and
 * contract signing keys.
 *
 * Private states are reached per contract, through {@link PrivateStateProvider.forContract}.
 * Every method compares contract addresses in lower case.
 *
 * @typeParam PSI - Parameter indicating the private state ID, sometimes a union of string literals.
 * @typeParam PS - Parameter indicating the private state type stored, sometimes a union of private state types.
 */
export interface PrivateStateProvider<PSI extends PrivateStateId = PrivateStateId, PS = any> {
  /**
   * Return the private states of the contract at the given address.
   *
   * The view is cheap to create and holds no I/O resources. The address is
   * compared in lower case, so `'AB…'` and `'ab…'` reach the same states.
   *
   * @param contractAddress The address of the contract whose private states the view reaches.
   * @returns A view whose operations always use `contractAddress`.
   * @throws {InvalidArgumentError} If `contractAddress` is not a valid contract address.
   */
  forContract(contractAddress: ContractAddress): ContractPrivateStates<PSI, PS>;

  /**
   * Remove the private states of every contract in this provider's storage.
   * Signing keys are not touched; see {@link PrivateStateProvider.clearSigningKeys}.
   *
   * @throws If the password does not match the store. Nothing is removed then.
   */
  clearAll(): Promise<void>;

  /**
   * Store the given signing key at the given address.
   *
   * @param address The address of the contract having the given signing key.
   * @param signingKey The signing key to store.
   * @throws {InvalidArgumentError} If `address` is not a valid contract address.
   */
  setSigningKey(address: ContractAddress, signingKey: SigningKey): Promise<void>;

  /**
   * Retrieve the signing key for a contract.
   *
   * @param address The address of the contract for which to get the signing key.
   * @returns The stored signing key, or `null` when none is stored or the stored value is
   *   `undefined`; treat both as "no usable value".
   *
   * @throws {InvalidArgumentError} If `address` is not a valid contract address.
   * @throws Everything {@link ContractPrivateStates.get} throws, for the same reasons: a password
   *   that fails the policy (checked on every call), a password that does not match the store, a
   *   decryption failure (never turned into `null`), and store I/O errors (redact before showing).
   *
   * @remarks
   * Like `get`, a read can migrate a legacy entry and so write: on read-only storage it may reject
   * with an I/O error even when the key is present and decryptable.
   */
  getSigningKey(address: ContractAddress): Promise<SigningKey | null>;

  /**
   * Remove the signing key for a contract.
   *
   * @param address The address of the contract for which to delete the signing key.
   * @throws {InvalidArgumentError} If `address` is not a valid contract address.
   * @throws If the password does not match the store. Nothing is removed then.
   */
  removeSigningKey(address: ContractAddress): Promise<void>;

  /**
   * Remove all contract signing keys.
   *
   * @throws If the password does not match the store. Nothing is removed then.
   */
  clearSigningKeys(): Promise<void>;

  /**
   * Export all signing keys as an encrypted JSON-serializable structure.
   *
   * @param options Export options including optional custom password and key limit.
   * @returns A JSON-serializable export structure that can be saved or transmitted.
   * @throws {SigningKeyExportError} If no keys exist to export, the key limit
   *   is exceeded, or a caller-supplied `options.password` does not satisfy
   *   the password policy.
   * @throws If the password returned by the configured password provider
   *   does not satisfy the password policy (validation runs on every invocation).
   * @throws If reading existing entries fails for any of the reasons listed
   *   on {@link PrivateStateProvider.getSigningKey}.
   */
  exportSigningKeys(options?: ExportSigningKeysOptions): Promise<SigningKeyExport>;

  /**
   * Import signing keys from a previously exported structure.
   *
   * @param exportData The export data structure to import.
   * @param options Import options including password, conflict strategy, and key limit.
   * @returns Result indicating how many keys were imported/skipped/overwritten.
   * @throws {ExportDecryptionError} If decryption fails (wrong password or corrupted data).
   * @throws {InvalidExportFormatError} If the export format is invalid or unsupported, or it
   *   holds an address that is not a valid contract address. Nothing is imported then.
   * @throws {ImportConflictError} If conflictStrategy is 'error' and conflicts exist.
   * @throws {ImportPasswordValidationError} If a caller-supplied `options.password`
   *   does not satisfy the password policy. The failed check is on `passwordError`.
   * @throws If reading or writing the underlying store fails for any of the
   *   reasons listed on {@link PrivateStateProvider.getSigningKey} or
   *   {@link PrivateStateProvider.setSigningKey}.
   */
  importSigningKeys(
    exportData: SigningKeyExport,
    options?: ImportSigningKeysOptions
  ): Promise<ImportSigningKeysResult>;
}
