import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { EventBus } from '@wrongstack/contracts/kernel';
import { describe, expect, it } from 'vitest';
import { LSPRegistry } from '../src/registry.js';

describe('LSPRegistry.ensureProjectServersReady generation fence (F3133)', () => {
  it('does not start servers after shutdown completes during language detection', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'plug-lsp-f3133-'));
    try {
      await fs.writeFile(path.join(root, 'a.ts'), 'export const x = 1;\n');
      const log = {
        warn() {},
        error() {},
        info() {},
        debug() {},
        trace() {},
        child() {
          return this;
        },
        level: 'error',
      } as never;
      const tracker = { reopenForServer: async () => {} } as never;
      const cfg = {
        servers: { ts: { command: process.execPath, languages: ['typescript'] } },
        autoStart: 'lazy' as const,
        diagnosticsAfterEdit: 'background' as const,
        diagnosticsWaitMs: 10,
        severityFilter: ['error' as const],
        maxDiagnosticsPerFile: 5,
        maxDiagnosticsTotal: 50,
        autoDiscover: false,
        logServerOutput: false,
      };

      const reg = new LSPRegistry(structuredClone(cfg), tracker, {
        cwd: root,
        log,
        events: new EventBus(),
      });
      await reg.bind(root, 'lazy');
      const srv = reg.get('ts')!;
      let starts = 0;
      srv.start = async () => {
        starts++;
        srv.state = 'ready';
      };

      const sweep = reg.ensureProjectServersReady();
      await reg.shutdown();
      await sweep;

      expect(starts).toBe(0);
      expect(srv.state).toBe('exited');
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
