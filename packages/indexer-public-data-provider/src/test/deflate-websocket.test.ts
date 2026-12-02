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

import { deflateSync } from 'node:zlib';

import { EnvironmentUnsupportedError } from '@midnightntwrk/midnight-js-protocol/errors';
import type * as ws from 'isomorphic-ws';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  DEFLATE_DECODE_FAILURE_CLOSE_CODE,
  DEFLATE_DECODE_GIVE_UP_CLOSE_CODE,
  DEFLATE_PROTOCOL,
  MAX_CONSECUTIVE_DECODE_FAILURES,
  wrapWithDeflate
} from '../deflate-websocket';

/**
 * The DOM-lib and `ws`-package WebSocket types don't structurally unify (the
 * wrapper source performs the same adaptation); tests exercise the wrapper
 * against minimal EventTarget-based fakes, adapted to the expected
 * constructor type in this one place.
 */
const asWsCtor = (ctor: new (url: string, protocols?: string | string[]) => EventTarget): typeof ws.WebSocket =>
  ctor as unknown as typeof ws.WebSocket;

describe('wrapWithDeflate — base class requirements', () => {
  test('rejects a base WebSocket class without addEventListener as an unsupported environment', () => {
    class BaseWithoutListeners extends EventTarget {}
    Object.defineProperty(BaseWithoutListeners.prototype, 'addEventListener', { value: undefined });
    const Wrapped = wrapWithDeflate(asWsCtor(BaseWithoutListeners));

    expect(() => new Wrapped('ws://localhost/graphql/ws')).toThrow(EnvironmentUnsupportedError);
  });
});

describe('wrapWithDeflate — subprotocol negotiation', () => {
  test('offers only the deflate protocol when no protocols argument is passed', () => {
    const baseCtor = vi.fn();
    class BaseWS extends EventTarget {
      constructor(url: string, protocols?: string | string[]) {
        super();
        baseCtor(url, protocols);
      }
    }
    const Wrapped = wrapWithDeflate(asWsCtor(BaseWS));

    new Wrapped('ws://localhost/graphql/ws');

    expect(baseCtor).toHaveBeenCalledWith(
      'ws://localhost/graphql/ws',
      [DEFLATE_PROTOCOL]
    );
  });

  test('offers graphql-transport-ws+deflate FIRST when graphql-ws passes the standard protocol as a string', () => {
    const baseCtor = vi.fn();
    class BaseWS extends EventTarget {
      constructor(url: string, protocols?: string | string[]) {
        super();
        baseCtor(url, protocols);
      }
    }
    const Wrapped = wrapWithDeflate(asWsCtor(BaseWS));

    new Wrapped('ws://localhost/graphql/ws', 'graphql-transport-ws');

    expect(baseCtor).toHaveBeenCalledWith(
      'ws://localhost/graphql/ws',
      [DEFLATE_PROTOCOL, 'graphql-transport-ws']
    );
  });

  test('preserves and dedupes when an array of protocols is passed', () => {
    const baseCtor = vi.fn();
    class BaseWS extends EventTarget {
      constructor(url: string, protocols?: string | string[]) {
        super();
        baseCtor(url, protocols);
      }
    }
    const Wrapped = wrapWithDeflate(asWsCtor(BaseWS));

    new Wrapped('ws://localhost/graphql/ws', ['graphql-transport-ws', 'graphql-ws']);

    expect(baseCtor).toHaveBeenCalledWith(
      'ws://localhost/graphql/ws',
      [DEFLATE_PROTOCOL, 'graphql-transport-ws', 'graphql-ws']
    );
  });

  test('does NOT duplicate the deflate protocol if the caller already included it', () => {
    const baseCtor = vi.fn();
    class BaseWS extends EventTarget {
      constructor(url: string, protocols?: string | string[]) {
        super();
        baseCtor(url, protocols);
      }
    }
    const Wrapped = wrapWithDeflate(asWsCtor(BaseWS));

    new Wrapped('ws://localhost/graphql/ws', [DEFLATE_PROTOCOL, 'graphql-transport-ws']);

    expect(baseCtor).toHaveBeenCalledWith(
      'ws://localhost/graphql/ws',
      [DEFLATE_PROTOCOL, 'graphql-transport-ws']
    );
  });
});

