import { describe, expect, it } from 'vitest';
import { createSessionHandlers } from '../src/server/session-handlers.js';

describe('createSessionHandlers.newSession activation rollback (F3137)', () => {
  it('rolls back claim, closes writer, and deletes orphan session if activateSession fails before setSession', async () => {
    const closed: string[] = [];
    const deleted: string[] = [];
    let rolledBack = 0;
    const mkWriter = (id: string) => ({
      id,
      startedAt: '2026-01-01T00:00:00.000Z',
      append: async () => {},
      close: async () => {
        closed.push(id);
      },
    });
    let current = mkWriter('sess_boot');

    const handlers = createSessionHandlers({
      config: { provider: 'p', model: 'm' },
      context: {
        meta: {},
        session: current,
        state: { replaceMessages() {}, replaceTodos() {}, setMeta() {}, deleteMeta() {} },
        readFiles: new Set(),
        fileMtimes: new Map(),
        provider: { id: 'p' },
      } as never,
      tokenCounter: { account() {}, total: () => ({}), reset() {} } as never,
      getProjectRoot: () => '/repo',
      getSession: () => current as never,
      setSession: (s) => {
        current = s as never;
      },
      getSessionStore: () =>
        ({
          create: async () => mkWriter('sess_new'),
          delete: async (id: string) => {
            deleted.push(id);
          },
          list: async () => [],
        }) as never,
      claimSession: async () => async () => {
        rolledBack++;
      },
      getAgent: (id) => {
        if (id === 'sess_new') throw new Error('agent boom');
        return undefined as never;
      },
      sessionStartPayload: async (o) => o as never,
      sendMessage: () => {},
    });

    await handlers.newSession({} as never, { type: 'session.new', payload: {} });

    expect(current.id).toBe('sess_boot');
    expect(rolledBack).toBe(1);
    expect(closed).toEqual(['sess_new']);
    expect(deleted).toEqual(['sess_new']);
  });
});
