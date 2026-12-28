import { describe, expect, it } from 'vitest';
import { buildPresetConfiguration, examPresetScoringProfile } from './examPresets';
import {
  CURRENT_APP_VERSION,
  CURRENT_PROVENANCE_SCHEMA_VERSION,
  CURRENT_SCORING_RULES_VERSION,
  isCurrentProvenance,
} from './provenance';
import { canRecalculateExam, canRecalculateSession, recalculateExam, recalculateSession } from './recalculation';
import { standardProfile } from './scoring';
import type { Session, StoredExam } from './storage';
import type { Metrics } from './engine';

const reference = 'the quick brown fox jumps over the lazy dog';
const answer = 'the quick brown fox jumps over the lazy dag';

const baseMetrics: Metrics = {
  grossWpm: 20,
  netWpm: 18,
  accuracy: 90,
  entered: answer.length,
  correct: answer.length - 1,
  incorrect: 1,
  correctedMistakes: 0,
  remainingMistakes: 1,
  errorPercentage: 2,
  wordsTyped: 9,
  entryEvents: answer.length,
  correctEntryEvents: answer.length - 1,
  incorrectEntryEvents: 1,
  historicalAccuracy: 97.6,
  uncorrectedMistakes: 1,
  completion: 100,
  activeSeconds: 30,
};

const legacySession = (patch: Partial<Session> = {}): Session => ({
  ...baseMetrics,
  id: 'legacy-session',
  passageId: 'p-01',
  passageTitle: 'Quick brown fox',
  passageTextSnapshot: reference,
  answer,
  mode: 'Practice',
  completedAt: '2026-01-01T00:00:00.000Z',
  duration: 30,
  scoringProfile: standardProfile,
  legacyRecord: true,
  legacyReason: 'Saved before score provenance was recorded.',
  ...patch,
});

const legacyExam = (patch: Partial<StoredExam> = {}): StoredExam => ({
  id: 'legacy-exam',
  status: 'completed',
  startedAt: '2026-01-01T00:00:00.000Z',
  finishedAt: '2026-01-01T00:10:00.000Z',
  passageId: 'p-77',
  passageTitle: 'RRB practice',
  passageTextSnapshot: reference,
  answer,
  configuration: buildPresetConfiguration('ssc-cgl'),
  reason: 'timer-expired',
  metrics: { ...baseMetrics, activeSeconds: 600 },
  intervals: [],
  mode: 'exam',
  weaknessSummary: [],
  scoringProfile: examPresetScoringProfile,
  legacyRecord: true,
  legacyReason: 'Saved before score provenance was recorded.',
  ...patch,
});

describe('legacy recalculation', () => {
  it('recalculates a legacy session with saved raw inputs and stamps current provenance', () => {
    const now = new Date('2026-12-26T12:00:00.000Z');
    const session = legacySession();
    expect(canRecalculateSession(session)).toBe(true);
    const recalculated = recalculateSession(session, now);
    expect(recalculated.id).toBe(session.id);
    expect(recalculated.answer).toBe(answer);
    expect(recalculated.passageTextSnapshot).toBe(reference);
    expect(recalculated.legacyRecord).toBe(false);
    expect(recalculated.legacyReason).toBeUndefined();
    expect(recalculated.provenance).toMatchObject({
      appVersion: CURRENT_APP_VERSION,
      schemaVersion: CURRENT_PROVENANCE_SCHEMA_VERSION,
      scoringRulesVersion: CURRENT_SCORING_RULES_VERSION,
      recordedAt: now.toISOString(),
    });
    expect(isCurrentProvenance(recalculated.provenance)).toBe(true);
    expect(recalculated.score?.scoreAvailable).toBe(true);
    expect(recalculated.mistakeAnalysis?.characters).toHaveLength(1);
    expect(recalculated.score?.finalScore).toBeLessThan(100);
  });

  it('refuses to recompute legacy sessions without the original passage, answer, or scoring profile', () => {
    expect(canRecalculateSession(legacySession({ passageTextSnapshot: undefined }))).toBe(false);
    expect(canRecalculateSession(legacySession({ answer: undefined }))).toBe(false);
    expect(canRecalculateSession(legacySession({ scoringProfile: undefined }))).toBe(false);
    expect(() => recalculateSession(legacySession({ answer: undefined }))).toThrow(/does not have enough saved inputs/i);
  });

  it('recalculates a legacy exam, recomputes its exam preset result, and rejects incomplete records', () => {
    const now = new Date('2026-12-26T12:00:00.000Z');
    const exam = legacyExam();
    expect(canRecalculateExam(exam)).toBe(true);
    const recalculated = recalculateExam(exam, now);
    expect(recalculated.legacyRecord).toBe(false);
    expect(recalculated.legacyReason).toBeUndefined();
    expect(recalculated.provenance).toMatchObject({
      appVersion: CURRENT_APP_VERSION,
      schemaVersion: CURRENT_PROVENANCE_SCHEMA_VERSION,
      scoringRulesVersion: CURRENT_SCORING_RULES_VERSION,
      recordedAt: now.toISOString(),
    });
    expect(isCurrentProvenance(recalculated.provenance)).toBe(true);
    expect(recalculated.score?.scoreAvailable).toBe(true);
    expect(recalculated.presetResult).toMatchObject({ presetId: 'ssc-cgl', status: 'FAIL' });
    expect(recalculated.presetResult?.reasons.join(' ')).toMatch(/below 2000/);
    expect(recalculated.presetResult?.reasons).toHaveLength(2);
    expect(recalculated.presetResult?.reasons.join(' ')).toMatch(/above 5% cutoff \(UR\)/);

    expect(canRecalculateExam(legacyExam({ passageTextSnapshot: undefined }))).toBe(false);
    expect(canRecalculateExam(legacyExam({ answer: undefined }))).toBe(false);
    expect(() => recalculateExam(legacyExam({ passageTextSnapshot: undefined }))).toThrow(/does not have enough saved inputs/i);
  });

  it('recalculates omitted and repeated words as one word-level error instead of character explosions', () => {
    const reference = 'A clear message';
    for (const answer of ['A message', 'A clear clear message']) {
      const session = legacySession({ passageTextSnapshot: reference, answer, correctedMistakes: 0 });
      const recalculated = recalculateSession(session);
      expect(recalculated.mistakeAnalysis?.characters).toHaveLength(0);
      expect(recalculated.mistakeAnalysis?.omittedWords).toBe(answer === 'A message' ? 1 : 0);
      expect(recalculated.mistakeAnalysis?.extraWords).toBe(answer === 'A message' ? 0 : 1);
      expect(recalculated.score?.finalScore).toBe(99.5);
    }
  });

  it('can recompute a preset exam whose profile lives in the configuration snapshot', () => {
    const config = buildPresetConfiguration('ap-high-court');
    const exam = legacyExam({ configuration: config, scoringProfile: undefined, passageTextSnapshot: reference, answer });
    expect(canRecalculateExam(exam)).toBe(true);
    const recalculated = recalculateExam(exam);
    expect(recalculated.scoringProfile).toEqual(examPresetScoringProfile);
    expect(recalculated.presetResult?.presetId).toBe('ap-high-court');
  });
});
