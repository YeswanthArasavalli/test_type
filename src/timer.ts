export function hasTimedSessionExpired(startedAt: number, now: number, durationMinutes: number): boolean {
  return durationMinutes > 0 && now - startedAt >= durationMinutes * 60_000;
}

export function timedSessionRemainingMs(startedAt: number, now: number, durationMinutes: number): number {
  return Math.max(0, durationMinutes * 60_000 - (now - startedAt));
}
