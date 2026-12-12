import { describe, expect, it } from 'vitest';
import { decideTransition } from '../src/transition-engine.js';

describe('governance authorizationGuard fail-closed (F3132)', () => {
  const baseFacts = {
    contractApproved: true,
    planApproved: true,
    withinAutonomyEnvelope: false,
    authorization: 'none' as const,
    executionGrantValid: true,
    snapshotCurrent: true,
    requiredEvidenceSatisfied: true,
    blockingFindings: 0,
    rollbackVerified: true,
  };

  it('rejects missing or unknown authorization kinds instead of falling through as human', () => {
    for (const bad of [undefined, null, '', 'unknown_kind', 'none']) {
      const res = decideTransition({
        from: 'planned',
        to: 'authorized',
        actor: 'model',
        currentRevision: 4,
        expectedRevision: 4,
        facts: { ...baseFacts, withinAutonomyEnvelope: true, authorization: bad as never },
      });
      expect(res.allowed).toBe(false);
      if (!res.allowed) expect(res.code).toBe('authorization_missing');
    }

    expect(
      decideTransition({
        from: 'planned',
        to: 'authorized',
        actor: 'model',
        currentRevision: 4,
        expectedRevision: 4,
        facts: { ...baseFacts, authorization: 'human' },
      }).allowed,
    ).toBe(true);
  });
});
