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

import { COMMON_ERROR_CODES, PROTOCOL_ERROR_CODES } from '@midnightntwrk/midnight-js-protocol/errors';
import type { TransactionStage } from '@midnightntwrk/midnight-js-protocol/transaction';
import { LEDGER_TRANSACTION_TAGS, type LedgerEra } from '@midnightntwrk/midnight-js-protocol/version';
import { describe, expect, it, vi } from 'vitest';

import {
  InvalidTransactionHandleError,
  PROVIDER_ERROR_CODES,
  ProviderEraUnsupportedError,
  type TransactionMethod
} from '../errors';
import { LedgerTransaction } from '../ledger-transaction';
import { createMidnightProviderFromHandlers } from '../midnight-provider';
import { createProofProviderFromHandlers } from '../proof-provider';
import { createWalletProviderFromHandlers } from '../wallet-provider';
import { handles, ledgerTransactions } from './ledger-transaction-fixtures';

const coinPublicKey = 'coin-pk';
const encryptionPublicKey = 'enc-pk';

const keyReaders = {
  getCoinPublicKey: () => coinPublicKey,
  getEncryptionPublicKey: () => encryptionPublicKey
};

const revokedProxy = (): object => {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  return proxy;
};

const revokedFunctionProxy = (): object => {
  const { proxy, revoke } = Proxy.revocable(() => undefined, {});
  revoke();
  return proxy;
};

const rejectionOf = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => undefined,
    (error: unknown) => error
  );

interface BuiltProvider {
  readonly supportedEras: readonly LedgerEra[];
  readonly send: (era: LedgerEra) => Promise<unknown>;
  readonly sendValue: (value: unknown) => Promise<unknown>;
}

interface FactoryCase {
  readonly method: TransactionMethod;
  readonly inputStage: TransactionStage;
  readonly wrongStage: TransactionStage;
  readonly answerStage: TransactionStage | undefined;
  readonly answer: (era: LedgerEra) => Promise<unknown>;
  readonly otherHandlers: object;
  readonly create: (handlers: unknown) => BuiltProvider;
}

const factories: readonly FactoryCase[] = [
  {
    method: 'proveTx',
    inputStage: 'Unproven',
    wrongStage: 'Unbound',
    answerStage: 'Unbound',
    answer: (era) => ledgerTransactions[era].Unbound(),
    otherHandlers: {},
    create: (handlers) => {
      // @ts-expect-error the cases below pass handlers the types rule out
      const provider = createProofProviderFromHandlers(handlers);
      return {
        supportedEras: provider.supportedEras,
        send: async (era) => provider.proveTx(await handles[era].Unproven()),
        // @ts-expect-error the cases below pass values that are not unproven handles
        sendValue: (value) => provider.proveTx(value)
      };
    }
  },
  {
    method: 'balanceTx',
    inputStage: 'Unbound',
    wrongStage: 'Finalized',
    answerStage: 'Finalized',
    answer: (era) => ledgerTransactions[era].Finalized(),
    otherHandlers: keyReaders,
    create: (handlers) => {
      // @ts-expect-error the cases below pass handlers the types rule out
      const provider = createWalletProviderFromHandlers(handlers);
      return {
        supportedEras: provider.supportedEras,
        send: async (era) => provider.balanceTx(await handles[era].Unbound()),
        // @ts-expect-error the cases below pass values that are not unbound handles
        sendValue: (value) => provider.balanceTx(value)
      };
    }
  },
  {
    method: 'submitTx',
    inputStage: 'Finalized',
    wrongStage: 'Unbound',
    answerStage: undefined,
    answer: (era) => Promise.resolve(`${era}-tx-id`),
    otherHandlers: {},
    create: (handlers) => {
      // @ts-expect-error the cases below pass handlers the types rule out
      const provider = createMidnightProviderFromHandlers(handlers);
      return {
        supportedEras: provider.supportedEras,
        send: async (era) => provider.submitTx(await handles[era].Finalized()),
        // @ts-expect-error the cases below pass values that are not finalized handles
        sendValue: (value) => provider.submitTx(value)
      };
    }
  }
];