/**
 * Minimal EventTarget-based fake WebSocket. Tests dispatch `MessageEvent`s
 * directly via `__push()` to simulate server frames.
 *
 * `onmessage` is a true prototype-level accessor (getter + setter pair) so that
 * `inheritedOnmessage.set` inside `wrapWithDeflate` finds it and calls per-instance
 * writes. Each instance stores its installed handler in the hard-private `#installedOnmessage`
 * field, preventing cross-instance pollution.
 */
class FakeWS extends EventTarget {
  static OPEN = 1;
  url: string;
  protocols: string[];
  protocol = '';
  binaryType: 'blob' | 'arraybuffer' = 'blob';
  readyState = FakeWS.OPEN;
  onopen: ((ev: Event) => void) | null = null;

  /** Every `close()` the wrapper made, in order, so tests can read the code it chose. */
  closeCalls: { code?: number; reason?: string }[] = [];

  /** Per-instance storage for whatever the wrapper installs via our prototype-level accessor. */
  #installedOnmessage: ((ev: MessageEvent) => void) | null = null;

  get onmessage(): ((ev: MessageEvent) => void) | null {
    return this.#installedOnmessage;
  }
  set onmessage(handler: ((ev: MessageEvent) => void) | null) {
    this.#installedOnmessage = handler;
  }

  constructor(url: string, protocols?: string | string[]) {
    super();
    this.url = url;
    this.protocols = protocols === undefined ? [] : Array.isArray(protocols) ? protocols : [protocols];
  }

