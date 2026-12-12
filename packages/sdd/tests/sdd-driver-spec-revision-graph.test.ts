import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SddInterviewDriver } from '../src/sdd-interview-driver.js';
import { SpecStore } from '../src/spec-store.js';
import { TaskGraphStore } from '../src/task-graph-store.js';

describe('SddInterviewDriver spec revision invalidates stale task graph (F3143)', () => {
  it('clears stale graph and tracker when spec is revised after tasks were generated', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sdd-f3143-'));
    try {
      const driver = new SddInterviewDriver({
        specStore: new SpecStore({ baseDir: path.join(dir, 'specs') }),
        graphStore: new TaskGraphStore({ baseDir: path.join(dir, 'graphs') }),
      });
      const fence = '```';
      const spec1 = `${fence}json\n${JSON.stringify({
        title: 'Spec V1',
        overview: 'Initial overview',
        requirements: [
          {
            id: 'REQ-1',
            type: 'functional',
            priority: 'high',
            description: 'Initial req',
            acceptanceCriteria: [],
          },
        ],
      })}\n${fence}`;
      const tasks1 = `${fence}json\n${JSON.stringify([
        { id: 't1', title: 'Task 1', description: 'Do REQ-1', specRequirementId: 'REQ-1' },
      ])}\n${fence}`;
      const spec2 = `${fence}json\n${JSON.stringify({
        title: 'Spec V2',
        overview: 'Revised overview',
        requirements: [
          {
            id: 'REQ-1',
            type: 'functional',
            priority: 'high',
            description: 'Revised req',
            acceptanceCriteria: [],
          },
        ],
      })}\n${fence}`;

      driver.start('Revision test');
      await driver.ingestAgentOutput(spec1);
      await driver.approve();
      await driver.ingestAgentOutput(tasks1);
      await driver.ingestAgentOutput(spec2);
      await driver.approve();
      await driver.approve();

      const snap = await driver.approve();
      expect(snap.phase).toBe('executing');
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
