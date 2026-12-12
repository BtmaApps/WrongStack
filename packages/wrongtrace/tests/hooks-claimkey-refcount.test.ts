import { afterEach, describe, expect, it } from 'vitest';
import { resetWrongTraceGate } from '../src/gate.js';
import { createWrongTraceHookPair } from '../src/hooks.js';

describe('wrongtrace claimKey sessionId normalization (F3129)', () => {
  const origFetch = globalThis.fetch;
  const origUrl = process.env.WRONGTRACE_URL;

  afterEach(() => {
    globalThis.fetch = origFetch;
    if (origUrl === undefined) delete process.env.WRONGTRACE_URL;
    else process.env.WRONGTRACE_URL = origUrl;
  });

  it('shares the same refcount key when one pair omits input.sessionId and another passes it', async () => {
    resetWrongTraceGate();
    process.env.WRONGTRACE_URL = 'http://localhost:3999';
    let daemonOwner: string | undefined;
    let unlockCalls = 0;

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/health')) {
        return new Response(JSON.stringify({ ok: true, socket_path: '' }), { status: 200 });
      }
      if (url.includes('/api/file/health')) {
        return new Response(
          JSON.stringify({ is_locked: Boolean(daemonOwner), lock_owner: daemonOwner }),
          { status: 200 },
        );
      }
      if (url.endsWith('/api/guardrail/lock')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { owner?: string };
        daemonOwner = body.owner;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url.endsWith('/api/guardrail/unlock')) {
        unlockCalls++;
        daemonOwner = undefined;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    const SESSION = 'sess-f3129-test';
    const FILE = '/tmp/project/f3129.ts';
    const leader = createWrongTraceHookPair(() => SESSION);
    const worker = createWrongTraceHookPair(() => SESSION);

    const leaderInput = { toolName: 'edit', toolInput: { path: FILE } };
    const workerInput = { toolName: 'edit', toolInput: { path: FILE }, sessionId: SESSION };

    await leader.preToolUse(leaderInput);
    await worker.preToolUse(workerInput);
    await worker.postToolUse(workerInput);

    expect(daemonOwner).toBe(`wrongstack:${SESSION}`);
    expect(unlockCalls).toBe(0);

    await leader.postToolUse(leaderInput);
    expect(daemonOwner).toBeUndefined();
    expect(unlockCalls).toBe(1);
  });
});