  __push(data: string | ArrayBuffer | Uint8Array): void {
    const event = new MessageEvent('message', { data });
    this.dispatchEvent(event);
    // Use the hard-private slot (NOT `this.onmessage`) — `this.onmessage` would invoke
    // the WRAPPER's getter (returning the original user handler), which would bypass __deliver.
    this.#installedOnmessage?.(event);
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  send(_: unknown): void {}

  close(code?: number, reason?: string): void {
    this.closeCalls.push({ code, reason });
  }
}

describe('wrapWithDeflate — message delivery', () => {
  let Wrapped: typeof ws.WebSocket;

  beforeEach(() => {
    Wrapped = wrapWithDeflate(asWsCtor(FakeWS));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Wrapped subclasses FakeWS at runtime; the wrapper's return type can't
  // carry that, so instances are re-viewed as the fake in this one place.
  const newFake = (url = 'ws://x'): FakeWS => new Wrapped(url, 'graphql-transport-ws') as unknown as FakeWS;

  // Awaits the wrapper's internal delivery queue to flush all pending async inflate work.
  // The cast is intentional: __deliveryQueue is a private implementation detail accessed
  // here only for deterministic test awaiting (avoids arbitrary setTimeout delays).
  const flushDelivery = async (sock: FakeWS): Promise<void> => {
    // The wrapper's __deliveryQueue is replaced on each delivery, not mutated.
    // Awaiting the current reference flushes everything queued up to this point.
    await (sock as unknown as { __deliveryQueue: Promise<void> }).__deliveryQueue;
  };

  test('inflates binary frames when the +deflate protocol was negotiated (addEventListener path)', async () => {
    const sock = newFake();
    sock.protocol = DEFLATE_PROTOCOL;
    const seen: unknown[] = [];
    sock.addEventListener('message', (ev) => seen.push((ev as MessageEvent).data));

    const payload = '{"type":"next","id":"1","payload":{"data":{"hello":"world"}}}';
    const compressed = deflateSync(Buffer.from(payload, 'utf8'));
    sock.__push(compressed.buffer.slice(compressed.byteOffset, compressed.byteOffset + compressed.byteLength));

    await flushDelivery(sock);
    expect(seen).toEqual([payload]);
  });

  test('inflates binary frames via the onmessage setter path', async () => {
    const sock = newFake();
    sock.protocol = DEFLATE_PROTOCOL;
    const seen: unknown[] = [];
    sock.onmessage = (ev) => seen.push(ev.data);

    const payload = '{"type":"ping"}';
    const compressed = deflateSync(Buffer.from(payload, 'utf8'));
    sock.__push(compressed.buffer.slice(compressed.byteOffset, compressed.byteOffset + compressed.byteLength));

    await flushDelivery(sock);
    expect(seen).toEqual([payload]);
  });

  test('passes text frames through unchanged (server skipped compression on <256 B)', async () => {
    const sock = newFake();
    sock.protocol = DEFLATE_PROTOCOL;
    const seen: unknown[] = [];
    sock.addEventListener('message', (ev) => seen.push((ev as MessageEvent).data));

    sock.__push('{"type":"pong"}');

    await flushDelivery(sock);
    expect(seen).toEqual(['{"type":"pong"}']);
  });

  test('preserves delivery order when text and binary frames interleave', async () => {
    const sock = newFake();
    sock.protocol = DEFLATE_PROTOCOL;
    const seen: string[] = [];
    sock.addEventListener('message', (ev) => seen.push(String((ev as MessageEvent).data)));

    const firstBinary = deflateSync(Buffer.from('{"id":"1"}', 'utf8'));
    sock.__push(firstBinary.buffer.slice(firstBinary.byteOffset, firstBinary.byteOffset + firstBinary.byteLength));
    sock.__push('{"id":"2"}');
    const thirdBinary = deflateSync(Buffer.from('{"id":"3"}', 'utf8'));
    sock.__push(thirdBinary.buffer.slice(thirdBinary.byteOffset, thirdBinary.byteOffset + thirdBinary.byteLength));

    await flushDelivery(sock);
    expect(seen).toEqual(['{"id":"1"}', '{"id":"2"}', '{"id":"3"}']);
  });

  test('does NOT inflate when server fell back to plain graphql-transport-ws (fallback path)', async () => {
    const sock = newFake();
    sock.protocol = 'graphql-transport-ws';
    const seen: unknown[] = [];
    sock.addEventListener('message', (ev) => seen.push((ev as MessageEvent).data));

    const buf = new Uint8Array([1, 2, 3]).buffer;
    sock.__push(buf);
    sock.__push('{"type":"pong"}');

    await flushDelivery(sock);
    expect(seen).toEqual([buf, '{"type":"pong"}']);
  });

  test('sets binaryType to arraybuffer (so we never receive a Blob in the browser)', () => {
    const sock = newFake();

    expect(sock.binaryType).toBe('arraybuffer');
  });

  test('normalizes Node Buffer / Uint8Array binary payloads to ArrayBuffer before inflating', async () => {
    // The Node `ws` package may deliver binary frames as Buffer (a Uint8Array subclass)
    // regardless of binaryType — the wrapper must handle that, not just ArrayBuffer.
    const sock = newFake();
    sock.protocol = DEFLATE_PROTOCOL;
    const seen: unknown[] = [];
    sock.addEventListener('message', (ev) => seen.push((ev as MessageEvent).data));

    const payload = '{"type":"next","id":"42"}';
    const compressed = deflateSync(Buffer.from(payload, 'utf8'));
    // Push the Buffer directly (NOT .buffer) — simulates ws-package behavior.
    sock.__push(compressed as unknown as ArrayBuffer);

    await flushDelivery(sock);
    expect(seen).toEqual([payload]);
  });

  test('closes the socket when a frame cannot be inflated, so graphql-ws reconnects and the indexer replays', async () => {
    const sock = newFake();
    sock.protocol = DEFLATE_PROTOCOL;
    sock.addEventListener('message', () => undefined);

    sock.__push(new Uint8Array([0xde, 0xad, 0xbe, 0xef]).buffer);

    await flushDelivery(sock);
    expect(sock.closeCalls).toEqual([
      { code: DEFLATE_DECODE_FAILURE_CLOSE_CODE, reason: expect.any(String) }
    ]);
  });

  test('delivers no further frames from a socket whose frame could not be inflated', async () => {
    const sock = newFake();
    sock.protocol = DEFLATE_PROTOCOL;
    const seen: unknown[] = [];
    sock.addEventListener('message', (ev) => seen.push((ev as MessageEvent).data));
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      sock.__push(new Uint8Array([0xde, 0xad, 0xbe, 0xef]).buffer);
      const good = deflateSync(Buffer.from('{"id":"after-the-failure"}', 'utf8'));
      sock.__push(good.buffer.slice(good.byteOffset, good.byteOffset + good.byteLength));

      await flushDelivery(sock);
      expect(seen).toEqual([]);
      expect(sock.closeCalls).toHaveLength(1);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  test('reports an uninflatable frame through the configured logger', async () => {
    const warn = vi.fn();
    const logger = { warn };
    const WithLogger = wrapWithDeflate(asWsCtor(FakeWS), logger);
    const sock = new WithLogger('ws://x', 'graphql-transport-ws') as unknown as FakeWS;
    sock.protocol = DEFLATE_PROTOCOL;
    sock.addEventListener('message', () => undefined);

    sock.__push(new Uint8Array([0xde, 0xad, 0xbe, 0xef]).buffer);

    await flushDelivery(sock);
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.any(String) }),
      expect.stringContaining('inflate failed')
    );
    expect(warn.mock.contexts).toEqual([logger]);
  });

  test('still closes the socket when the configured logger throws', async () => {
    const warn = (): void => {
      throw new Error('logger down');
    };
    const WithLogger = wrapWithDeflate(asWsCtor(FakeWS), { warn });
    const sock = new WithLogger('ws://x', 'graphql-transport-ws') as unknown as FakeWS;
    sock.protocol = DEFLATE_PROTOCOL;
    sock.addEventListener('message', () => undefined);

    sock.__push(new Uint8Array([0xde, 0xad, 0xbe, 0xef]).buffer);

    await flushDelivery(sock);
    expect(sock.closeCalls).toEqual([
      { code: DEFLATE_DECODE_FAILURE_CLOSE_CODE, reason: expect.any(String) }
    ]);
  });

  test('gives up with a close code graphql-ws treats as fatal once the failures repeat', async () => {
    const codes: (number | undefined)[] = [];

    for (let attempt = 0; attempt < MAX_CONSECUTIVE_DECODE_FAILURES; attempt += 1) {
      const sock = newFake();
      sock.protocol = DEFLATE_PROTOCOL;
      sock.addEventListener('message', () => undefined);
      sock.__push(new Uint8Array([0xde, 0xad, 0xbe, 0xef]).buffer);
      await flushDelivery(sock);
      codes.push(sock.closeCalls[0]?.code);
    }

    const expected = Array.from({ length: MAX_CONSECUTIVE_DECODE_FAILURES - 1 }, () =>
      DEFLATE_DECODE_FAILURE_CLOSE_CODE
    );
    expect(codes).toEqual([...expected, DEFLATE_DECODE_GIVE_UP_CLOSE_CODE]);
  });

  test('forgets earlier failures once a frame decodes', async () => {
    for (let attempt = 0; attempt < MAX_CONSECUTIVE_DECODE_FAILURES - 1; attempt += 1) {
      const failing = newFake();
      failing.protocol = DEFLATE_PROTOCOL;
      failing.addEventListener('message', () => undefined);
      failing.__push(new Uint8Array([0xde, 0xad, 0xbe, 0xef]).buffer);
      await flushDelivery(failing);
    }

    const recovered = newFake();
    recovered.protocol = DEFLATE_PROTOCOL;
    recovered.addEventListener('message', () => undefined);
    const good = deflateSync(Buffer.from('{"id":"decodes"}', 'utf8'));
    recovered.__push(good.buffer.slice(good.byteOffset, good.byteOffset + good.byteLength));
    recovered.__push(new Uint8Array([0xde, 0xad, 0xbe, 0xef]).buffer);
    await flushDelivery(recovered);

    expect(recovered.closeCalls).toEqual([
      { code: DEFLATE_DECODE_FAILURE_CLOSE_CODE, reason: expect.any(String) }
    ]);
  });

  test('does not poison the delivery queue when close() itself throws', async () => {
    class UnclosableWS extends FakeWS {
      override close(): void {
        throw new Error('close is not supported');
      }
    }
    const Unclosable = wrapWithDeflate(asWsCtor(UnclosableWS));
    const sock = new Unclosable('ws://x', 'graphql-transport-ws') as unknown as FakeWS;
    sock.protocol = DEFLATE_PROTOCOL;
    sock.addEventListener('message', () => undefined);
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      sock.__push(new Uint8Array([0xde, 0xad, 0xbe, 0xef]).buffer);

      await flushDelivery(sock);
      await new Promise((resolve) => setImmediate(resolve));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  test('drops queued frames delivered after the socket has closed (no unhandled rejection)', async () => {
    const sock = newFake();
    sock.protocol = DEFLATE_PROTOCOL;
    const seen: unknown[] = [];
    sock.addEventListener('message', (ev) => seen.push((ev as MessageEvent).data));
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      const compressed = deflateSync(Buffer.from('{"id":"late"}', 'utf8'));
      sock.__push(compressed.buffer.slice(compressed.byteOffset, compressed.byteOffset + compressed.byteLength));
      // Synchronously emit close BEFORE the inflate promise resolves.
      sock.dispatchEvent(new Event('close'));

      await flushDelivery(sock);
      expect(seen).toEqual([]);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  test('routes binary frames through EventListenerObject.handleEvent with correct `this` binding', async () => {
    const sock = newFake();
    sock.protocol = DEFLATE_PROTOCOL;
    const seen: unknown[] = [];
    // Use a spy so vitest records the call's `this` context via `.mock.instances`.
    const listenerObj = {
      tag: 'expected-this-value' as const,
      handleEvent: vi.fn(function (ev: Event) {
        seen.push((ev as MessageEvent).data);
      })
    };
    sock.addEventListener('message', listenerObj);

    const payload = '{"type":"next","id":"object-listener"}';
    const compressed = deflateSync(Buffer.from(payload, 'utf8'));
    sock.__push(compressed.buffer.slice(compressed.byteOffset, compressed.byteOffset + compressed.byteLength));

    await flushDelivery(sock);
    expect(seen).toEqual([payload]);
    // `.mock.instances[0]` is the value of `this` at the time of the first call.
    expect(listenerObj.handleEvent.mock.instances[0]).toBe(listenerObj);
  });

  test('clears the installed onmessage when set to null', () => {
    const sock = newFake();
    sock.onmessage = () => { /* placeholder */ };
    expect(sock.onmessage).not.toBeNull();

    sock.onmessage = null;

    expect(sock.onmessage).toBeNull();
  });

  test('isolates onmessage handlers across multiple wrapped instances (no prototype pollution)', async () => {
    const sock1 = newFake('ws://x/1');
    const sock2 = newFake('ws://x/2');
    sock1.protocol = DEFLATE_PROTOCOL;
    sock2.protocol = DEFLATE_PROTOCOL;

    const seen1: unknown[] = [];
    const seen2: unknown[] = [];
    sock1.onmessage = (ev) => seen1.push(ev.data);
    sock2.onmessage = (ev) => seen2.push(ev.data);

    // Setting sock2.onmessage MUST NOT overwrite sock1's installed handler.
    // Push the same compressed payload to each socket.
    const payload1 = '{"id":"1"}';
    const payload2 = '{"id":"2"}';
    const c1 = deflateSync(Buffer.from(payload1, 'utf8'));
    const c2 = deflateSync(Buffer.from(payload2, 'utf8'));
    sock1.__push(c1.buffer.slice(c1.byteOffset, c1.byteOffset + c1.byteLength));
    sock2.__push(c2.buffer.slice(c2.byteOffset, c2.byteOffset + c2.byteLength));

    await flushDelivery(sock1);
    await flushDelivery(sock2);
    expect(seen1).toEqual([payload1]);
    expect(seen2).toEqual([payload2]);
  });
});
