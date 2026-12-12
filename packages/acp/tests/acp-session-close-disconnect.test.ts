import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ACPClientTransport } from '../src/agent/client-transport.js';
import { ACPSession } from '../src/client/acp-session.js';
import type { ACPMessage } from '../src/types/acp-messages.js';

describe('ACPSession.close transport disconnect (F3124)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('settles close() immediately when transport closes during session/close without a reply', async () => {
    let msgHandler: ((m: ACPMessage) => void) | undefined;
    let closeHandler: ((r: string) => void) | undefined;
    let closeRequested = false;
    let stopped = false;

    const transport: ACPClientTransport = {
      async start() {},
      async send({ method, id }) {
        if (method === 'initialize') {
          queueMicrotask(() =>
            msgHandler?.({
              method,
              id,
              result: {
                protocolVersion: 1,
                agentCapabilities: { sessionCapabilities: { close: {} } },
              },
            }),
          );
        } else if (method === 'session/new') {
          queueMicrotask(() => msgHandler?.({ method, id, result: { sessionId: 's1' } }));
        } else if (method === 'session/close') {
          closeRequested = true;
        }
      },
      onMessage(h) {
        msgHandler = h;
        return () => {
          msgHandler = undefined;
        };
      },
      onClose(h) {
        closeHandler = h;
        return () => {
          closeHandler = undefined;
        };
      },
      stop() {
        stopped = true;
      },
    };

    const session = await ACPSession.connect(transport, {
      command: 'test',
      projectRoot: process.cwd(),
    });
    await session.openSession();

    vi.useFakeTimers();
    let settled = false;
    const closing = session.close({ graceMs: 5_000 }).then(() => {
      settled = true;
    });
    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(closeRequested).toBe(true);
      expect(settled).toBe(false);
      expect(stopped).toBe(false);

      expect(closeHandler).toBeDefined();
      closeHandler?.('WebSocket closed');
      await vi.advanceTimersByTimeAsync(0);
      expect(settled).toBe(true);
      expect(stopped).toBe(true);
    } finally {
      // Only cleanup may expire the grace timer if the disconnect was missed.
      await vi.runOnlyPendingTimersAsync();
      await closing;
    }
  });
});