const handleAt = (era: LedgerEra, stage: TransactionStage): Promise<LedgerTransaction<TransactionStage>> =>
  Promise.resolve(handles[era][stage]());

describe.each(factories)('$method built from per-era handlers', ({ method, inputStage, wrongStage, answerStage, answer, otherHandlers, create }) => {
  const handlerFor = (era: LedgerEra) => vi.fn((_tx: unknown) => answer(era));
  const build = (entries: object): BuiltProvider => create({ ...otherHandlers, ...entries });

  describe('supportedEras', () => {
    it('declares only v9 when the v8 handler is undefined', () => {
      const provider = build({ v8: undefined, v9: handlerFor('v9'), v10: undefined });

      expect(provider.supportedEras).toEqual(['v9']);
    });

    it('declares only v8 when the v9 handler is undefined', () => {
      const provider = build({ v8: handlerFor('v8'), v9: undefined, v10: undefined });

      expect(provider.supportedEras).toEqual(['v8']);
    });

    it('declares both eras when both handlers are given', () => {
      const provider = build({ v8: handlerFor('v8'), v9: handlerFor('v9'), v10: undefined });

      expect(provider.supportedEras).toEqual(['v8', 'v9']);
    });

    it('declares every era when a handler is given for each', () => {
      const provider = build({ v8: handlerFor('v8'), v9: handlerFor('v9'), v10: handlerFor('v10') });

      expect(provider.supportedEras).toEqual(['v8', 'v9', 'v10']);
    });

    it('freezes the declaration', () => {
      const provider = build({ v8: undefined, v9: handlerFor('v9'), v10: undefined });

      expect(Object.isFrozen(provider.supportedEras)).toBe(true);
    });
  });

  describe('routing', () => {
    it.each<[LedgerEra, LedgerEra]>([
      ['v9', 'v8'],
      ['v8', 'v9'],
      ['v10', 'v9'],
      ['v9', 'v10']
    ])('hands a %s handle as it is to its own handler only, never to the %s one', async (era, otherEra) => {
      const own = handlerFor(era);
      const other = handlerFor(otherEra);
      // Every era named, so the eras this pair does not exercise are declared
      // unserved rather than missing, which is a different refusal.
      const provider = build({ v8: undefined, v9: undefined, v10: undefined, [era]: own, [otherEra]: other });
      const handle = await handleAt(era, inputStage);

      await provider.sendValue(handle);

      expect(own).toHaveBeenCalledTimes(1);
      expect(own.mock.calls[0]?.[0]).toBe(handle);
      expect(other).not.toHaveBeenCalled();
    });

    it.each<LedgerEra>(['v9', 'v8', 'v10'])('answers a %s request in the same era at the next stage', async (era) => {
      const result = await answer(era);
      const respond = () => Promise.resolve(result);
      const provider = build({ v8: respond, v9: respond, v10: respond });

      const answered = await provider.send(era);

      if (answerStage === undefined) {
        expect(answered).toBe(result);
      } else {
        expect(LedgerTransaction.isLedgerTransaction(answered)).toBe(true);
        expect(answered).toMatchObject({ era, stage: answerStage });
        expect(LedgerTransaction.isLedgerTransaction(answered) && answered.serialize()).toEqual(
          (result as { serialize(): Uint8Array }).serialize()
        );
      }
    });

    it('propagates a handler failure to the caller', async () => {
      const provider = build({ v8: undefined, v9: () => Promise.reject(new Error('handler refused')), v10: undefined });

      await expect(provider.send('v9')).rejects.toThrow('handler refused');
    });
  });

  describe('refusals at the method', () => {
    it('refuses an era it has no handler for before calling any handler', async () => {
      const v9 = handlerFor('v9');
      const provider = build({ v8: undefined, v9, v10: undefined });

      const rejection = await rejectionOf(provider.send('v8'));

      expect(rejection).toBeInstanceOf(ProviderEraUnsupportedError);
      expect(rejection).toMatchObject({
        code: PROVIDER_ERROR_CODES.PROVIDER_ERA_UNSUPPORTED,
        method,
        era: 'v8',
        declared: ['v9']
      });
      expect(v9).not.toHaveBeenCalled();
    });

    it.each([
      ['the pre-handle version-tagged payload', () => ({ version: 'v9', tx: ledgerTransactions.v9.Unproven() }), 'an object'],
      ['a raw ledger transaction', () => ledgerTransactions.v9.Unproven(), 'an instance of Transaction'],
      ['null', () => null, 'null'],
      ['undefined', () => undefined, 'undefined']
    ])('refuses %s as not a handle, without calling a handler', async (_label, value, detail) => {
      const v8 = handlerFor('v8');
      const v9 = handlerFor('v9');
      const provider = build({ v8, v9, v10: undefined });

      const rejection = await rejectionOf(provider.sendValue(value()));

      expect(rejection).toBeInstanceOf(InvalidTransactionHandleError);
      expect(rejection).toMatchObject({
        code: PROVIDER_ERROR_CODES.INVALID_TRANSACTION_HANDLE,
        method,
        reason: 'not-a-handle',
        detail
      });
      expect([v8.mock.calls.length, v9.mock.calls.length]).toEqual([0, 0]);
    });

    it('refuses a handle at another stage, without calling a handler', async () => {
      const v9 = handlerFor('v9');
      const provider = build({ v8: undefined, v9, v10: undefined });

      const rejection = await rejectionOf(provider.sendValue(await handleAt('v9', wrongStage)));

      expect(rejection).toBeInstanceOf(InvalidTransactionHandleError);
      expect(rejection).toMatchObject({
        code: PROVIDER_ERROR_CODES.INVALID_TRANSACTION_HANDLE,
        method,
        reason: 'wrong-stage'
      });
      expect(String(rejection)).toContain(`${wrongStage} handle, where ${method} takes ${inputStage} handles`);
      expect(v9).not.toHaveBeenCalled();
    });

    it('checks the stage before the era, so a wrong-stage handle of an unserved era reports the stage', async () => {
      const provider = build({ v8: undefined, v9: handlerFor('v9'), v10: undefined });

      const rejection = await rejectionOf(provider.sendValue(await handleAt('v8', wrongStage)));

      expect(rejection).toMatchObject({ name: 'InvalidTransactionHandleError', reason: 'wrong-stage' });
    });
  });

  describe('handler binding', () => {
    it('calls each era handler with the handlers object as `this`', async () => {
      const receivers: unknown[] = [];
      class Handlers {
        v8(this: unknown): Promise<unknown> {
          receivers.push(this);
          return answer('v8');
        }
        v9(this: unknown): Promise<unknown> {
          receivers.push(this);
          return answer('v9');
        }
        readonly v10 = undefined;
      }
      const handlers = Object.assign(new Handlers(), otherHandlers);
      const provider = create(handlers);

      await provider.send('v9');
      await provider.send('v8');

      expect(receivers).toHaveLength(2);
      expect(receivers.every((receiver) => receiver === handlers)).toBe(true);
    });

    it('calls a handler that carries its own `call` property', async () => {
      const v9 = Object.assign(handlerFor('v9'), { call: () => Promise.reject(new Error('own call property used')) });
      const provider = build({ v8: undefined, v9, v10: undefined });

      await provider.send('v9');

      expect(v9).toHaveBeenCalledTimes(1);
    });

    it('keeps serving the handlers it was built with when the caller replaces them afterwards', async () => {
      const v9 = handlerFor('v9');
      const handlers: { v8: unknown; v9: unknown; v10: unknown } = { v8: undefined, v9, v10: undefined };
      const provider = build(handlers);

      handlers.v8 = handlerFor('v8');
      handlers.v9 = null;
      await provider.send('v9');

      expect(provider.supportedEras).toEqual(['v9']);
      expect(v9).toHaveBeenCalledTimes(1);
    });
  });

  describe('construction', () => {
    it.each([
      ['null', null, 'null'],
      ['an object', {}, 'an object'],
      ['a string', 'not-a-function', 'a string'],
      ['a number', 42, 'a number'],
      ['an array', [() => undefined], 'an array'],
      ['a class', class {}, 'a class'],
      ['a revoked function proxy', revokedFunctionProxy(), 'a function that cannot be called'],
      ['a revoked proxy', revokedProxy(), 'an object']
    ])('refuses %s as an era handler', (_label, value, received) => {
      const errors = (['v8', 'v9', 'v10'] as const).map((era) => {
        try {
          build({ v8: undefined, v9: undefined, v10: undefined, [era]: value });
        } catch (error: unknown) {
          return error;
        }
        return undefined;
      });

      expect(errors).toEqual([
        expect.objectContaining({
          name: 'UnusableEraEntryError',
          code: PROVIDER_ERROR_CODES.UNUSABLE_ERA_ENTRY,
          method,
          era: 'v8',
          expected: 'handler',
          received
        }),
        expect.objectContaining({ name: 'UnusableEraEntryError', method, era: 'v9', expected: 'handler', received }),
        expect.objectContaining({ name: 'UnusableEraEntryError', method, era: 'v10', expected: 'handler', received })
      ]);
    });

    it.each([
      ['v8', () => ({ v9: handlerFor('v9'), v10: handlerFor('v10') })],
      ['v9', () => ({ v8: handlerFor('v8'), v10: handlerFor('v10') })],
      ['v10', () => ({ v8: handlerFor('v8'), v9: handlerFor('v9') })],
      ['v8', () => ({ V8: handlerFor('v8'), v9: handlerFor('v9'), v10: handlerFor('v10') })],
      ['v8, v9, v10', () => ({})]
    ])('refuses handlers without a %s key', (missing, entries) => {
      const act = () => build(entries());

      expect(act).toThrow(
        expect.objectContaining({
          name: 'InvalidArgumentError',
          code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
          message: expect.stringContaining(`missing ${missing}`)
        })
      );
    });

    it.each([
      ['undefined', undefined, 'got undefined'],
      ['null', null, 'got null'],
      ['a string', 'handlers', 'got a string'],
      ['a revoked proxy', revokedProxy(), 'could not be read']
    ])('refuses %s as the handlers', (_label, handlers, detail) => {
      const act = () => create(handlers);

      expect(act).toThrow(
        expect.objectContaining({
          name: 'InvalidArgumentError',
          code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
          message: expect.stringContaining(detail)
        })
      );
    });

    it('refuses handlers that serve no era', () => {
      const act = () => build({ v8: undefined, v9: undefined, v10: undefined });

      expect(act).toThrow(
        expect.objectContaining({
          name: 'InvalidArgumentError',
          code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
          message: expect.stringMatching(new RegExp(`^${method}: at least one era handler is required`))
        })
      );
    });

    it('serves no era inherited from Object.prototype', () => {
      Object.defineProperty(Object.prototype, 'v8', {
        value: handlerFor('v8'),
        configurable: true,
        enumerable: true,
        writable: true
      });
      let refusal: unknown;
      try {
        build({ v9: handlerFor('v9'), v10: handlerFor('v10') });
      } catch (error: unknown) {
        refusal = error;
      } finally {
        Reflect.deleteProperty(Object.prototype, 'v8');
      }

      expect(refusal).toMatchObject({ name: 'InvalidArgumentError', message: expect.stringContaining('missing v8') });
    });
  });
});

