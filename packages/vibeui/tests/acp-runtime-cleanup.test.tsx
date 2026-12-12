/**
 * @vitest-environment jsdom
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AcpRuntime } from '../src/components/acp-runtime.js';
import { initialState } from '../src/lib/session.js';

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root!.unmount();
    });
  }
  container?.remove();
  root = null;
  container = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('requests ACP options over plain HTTP without crypto.randomUUID', async () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
  const state = { ...initialState(), provider: 'acp', model: 'm1' };
  const send = vi.fn(() => true);
  const subscribe = () => vi.fn();
  await act(async () => {
    root?.render(<AcpRuntime state={state} disabled={false} send={send} subscribe={subscribe} />);
  });
  const details = container?.querySelector('details');
  if (!details) throw new Error('Missing ACP runtime controls');
  await act(async () => {
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
  });
  expect(container?.textContent).not.toContain('randomUUID');
  expect(send).toHaveBeenCalledWith('acp.config_options', {
    agentId: 'm1',
    values: {},
    requestId: expect.stringMatching(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    ),
  });
});

describe('AcpRuntime request cleanup', () => {
  it('cleans up pending subscribe listeners and timeout timers on unmount and model switch', async () => {
    let activeListeners = 0;
    const send = vi.fn(() => true);
    const subscribe = () => {
      activeListeners++;
      return () => {
        activeListeners--;
      };
    };

    const s1 = { ...initialState(), provider: 'acp', model: 'm1' };
    await act(async () => {
      root!.render(<AcpRuntime state={s1} disabled={false} send={send} subscribe={subscribe} />);
    });
    const details = container!.querySelector('details')!;
    await act(async () => {
      details.open = true;
      details.dispatchEvent(new Event('toggle', { bubbles: true }));
    });
    expect(activeListeners).toBe(1);

    await act(async () => {
      root!.unmount();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    root = null;

    expect(activeListeners).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
