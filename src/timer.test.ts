import { describe, expect, it } from 'vitest';
import { hasTimedSessionExpired, timedSessionRemainingMs } from './timer';

describe('timed session deadline', () => {
  it('expires exactly at the configured deadline', () => {
    expect(hasTimedSessionExpired(10_000, 69_999, 1)).toBe(false);
    expect(hasTimedSessionExpired(10_000, 70_000, 1)).toBe(true);
  });

  it('reports remaining time without going below zero', () => {
    expect(timedSessionRemainingMs(10_000, 25_000, 1)).toBe(45_000);
    expect(timedSessionRemainingMs(10_000, 80_000, 1)).toBe(0);
  });

  it('never expires an untimed session', () => {
    expect(hasTimedSessionExpired(10_000, 9_000_000, 0)).toBe(false);
  });
});