describe.each(factories.filter(({ answerStage }) => answerStage !== undefined))(
  '$method sealing the answer',
  ({ method, answerStage, answer, otherHandlers, create }) => {
    // Every era named, with only `era` served. Writing the unserved eras out is
    // what keeps these cases a statement about the SERVED era: an era simply
    // left off the record is refused at construction instead, which is a
    // different thing and would make each case below pass for the wrong reason.
    const only = (era: LedgerEra, handler: unknown): Record<LedgerEra, unknown> => ({
      v8: undefined,
      v9: undefined,
      v10: undefined,
      [era]: handler
    });

    it.each(['v8', 'v9', 'v10'] as const)('seals the bytes a %s handler returns, in the era of the request', async (era) => {
      const bytes = ((await answer(era)) as { serialize(): Uint8Array }).serialize();
      const handlers = only(era, () => Promise.resolve(bytes));
      const provider = create({ ...otherHandlers, ...handlers });

      const answered = await provider.send(era);

      expect(answered).toMatchObject({ era });
      expect(LedgerTransaction.isLedgerTransaction(answered) && answered.serialize()).toEqual(bytes);
    });

    it.each([
      ['a v8 object from the v9 handler', 'v9', (): Promise<unknown> => answer('v8')],
      ['a v9 object from the v8 handler', 'v8', (): Promise<unknown> => answer('v9')],
      ['a v10 object from the v9 handler', 'v9', (): Promise<unknown> => answer('v10')],
      ['a v9 object from the v10 handler', 'v10', (): Promise<unknown> => answer('v9')],
      ['the bytes of a v8 answer from the v9 handler', 'v9', async (): Promise<unknown> => ((await answer('v8')) as { serialize(): Uint8Array }).serialize()],
      ['an object of any copy whose bytes are not a transaction', 'v9', (): Promise<unknown> => Promise.resolve({ serialize: () => new Uint8Array() })],
      ['bytes that are not a transaction', 'v9', (): Promise<unknown> => Promise.resolve(new Uint8Array([1, 2, 3]))]
    ] as const)('refuses %s through a direct provider call, naming the method', async (_label, era, returned) => {
      const handlers = only(era, returned);
      const provider = create({ ...otherHandlers, ...handlers });

      const rejection = await rejectionOf(provider.send(era));

      expect(rejection).toBeInstanceOf(InvalidTransactionHandleError);
      expect(rejection).toMatchObject({
        code: PROVIDER_ERROR_CODES.INVALID_TRANSACTION_HANDLE,
        reason: 'header-mismatch',
        method
      });
    });

    const corruptAnswers = (era: LedgerEra) => {
      const corrupt = new TextEncoder().encode(`${LEDGER_TRANSACTION_TAGS[era][answerStage ?? 'Finalized']}:`);
      return [
        ['bytes', corrupt],
        ['an object', { serialize: () => corrupt }]
      ] as const;
    };

    it.each(['v8', 'v9', 'v10'] as const)('refuses a %s answer with the right header and a corrupt body at once', async (era) => {
      for (const [, corrupt] of corruptAnswers(era)) {
        const answerCorrupt = () => Promise.resolve(corrupt);
        const handlers = only(era, answerCorrupt);
        const provider = create({ ...otherHandlers, ...handlers });

        const rejection = await rejectionOf(provider.send(era));

        expect(rejection).toMatchObject({
          code: PROTOCOL_ERROR_CODES.PAYLOAD_NOT_A_TRANSACTION,
          message: expect.stringContaining(`ledger ${era} runtime`)
        });
      }
    });

    it('checks the bytes the answer handle holds, not a later read of the answer', async () => {
      const valid = ((await answer('v9')) as { serialize(): Uint8Array }).serialize();
      const corrupt = new TextEncoder().encode(`${LEDGER_TRANSACTION_TAGS.v9[answerStage ?? 'Finalized']}:`);
      let reads = 0;
      const changingAnswer = { serialize: () => (reads++ === 0 ? corrupt : valid) };
      const provider = create({ ...otherHandlers, ...only('v9', () => Promise.resolve(changingAnswer)) });

      const rejection = await rejectionOf(provider.send('v9'));

      expect(rejection).toMatchObject({ code: PROTOCOL_ERROR_CODES.PAYLOAD_NOT_A_TRANSACTION });
    });

    it('refuses undefined returned by a handler as not a transaction, naming the method', async () => {
      const provider = create({ ...otherHandlers, ...only('v9', () => Promise.resolve(undefined)) });

      const rejection = await rejectionOf(provider.send('v9'));

      expect(rejection).toBeInstanceOf(InvalidTransactionHandleError);
      expect(rejection).toMatchObject({ method, reason: 'not-a-transaction' });
    });

    it.each(['v8', 'v9', 'v10'] as const)('refuses a %s handler that returns its input unchanged, as the wrong stage', async (era) => {
      const returnInput = (tx: unknown) => Promise.resolve(tx);
      const handlers = only(era, returnInput);
      const provider = create({ ...otherHandlers, ...handlers });

      const rejection = await rejectionOf(provider.send(era));

      expect(rejection).toBeInstanceOf(InvalidTransactionHandleError);
      expect(rejection).toMatchObject({ method, reason: 'header-mismatch' });
      expect(String(rejection)).toContain(`transaction of the ${era} ledger`);
    });
  }
);

