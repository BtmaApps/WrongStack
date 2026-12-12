import { describe, expect, it } from 'vitest';
import { ACPSession } from '../src/client/acp-session.js';

describe('ACPSession.close transport disconnect (F3124)', () => {
  it('settles close() immediately when transport closes during session/close without a reply', async () => {
    let msgHandler: ((m: unknown) => void) | undefined;
    let closeHandler: ((r: string) => void) | undefined;
    let stopped = false;

    const transport = {
      async start() {},
      async send(msg: { id?: number; method?: string }) {
        if (msg.method === 'initialize') {
          queueMicrotask(() =>
            msgHandler?.({
              jsonrpc: '2.0',
              id: msg.id,
              result: {
                protocolVersion: 1,
                agentCapabilities: { sessionCapabilities: { close: {} } },
              },
            }),
          );
        } else if (msg.method === 'session/new') {
          queueMicrotask(() =>
            msgHandler?.({ jsonrpc: '2.0', id: msg.id, result: { sessionId: 's1' } }),
          );
        } else if (msg.method === 'session/close') {
          queueMicrotask(() => closeHandler?.('WebSocket closed'));
        }
      },
      onMessage(h: (m: unknown) => void) {
        msgHandler = h;
        return () => {
          msgHandler = undefined;
        };
      },
      onClose(h: (r: string) => void) {
        closeHandler = h;
        return () => {
          closeHandler = undefined;
        };
      },
      stop() {
        stopped = true;
      },
    };

    const session = await ACPSession.connect(transport as never, {
      command: 'test',
      projectRoot: process.cwd(),
    });
    await session.openSession();

    let settled = false;
    const closing = session.close({ graceMs: 5_000 }).then(() => {
      settled = true;
    });
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
    await closing;

    expect(settled).toBe(true);
    expect(stopped).toBe(true);
  });
});
