export type InterruptionPlan = { enabled: boolean; durationSeconds: number; count: number; timing: 'fixed' | 'random' };
export type InterruptionWindow = { startSecond: number; endSecond: number };
export function planInterruptions(totalSeconds: number, plan: InterruptionPlan, seed = 1): InterruptionWindow[] {
  if (!plan.enabled || totalSeconds <= 0) return [];
  const duration = Math.max(15, Math.min(60, Math.floor(plan.durationSeconds)));
  const count = Math.max(1, Math.min(3, Math.floor(plan.count), Math.max(1, Math.floor(totalSeconds / duration))));
  const usable = Math.max(1, totalSeconds - duration);
  let state = (Math.floor(seed) >>> 0) || 1;
  const random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x1_0000_0000; };
  const result: InterruptionWindow[] = [];
  for (let i = 0; i < count; i++) {
    const nominal = usable * (i + 1) / (count + 1);
    const spread = plan.timing === 'random' ? (random() - 0.5) * Math.min(usable / count, 90) : 0;
    const previousEnd = result.at(-1)?.endSecond ?? 0;
    const latestStart = totalSeconds - duration * (count - i);
    const startSecond = Math.max(1, previousEnd, Math.min(latestStart, Math.round(nominal + spread)));
    result.push({ startSecond, endSecond: startSecond + duration });
  }
  return result;
}
export function interruptionLoss(windows: InterruptionWindow[], elapsedSeconds: number) {
  return windows.filter((window) => elapsedSeconds >= window.startSecond).reduce((sum, window) => sum + Math.min(window.endSecond, elapsedSeconds) - window.startSecond, 0);
}