describe('createWalletProviderFromHandlers key readers', () => {
  const balance = () => ledgerTransactions.v9.Finalized();

  it('passes the key readers through unchanged', () => {
    const provider = createWalletProviderFromHandlers({ v8: undefined, v9: balance, v10: undefined, ...keyReaders });

    expect([provider.getCoinPublicKey(), provider.getEncryptionPublicKey()]).toEqual([coinPublicKey, encryptionPublicKey]);
  });

  it.each([
    ['getCoinPublicKey', { getEncryptionPublicKey: keyReaders.getEncryptionPublicKey }],
    ['getEncryptionPublicKey', { getCoinPublicKey: keyReaders.getCoinPublicKey }]
  ])('refuses handlers missing %s at construction', (missing, readers) => {
    // @ts-expect-error a key reader is missing
    const act = () => createWalletProviderFromHandlers({ v8: undefined, v9: balance, v10: undefined, ...readers });

    expect(act).toThrow(
      expect.objectContaining({
        name: 'InvalidArgumentError',
        code: COMMON_ERROR_CODES.INVALID_ARGUMENT,
        message: expect.stringContaining(missing)
      })
    );
  });

  it('keeps the key readers it was built with when the caller replaces them afterwards', () => {
    const handlers = { v8: undefined, v9: balance, v10: undefined, ...keyReaders };
    const provider = createWalletProviderFromHandlers(handlers);

    handlers.getCoinPublicKey = () => 'other-coin-pk';
    handlers.getEncryptionPublicKey = () => 'other-enc-pk';

    expect([provider.getCoinPublicKey(), provider.getEncryptionPublicKey()]).toEqual([coinPublicKey, encryptionPublicKey]);
  });

  it('calls the key readers with the handlers object as `this`', () => {
    class Wallet {
      readonly coinPublicKey = coinPublicKey;
      readonly encryptionPublicKey = encryptionPublicKey;
      readonly v8 = undefined;
      readonly v10 = undefined;
      v9(): ReturnType<typeof balance> {
        return balance();
      }
      getCoinPublicKey(): string {
        return this.coinPublicKey;
      }
      getEncryptionPublicKey(): string {
        return this.encryptionPublicKey;
      }
    }

    const provider = createWalletProviderFromHandlers(new Wallet());

    expect([provider.getCoinPublicKey(), provider.getEncryptionPublicKey()]).toEqual([coinPublicKey, encryptionPublicKey]);
  });
});
