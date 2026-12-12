import { describe, expect, it } from 'vitest';
import { isTokenExpired } from '../src/auth-store.js';

describe('isTokenExpired clockSkewMs tolerance and NaN handling (F3139)', () => {
  const exp = Date.parse('2026-07-19T12:00:00.000Z');
  const token = { expiresAt: new Date(exp).toISOString() };

  it('adds clockSkewMs as post-expiry grace and never rejects unexpired tokens early', () => {
    expect(isTokenExpired(token, exp - 10_000, 30_000)).toBe(false);
    expect(isTokenExpired(token, exp + 10_000, 30_000)).toBe(false);
    expect(isTokenExpired(token, exp + 30_000, 30_000)).toBe(true);
    expect(isTokenExpired(token, exp + 30_001, 30_000)).toBe(true);
  });

  it('fails closed when clockSkewMs is NaN or non-finite', () => {
    expect(isTokenExpired(token, exp + 1, Number.NaN)).toBe(true);
    expect(isTokenExpired(token, exp + 1, Number.POSITIVE_INFINITY)).toBe(true);
  });
});
