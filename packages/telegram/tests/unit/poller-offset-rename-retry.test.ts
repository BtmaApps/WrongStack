import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { OffsetStore } from '../../src/offset-store.js';
import { Poller } from '../../src/poller.js';

describe('Poller retries offset persistence after transient OffsetStore rename failure (F3142)', () => {
  it('retains unpersisted offset and retries on the next empty poll when renameSync fails', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-f3142-'));
    try {
      const targetPath = path.join(dir, 'offset.json');
      const store = new OffsetStore({ path: targetPath });
      const silentLog = {
        level: 'debug',
        error() {},
        warn() {},
        info() {},
        debug() {},
        trace() {},
        child() {
          return this;
        },
      } as never;
      let polls = 0;
      const poller = new Poller({
        api: () =>
          ({
            safeBaseUrl: 'https://fake',
            getUpdates: async () =>
              ++polls === 1
                ? [
                    {
                      update_id: 20,
                      message: {
                        message_id: 20,
                        chat: { id: 1, type: 'private' as const },
                        date: 0,
                        text: 'hi',
                      },
                    },
                  ]
                : [],
          }) as never,
        pollIntervalMs: 1000,
        log: silentLog,
        controller: new AbortController(),
        standbyRetryMs: 1000,
        offsetStore: store,
        onCallbackQuery: () => {},
        onMessageUpdate: () => {},
      });

      await poller.loadOffset();
      fs.mkdirSync(targetPath);
      fs.writeFileSync(path.join(targetPath, 'keep'), '1');

      await poller.poll();
      for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));

      fs.rmSync(targetPath, { recursive: true, force: true });
      await poller.poll();
      for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));

      expect(store.read()).toBe(21);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
