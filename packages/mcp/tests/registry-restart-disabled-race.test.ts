import { EventBus } from '@wrongstack/contracts/kernel';
import { afterEach, describe, expect, it } from 'vitest';
import { MCPClient } from '../src/client.js';
import { MCPRegistry } from '../src/registry.js';

function gate() {
  let release!: () => void;
  let enter!: () => void;
  const pending = new Promise<void>((r) => {
    release = r;
  });
  const ready = new Promise<void>((r) => {
    enter = r;
  });
  return {
    ready,
    release,
    wait: async () => {
      enter();
      await pending;
    },
  };
}

describe('MCPRegistry disabled restart ownership fence (F3126)', () => {
  const origConnect = MCPClient.prototype.connect;
  const origClose = MCPClient.prototype.close;
  const origListTools = MCPClient.prototype.listTools;
  const origMeta = MCPClient.prototype.getServerMetadata;

  afterEach(() => {
    MCPClient.prototype.connect = origConnect;
    MCPClient.prototype.close = origClose;
    MCPClient.prototype.listTools = origListTools;
    MCPClient.prototype.getServerMetadata = origMeta;
  });

  it('does not overwrite a newer live server when a superseded disabling restart finishes', async () => {
    const log = { info() {}, warn() {}, error() {}, debug() {} } as never;
    const toolRegistry = { register() {}, unregister() {}, list: () => [] } as never;
    const registry = new MCPRegistry({
      toolRegistry,
      events: new EventBus(),
      idleTimeoutMs: 0,
      log,
    });
    const closeGate = gate();
    const closedCommands: string[] = [];

    MCPClient.prototype.connect = async function () {
      (this as unknown as { state: string }).state = 'connected';
    };
    MCPClient.prototype.close = async function () {
      if (this.opts.command === 'first') await closeGate.wait();
      closedCommands.push(this.opts.command ?? '');
      (this as unknown as { state: string }).state = 'disconnected';
    };
    MCPClient.prototype.listTools = () => [
      { name: 'ping', inputSchema: { type: 'object', properties: {} } },
    ];
    MCPClient.prototype.getServerMetadata = () => undefined;

    const cfg = { name: 'fixture', transport: 'stdio' as const, command: 'first' };
    await registry.start(cfg);

    const disabling = registry.restart('fixture', { ...cfg, enabled: false });
    await closeGate.ready;

    await registry.restart('fixture', { ...cfg, command: 'second', enabled: true });
    await registry.ensureConnected('fixture');

    closeGate.release();
    await disabling;

    expect(registry.health()).toEqual([{ name: 'fixture', alive: true }]);
    await registry.stopAll();
    expect(closedCommands).toContain('second');
  });
});
