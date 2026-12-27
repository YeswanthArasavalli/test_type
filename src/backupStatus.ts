export const BACKUP_STATUS_KEY = 'ap-typing-backup-status-v1';
export const BACKUP_REMINDER_DAYS = 7;
export const BACKUP_REMINDER_SESSIONS = 10;
export const BACKUP_SNOOZE_DAYS = 7;
export const BACKUP_SNOOZE_SESSIONS = 5;
export type BackupStatus = {
  lastBackupAt: string | null;
  sessionsAtBackup: number;
  snoozedAt?: string;
  snoozedAtSessionCount?: number;
  dismissedAt?: string;
};
export type BackupReminder = { kind: 'never' | 'stale' | 'sessions'; message: string; daysSince?: number; sessionsSince?: number };
export const emptyBackupStatus: BackupStatus = { lastBackupAt: null, sessionsAtBackup: 0 };

export function normalizeBackupStatus(raw: unknown): BackupStatus {
  if (!raw || typeof raw !== 'object') return { ...emptyBackupStatus };
  const value = raw as Partial<BackupStatus>;
  const lastBackupAt = typeof value.lastBackupAt === 'string' && Number.isFinite(Date.parse(value.lastBackupAt)) ? new Date(value.lastBackupAt).toISOString() : null;
  const sessionsAtBackup = typeof value.sessionsAtBackup === 'number' && Number.isFinite(value.sessionsAtBackup) ? Math.max(0, Math.floor(value.sessionsAtBackup)) : 0;
  const normalized: BackupStatus = { lastBackupAt, sessionsAtBackup };
  if (typeof value.snoozedAt === 'string' && Number.isFinite(Date.parse(value.snoozedAt))) normalized.snoozedAt = new Date(value.snoozedAt).toISOString();
  if (typeof value.snoozedAtSessionCount === 'number' && Number.isFinite(value.snoozedAtSessionCount)) normalized.snoozedAtSessionCount = Math.max(0, Math.floor(value.snoozedAtSessionCount));
  if (typeof value.dismissedAt === 'string' && Number.isFinite(Date.parse(value.dismissedAt))) normalized.dismissedAt = new Date(value.dismissedAt).toISOString();
  return normalized;
}

export function loadBackupStatus(): BackupStatus {
  try {
    return normalizeBackupStatus(JSON.parse(localStorage.getItem(BACKUP_STATUS_KEY) ?? 'null'));
  } catch {
    return normalizeBackupStatus(null);
  }
}

export function persistBackupStatus(status: BackupStatus) {
  try { localStorage.setItem(BACKUP_STATUS_KEY, JSON.stringify(status)); } catch { /* storage may be unavailable; the backup download still succeeds */ }
}

export function recordBackupExported(sessionCount: number, now = new Date()): BackupStatus {
  const status: BackupStatus = { lastBackupAt: now.toISOString(), sessionsAtBackup: Math.max(0, Math.floor(Number.isFinite(sessionCount) ? sessionCount : 0)) };
  persistBackupStatus(status);
  return status;
}

export function snoozeBackupReminder(status: BackupStatus, currentSessionCount: number, now = new Date()): BackupStatus {
  const next: BackupStatus = {
    ...normalizeBackupStatus(status),
    snoozedAt: now.toISOString(),
    snoozedAtSessionCount: Math.max(0, Math.floor(Number.isFinite(currentSessionCount) ? currentSessionCount : 0)),
  };
  delete next.dismissedAt;
  persistBackupStatus(next);
  return next;
}

export function dismissBackupReminder(status: BackupStatus, now = new Date()): BackupStatus {
  const next: BackupStatus = { ...normalizeBackupStatus(status), dismissedAt: now.toISOString() };
  delete next.snoozedAt;
  delete next.snoozedAtSessionCount;
  persistBackupStatus(next);
  return next;
}

export function clearBackupStatus() {
  try { localStorage.removeItem(BACKUP_STATUS_KEY); } catch { /* ignore unavailable storage */ }
}

export function backupSnoozed(status: BackupStatus, currentSessionCount: number, now = new Date()): boolean {
  if (!status.snoozedAt) return false;
  const snoozedAt = Date.parse(status.snoozedAt);
  if (!Number.isFinite(snoozedAt)) return false;
  const days = (now.getTime() - snoozedAt) / 86_400_000;
  const sessions = currentSessionCount - (status.snoozedAtSessionCount ?? 0);
  return days < BACKUP_SNOOZE_DAYS && sessions < BACKUP_SNOOZE_SESSIONS;
}

export function backupReminder(status: BackupStatus, currentSessionCount: number, now = new Date()): BackupReminder | null {
  if (currentSessionCount <= 0) return null;
  if (status.dismissedAt) return null;
  if (backupSnoozed(status, currentSessionCount, now)) return null;
  const last = status.lastBackupAt ? Date.parse(status.lastBackupAt) : Number.NaN;
  if (!Number.isFinite(last)) {
    return {
      kind: 'never',
      message: `You have ${currentSessionCount} saved ${currentSessionCount === 1 ? 'session' : 'sessions'} stored only in this browser. Download a backup from Settings so a cleared browser or new device does not erase them.`,
    };
  }
  const daysSince = Math.max(0, Math.floor((now.getTime() - last) / 86_400_000));
  if (daysSince >= BACKUP_REMINDER_DAYS) {
    return { kind: 'stale', daysSince, message: `Your last backup was ${daysSince} days ago. Download a fresh backup from Settings.` };
  }
  const sessionsSince = currentSessionCount - status.sessionsAtBackup;
  if (sessionsSince >= BACKUP_REMINDER_SESSIONS) {
    return { kind: 'sessions', sessionsSince, message: `You have saved ${sessionsSince} sessions since your last backup. Download a fresh backup from Settings.` };
  }
  return null;
}

export function formatLastBackup(status: BackupStatus): string {
  if (!status.lastBackupAt) return 'Never on this device';
  const date = new Date(status.lastBackupAt);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : 'Never on this device';
}
