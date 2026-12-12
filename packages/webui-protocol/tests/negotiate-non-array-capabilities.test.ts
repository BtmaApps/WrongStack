import { describe, expect, it } from 'vitest';
import { decodeProtocolFrame } from '../src/decoder.js';
import { negotiateProtocol } from '../src/version.js';

describe('negotiateProtocol non-iterable protocolCapabilities (F3138)', () => {
  it('returns empty capabilities instead of throwing on non-array protocolCapabilities', () => {
    const raw = JSON.stringify({
      type: 'session.start',
      payload: { protocolVersion: 1, protocolCapabilities: {} },
    });
    const decoded = decodeProtocolFrame(raw, 'server');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      const negotiated = negotiateProtocol(
        (decoded.message as { payload: Record<string, unknown> }).payload as never,
      );
      expect(negotiated.compatible).toBe(true);
      expect(negotiated.capabilities).toEqual([]);
    }

    for (const bad of [123, true, null, 'chronicle.query']) {
      const negotiated = negotiateProtocol({
        protocolVersion: 1,
        protocolCapabilities: bad as never,
      });
      expect(negotiated.compatible).toBe(true);
      expect(negotiated.capabilities).toEqual([]);
    }
  });
});
