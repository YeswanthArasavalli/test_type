import { beforeEach, describe, expect, it } from 'vitest';
import { validateCustomPassage } from './customPassages';
import { filterAnalyticsRecords, unifyRecords } from './analytics';
import { filterPassages, type Passage } from './passages';
import { buildBackup, clearUserData, readCustomPassages, readExams, readSessions, restoreBackup, saveCustomPassage, saveExam, saveSession, type CustomPassage, type Session, type StoredExam } from './storage';

const baseMetrics = { grossWpm: 20, netWpm: 18, accuracy: 90, entered: 100, correct: 90, incorrect: 10, correctedMistakes: 2, remainingMistakes: 10, errorPercentage: 10, wordsTyped: 20, entryEvents: 103, correctEntryEvents: 101, incorrectEntryEvents: 2, historicalAccuracy: 98.1, uncorrectedMistakes: 0, completion: 40, activeSeconds: 30 };
const session = (id: string, hardCopy?: boolean): Session => ({ ...baseMetrics, id, passageId: 'p-01', passageTitle: 'One', mode: 'Practice', completedAt: '2026-12-01T00:00:00.000Z', duration: 30, ...(hardCopy === undefined ? {} : { hardCopy }) });
const exam = (id: string, hardCopy?: boolean): StoredExam => ({ id, status: 'completed', startedAt: '2026-12-01T00:00:00.000Z', finishedAt: '2026-12-01T00:10:00.000Z', passageId: 'p-01', passageTitle: 'One', configuration: {}, answer: 'answer', reason: 'manual', metrics: baseMetrics, intervals: [], mode: 'exam', weaknessSummary: [], ...(hardCopy === undefined ? {} : { hardCopy }) });

async function reset() {
  localStorage.clear();
  await clearUserData();
}

describe('hard-copy passages and sessions', () => {
  beforeEach(reset);

  it('records the hard-copy answer when validating a custom passage and defaults to No', () => {
    const base = { title: 'Chamber Note', category: 'Legal & Court Drafting', difficulty: 'Advanced', text: 'The registry shall verify every annexure before the matter is placed before the Bench.' };
    expect(validateCustomPassage({ ...base, hardCopy: true }).hardCopy).toBe(true);
    expect(validateCustomPassage(base).hardCopy).toBe(false);
    expect(validateCustomPassage({ ...base, hardCopy: false }).hardCopy).toBe(false);
  });

  it('preserves hard-copy tags through JSON backup export, clear, and restore', async () => {
    const custom: CustomPassage = { id: 'custom-hard', title: 'Printed circular', category: 'Government Circulars & Official Notices', difficulty: 'Intermediate', text: 'All district offices shall display this circular on the notice board and acknowledge receipt.', origin: 'custom', hardCopy: true, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' };
    await saveCustomPassage(custom);
    await saveSession(session('hard-session', true));
    await saveSession(session('screen-session', false));
    await saveExam(exam('hard-exam', true));
    await saveExam(exam('legacy-exam'));

    const backup = await buildBackup();
    await clearUserData();
    await restoreBackup(JSON.parse(JSON.stringify(backup)));

    expect((await readCustomPassages()).find((item) => item.id === 'custom-hard')?.hardCopy).toBe(true);
    expect((await readSessions()).find((item) => item.id === 'hard-session')?.hardCopy).toBe(true);
    expect((await readSessions()).find((item) => item.id === 'screen-session')?.hardCopy).toBe(false);
    expect((await readExams()).find((item) => item.id === 'hard-exam')?.hardCopy).toBe(true);
    expect((await readExams()).find((item) => item.id === 'legacy-exam')?.hardCopy).toBe(false);
  });

  it('filters analytics records by typed source without mixing on-screen and hard-copy sessions', async () => {
    await saveSession(session('hard-session', true));
    await saveSession(session('screen-session', false));
    await saveExam(exam('hard-exam', true));
    const rows = unifyRecords(await readSessions(), await readExams());
    expect(rows.map((row) => [row.id, row.hardCopy]).sort()).toEqual([['hard-exam', true], ['hard-session', true], ['screen-session', false]]);
    const hard = filterAnalyticsRecords(rows, { period: 'all', type: 'all', source: 'hard-copy' });
    expect(hard.map((row) => row.id).sort()).toEqual(['hard-exam', 'hard-session']);
    const screen = filterAnalyticsRecords(rows, { period: 'all', type: 'all', source: 'on-screen' });
    expect(screen.map((row) => row.id).sort()).toEqual(['screen-session']);
    expect(filterAnalyticsRecords(rows, { period: 'all', type: 'all', source: 'all' })).toHaveLength(3);
  });

  it('filters built-in passage pools by hard-copy availability', () => {
    const pool: Passage[] = [
      { id: 'screen', title: 'Screen', category: 'General Formal English', difficulty: 'Intermediate', text: 'On screen text.', tier: 'Short', hardCopy: false },
      { id: 'printed', title: 'Printed', category: 'General Formal English', difficulty: 'Advanced', text: 'Printed text.', tier: 'Short', hardCopy: true },
    ];
    expect(filterPassages('All', 'All', 'All lengths', 'Hard Copy', pool).map((p) => p.id)).toEqual(['printed']);
    expect(filterPassages('All', 'All', 'All lengths', 'On-Screen', pool).map((p) => p.id)).toEqual(['screen']);
    expect(filterPassages('All', 'All', 'All lengths', 'All', pool)).toHaveLength(2);
  });
});
