import { describe, expect, it } from 'vitest';
import { interruptionLoss, planInterruptions } from './interruptions';
describe('optional examination interruptions', () => {
  it('is disabled by default and supports deterministic fixed and seeded randomized plans', () => {
    expect(planInterruptions(600, { enabled: false, durationSeconds: 30, count: 1, timing: 'fixed' })).toEqual([]);
    expect(planInterruptions(600, { enabled: true, durationSeconds: 30, count: 2, timing: 'fixed' })).toEqual([{ startSecond: 190, endSecond: 220 }, { startSecond: 380, endSecond: 410 }]);
    expect(planInterruptions(600, { enabled: true, durationSeconds: 30, count: 2, timing: 'random' }, 42)).toEqual(planInterruptions(600, { enabled: true, durationSeconds: 30, count: 2, timing: 'random' }, 42));
  });
  it('counts only lost seconds that have elapsed while leaving the examination clock independent', () => {
    const windows = planInterruptions(600, { enabled: true, durationSeconds: 30, count: 1, timing: 'fixed' });
    expect(interruptionLoss(windows, 305)).toBe(20);
    expect(interruptionLoss(windows, 320)).toBe(30);
  });
  it('prevents overlapping windows and records expiry during an active interruption', () => {
    const windows = planInterruptions(60, { enabled: true, durationSeconds: 60, count: 3, timing: 'fixed' });
    expect(windows).toEqual([{ startSecond: 1, endSecond: 61 }]);
    expect(interruptionLoss(windows, 60)).toBe(59);
    const randomized = planInterruptions(60, { enabled: true, durationSeconds: 15, count: 3, timing: 'random' }, 42);
    expect(randomized).toHaveLength(3);
    expect(randomized.every((window, index) => index === 0 || randomized[index - 1]!.endSecond <= window.startSecond)).toBe(true);
    expect(randomized.at(-1)?.endSecond).toBeLessThanOrEqual(60);
  });
});
