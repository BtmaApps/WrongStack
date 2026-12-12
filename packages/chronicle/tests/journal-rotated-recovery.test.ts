import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ChronicleJournal, createChronicleContext } from '../src/index.js';

describe('ChronicleJournal rotated partition recovery (F3127)', () => {
  it('recovers hash chain from earlier partitions when newest rotated partition is empty', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'chronicle-f3127-'));
    try {
      const basePath = path.join(dir, '2026-07-18.events.jsonl');
      const rotatedPath = path.join(dir, '2026-07-18.events.00001.jsonl');
      const ctx = createChronicleContext({ installationId: 'i', machineId: 'm' }, 't');
      const opts = { filePath: basePath, rotationWindowMs: Infinity, batchWindowMs: 0 };

      const j1 = new ChronicleJournal(opts);
      await j1.append({ eventType: 'first', ...ctx });
      const e2 = await j1.append({ eventType: 'second', ...ctx });
      await j1.flush();

      await writeFile(rotatedPath, '', 'utf8');

      const j2 = new ChronicleJournal(opts);
      const e3 = await j2.append({ eventType: 'third', ...ctx });
      const verify = await j2.verify();

      expect(e3.sequence).toBe(3);
      expect(e3.previousHash).toBe(e2.hash);
      expect(verify.ok).toBe(true);
      expect(verify.entries).toBe(3);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
