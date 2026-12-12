import { describe, expect, it } from 'vitest';
import { isTaskReadyForWork } from '../src/manager/_internal.js';
import { classifyTaskForQueue } from '../src/manager/task-classifier.js';
import type { KanbanBoard, KanbanTask } from '../src/types.js';

describe('classifyTaskForQueue ownerless assigned templates (F3128)', () => {
  const NOW = '2026-08-01T00:00:00.000Z';
  const baseBoard: KanbanBoard = {
    id: 'b1',
    title: 'Board',
    columns: [
      { id: 'backlog', title: 'Backlog', order: 0 },
      { id: 'todo', title: 'Todo', order: 1 },
      { id: 'in-progress', title: 'Running', order: 2 },
      { id: 'review', title: 'Review', order: 3 },
      { id: 'done', title: 'Done', order: 4 },
    ],
    tasks: [],
    createdAt: NOW,
    updatedAt: NOW,
    version: 1,
  };

  it('classifies ownerless assigned retry templates as claimable matching isTaskReadyForWork', () => {
    const retryTask: KanbanTask = {
      id: 't-retry',
      title: 'Retried task',
      columnId: 'todo',
      order: 0,
      priority: 'medium',
      status: 'ready',
      createdAt: NOW,
      updatedAt: NOW,
      assignment: { status: 'assigned', role: 'coder', attempt: 1, maxAttempts: 3 },
    };
    const board = { ...baseBoard, tasks: [retryTask] };

    expect(isTaskReadyForWork(board, retryTask)).toBe(true);
    expect(classifyTaskForQueue(board, retryTask, { now: NOW })).toMatchObject({
      bucket: 'claimable',
      claimable: true,
    });
  });

  it('keeps owned assigned tasks as queued and non-claimable', () => {
    const ownedTask: KanbanTask = {
      id: 't-owned',
      title: 'Owned task',
      columnId: 'todo',
      order: 0,
      priority: 'medium',
      status: 'ready',
      createdAt: NOW,
      updatedAt: NOW,
      assignment: { status: 'assigned', agentId: 'worker-1', role: 'coder' },
    };
    const board = { ...baseBoard, tasks: [ownedTask] };

    expect(isTaskReadyForWork(board, ownedTask)).toBe(false);
    expect(classifyTaskForQueue(board, ownedTask, { now: NOW })).toMatchObject({
      bucket: 'queued',
      claimable: false,
    });
  });
});
