import { beforeEach, describe, expect, it } from 'vitest';
import { BACKUP_STATUS_KEY, backupReminder, clearBackupStatus, dismissBackupReminder, emptyBackupStatus, formatLastBackup, loadBackupStatus, normalizeBackupStatus, recordBackupExported, snoozeBackupReminder } from './backupStatus';

const now = new Date('2026-12-25T12:00:00.000Z');

describe('local backup reminders', () => {
  beforeEach(() => localStorage.clear());

  it('starts empty and tolerates malformed stored values', () => {
    expect(loadBackupStatus()).toEqual(emptyBackupStatus);
    localStorage.setItem(BACKUP_STATUS_KEY, '{not json');
    expect(loadBackupStatus()).toEqual(emptyBackupStatus);
    expect(normalizeBackupStatus({ lastBackupAt: 'nope', sessionsAtBackup: -4 })).toEqual({ lastBackupAt: null, sessionsAtBackup: 0 });
    expect(normalizeBackupStatus({ lastBackupAt: '2026-12-20T00:00:00.000Z', sessionsAtBackup: 12.9 })).toEqual({ lastBackupAt: '2026-12-20T00:00:00.000Z', sessionsAtBackup: 12 });
  });

  it('records an export and reloads it, and clears on request', () => {
    const status = recordBackupExported(7, now);
    expect(status).toEqual({ lastBackupAt: now.toISOString(), sessionsAtBackup: 7 });
    expect(loadBackupStatus()).toEqual(status);
    expect(formatLastBackup(status)).not.toBe('Never on this device');
    clearBackupStatus();
    expect(loadBackupStatus()).toEqual(emptyBackupStatus);
    expect(formatLastBackup(emptyBackupStatus)).toBe('Never on this device');
  });

  it('never reminds when there are no saved sessions', () => {
    expect(backupReminder(emptyBackupStatus, 0, now)).toBeNull();
  });

  it('reminds when sessions were never backed up, when the backup is stale, or after enough new sessions', () => {
    expect(backupReminder(emptyBackupStatus, 1, now)).toMatchObject({ kind: 'never' });
    expect(backupReminder(emptyBackupStatus, 1, now)?.message).toContain('1 saved session');
    expect(backupReminder(emptyBackupStatus, 4, now)?.message).toContain('4 saved sessions');

    const recent = recordBackupExported(3, new Date('2026-12-24T12:00:00.000Z'));
    expect(backupReminder(recent, 3, now)).toBeNull();
    expect(backupReminder(recent, 12, now)).toBeNull();
    expect(backupReminder(recent, 13, now)).toMatchObject({ kind: 'sessions', sessionsSince: 10 });

    const stale = recordBackupExported(3, new Date('2026-12-17T12:00:00.000Z'));
    expect(backupReminder(stale, 3, now)).toMatchObject({ kind: 'stale', daysSince: 8 });
    expect(backupReminder(stale, 3, now)?.message).toContain('8 days ago');

    const yesterday = recordBackupExported(3, new Date('2026-12-24T13:00:00.000Z'));
    expect(backupReminder(yesterday, 3, new Date('2026-12-25T13:00:00.000Z'))).toBeNull();
  });

  it('snoozes for five sessions or seven days and dismisses persistently', () => {
    const staleAt = new Date('2026-12-17T12:00:00.000Z');
    const stale = recordBackupExported(3, staleAt);
    expect(backupReminder(stale, 3, now)).toMatchObject({ kind: 'stale' });
    const snoozed = snoozeBackupReminder(stale, 3, now);
    expect(loadBackupStatus()).toMatchObject(snoozed);
    expect(backupReminder(snoozed, 3, now)).toBeNull();
    expect(backupReminder(snoozed, 7, new Date('2026-12-31T12:00:00.000Z'))).toBeNull();
    expect(backupReminder(snoozed, 8, now)).toMatchObject({ kind: 'stale' });
    expect(backupReminder(snoozed, 3, new Date('2027-01-02T12:00:00.000Z'))).toMatchObject({ kind: 'stale' });
    const dismissed = dismissBackupReminder(stale, now);
    expect(loadBackupStatus()).toMatchObject(dismissed);
    expect(backupReminder(dismissed, 30, new Date('2027-03-01T12:00:00.000Z'))).toBeNull();
    const reexported = recordBackupExported(9, now);
    expect(reexported).toEqual({ lastBackupAt: now.toISOString(), sessionsAtBackup: 9 });
    expect(backupReminder(reexported, 9, now)).toBeNull();
  });
});
