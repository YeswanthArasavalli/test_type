export const BACKUP_STATUS_KEY = 'ap-typing-backup-status-v1';
export const BACKUP_REMINDER_DAYS = 7;
export const BACKUP_REMINDER_SESSIONS = 5;
export type BackupStatus = { lastBackupAt: string | null; sessionsAtBackup: number };
export type BackupReminder = { kind: 'never' | 'stale' | 'sessions'; message: string; daysSince?: number; sessionsSince?: number };
export const emptyBackupStatus: BackupStatus = { lastBackupAt: null, sessionsAtBackup: 0 };

export function normalizeBackupStatus(raw: unknown): BackupStatus {
  if (!raw || typeof raw !== 'object') return { ...emptyBackupStatus };
  const value = raw as Partial<BackupStatus>;
  const lastBackupAt = typeof value.lastBackupAt === 'string' && Number.isFinite(Date.parse(value.lastBackupAt)) ? new Date(value.lastBackupAt).toISOString() : null;
  const sessionsAtBackup = typeof value.sessionsAtBackup === 'number' && Number.isFinite(value.sessionsAtBackup) ? Math.max(0, Math.floor(value.sessionsAtBackup)) : 0;
  return { lastBackupAt, sessionsAtBackup };
}

export function loadBackupStatus(): BackupStatus {
  try {
    return normalizeBackupStatus(JSON.parse(localStorage.getItem(BACKUP_STATUS_KEY) ?? 'null'));
  } catch {
    return normalizeBackupStatus(null);
  }
}

export function recordBackupExported(sessionCount: number, now = new Date()): BackupStatus {
  const status: BackupStatus = { lastBackupAt: now.toISOString(), sessionsAtBackup: Math.max(0, Math.floor(Number.isFinite(sessionCount) ? sessionCount : 0)) };
  try { localStorage.setItem(BACKUP_STATUS_KEY, JSON.stringify(status)); } catch { /* storage may be unavailable; the backup download still succeeds */ }
  return status;
}

export function clearBackupStatus() {
  try { localStorage.removeItem(BACKUP_STATUS_KEY); } catch { /* ignore unavailable storage */ }
}

export function backupReminder(status: BackupStatus, currentSessionCount: number, now = new Date()): BackupReminder | null {
  if (currentSessionCount <= 0) return null;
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
