import { describe, expect, it } from 'vitest';
import { PhaseGraphBuilder } from '../src/phase-graph-builder.js';
import { PhaseOrchestrator } from '../src/phase-orchestrator.js';

describe('PhaseOrchestrator stopOnFailure across independent phases (F3136)', () => {
  it('stops scheduling subsequent phase batches when stopOnFailure is true', async () => {
    const graph = await new PhaseGraphBuilder({
      title: 'Independent phases',
      phases: [
        {
          name: 'Phase A',
          description: '',
          priority: 'high',
          estimateHours: 1,
          parallelizable: false,
          taskTemplates: [
            {
              title: 'Task A',
              description: '',
              type: 'feature',
              priority: 'high',
              estimateHours: 1,
            },
          ],
        },
        {
          name: 'Phase B',
          description: '',
          priority: 'medium',
          estimateHours: 1,
          parallelizable: false,
          taskTemplates: [
            {
              title: 'Task B',
              description: '',
              type: 'feature',
              priority: 'medium',
              estimateHours: 1,
            },
          ],
        },
      ],
    }).build();

    const [pA, pB] = [...graph.phases.values()];
    pB!.dependsOn = [];
    pA!.nextPhases = [];
    graph.rootPhaseIds = [pA!.id, pB!.id];

    const ran: string[] = [];
    await new PhaseOrchestrator({
      graph,
      stopOnFailure: true,
      maxConcurrentPhases: 1,
      maxRetries: 0,
      ctx: {
        executeTask: async (task) => {
          ran.push(task.title);
          if (task.title === 'Task A') throw new Error('Phase A failed');
        },
      },
    }).start();

    expect(ran).toEqual(['Task A']);
    expect(pA!.status).toBe('failed');
    expect(pB!.status).toBe('pending');
  });
});
