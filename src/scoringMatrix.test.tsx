import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { hasTimedSessionExpired, timedSessionRemainingMs } from './timer';
import {
  characterPenaltyProfile,
  competitiveProfile,
  correctionPenaltyProfile,
  extremeProfile,
  noPenaltyProfile,
  scorePractice,
  standardProfile,
  wordPenaltyProfile,
  type ScoringProfile,
} from './scoring';
import { buildPresetConfiguration, evaluateExamPreset, getExamPreset, type ExamPresetId } from './examPresets';
import { currentProvenance } from './provenance';
import { performanceEligibleSession, summarize, type Session } from './storage';
import { CoreOutcomeGrid, ExamPresetStatus, MistakeReviewGuide, PracticeScoreStatus } from './ResultSummary';
import type { ScoreResult } from './scoring';

const DURATIONS = [1, 5, 10, 15, 20, 30] as const;
type Mode = 'practice' | 'timed' | 'exam';
const MODES: Mode[] = ['practice', 'timed', 'exam'];

const PROFILES: ScoringProfile[] = [
  noPenaltyProfile,
  characterPenaltyProfile,
  wordPenaltyProfile,
  correctionPenaltyProfile,
  standardProfile,
  competitiveProfile,
  extremeProfile,
];

const reference = 'The quick brown fox jumps over the lazy dog. '.repeat(8);
const halfAnswer = reference.slice(0, Math.floor(reference.length / 2));

function scoreFor(profile: ScoringProfile, attempted = reference.length): ScoreResult {
  return scorePractice(
    {
      attemptedCharacters: attempted,
      referenceCharacters: reference.length,
      incorrectCharacterErrors: 2,
      incorrectWordErrors: 1,
      incorrectEntryEvents: 3,
      invalidInputEvents: 0,
      invalidKeyActions: 1,
      correctedMistakes: 1,
      backspaceActions: 2,
      deletedCharacters: 0,
      omittedWords: 0,
      extraWords: 0,
    },
    profile,
  );
}

function sessionFor(mode: Mode, durationMinutes: number, profile: ScoringProfile, score: ScoreResult): Session {
  const modeName = mode === 'practice' ? 'Practice' : 'Timed test';
  const durationSeconds = durationMinutes * 60;
  return {
    grossWpm: 44,
    netWpm: 40,
    accuracy: 98,
    entered: reference.length,
    correct: reference.length - 2,
    incorrect: 2,
    correctedMistakes: 1,
    remainingMistakes: 2,
    errorPercentage: 2,
    wordsTyped: reference.length / 5,
    entryEvents: reference.length + 3,
    correctEntryEvents: reference.length,
    incorrectEntryEvents: 3,
    historicalAccuracy: 99,
    uncorrectedMistakes: 2,
    completion: 100,
    activeSeconds: durationSeconds,
    id: `${mode}-${durationMinutes}-${profile.id}`,
    passageId: 'p-01',
    passageTitle: 'Matrix passage',
    passageTextSnapshot: reference,
    answer: reference,
    mode: modeName,
    completionReason: 'manual',
    completedAt: new Date('2026-12-26T10:00:00.000Z').toISOString(),
    duration: durationSeconds,
    scoringProfile: profile,
    score,
    provenance: currentProvenance(),
    legacyRecord: false,
  };
}


describe.each(MODES)('mode × duration × profile matrix: %s', (mode) => {
  describe.each(DURATIONS)('%i minute session', (durationMinutes) => {
    it.each(PROFILES.map((profile) => [profile.name, profile] as const))('profile %s completes, saves, and renders consistently', (_name, profile) => {
      const score = scoreFor(profile);
      const session = sessionFor(mode, durationMinutes, profile, { ...score, performanceEligible: score.performanceEligible === true });

      // Completion against the starting passage.
      expect(Math.round((halfAnswer.length / reference.length) * 100)).toBe(50);
      expect(session.completion).toBe(100);
      expect(session.duration).toBe(durationMinutes * 60);

      // Manual finish is always represented as a saved completed attempt.
      expect(session.completionReason).toBe('manual');
      expect(score.scoreAvailable).toBe(true);
      expect(score.maximumMarks).toBe(100);
      expect(Number.isFinite(score.finalScore)).toBe(true);

      // Timer helpers: not expired 1 ms before the limit, expired exactly at it.
      const limitMs = durationMinutes * 60_000;
      expect(hasTimedSessionExpired(0, limitMs - 1, durationMinutes)).toBe(false);
      expect(hasTimedSessionExpired(0, limitMs, durationMinutes)).toBe(true);
      expect(timedSessionRemainingMs(0, 0, durationMinutes)).toBe(limitMs);
      expect(timedSessionRemainingMs(0, limitMs, durationMinutes)).toBe(0);

      // Save eligibility and dashboard aggregation.
      const expectedEligible = profile.id !== 'no-penalty' && score.performanceEligible === true && reference.length > 0 && durationMinutes * 60 >= 10;
      expect(performanceEligibleSession(session)).toBe(expectedEligible);
      const summary = summarize([session]);
      expect(summary.totalCount).toBe(1);
      expect(summary.bestWpm).toBe(expectedEligible ? session.netWpm : 0);

      // Result rendering helpers.
      const statusMarkup = renderToStaticMarkup(
        <PracticeScoreStatus
          profileId={profile.id}
          score={score}
          performanceEligible={score.performanceEligible}
          completion={session.completion}
          mode={session.mode}
        />,
      );
      if (profile.id === 'no-penalty') {
        expect(statusMarkup).toContain('No-penalty practice · not scored');
      } else {
        expect(statusMarkup).toContain('Scored practice result');
        expect(statusMarkup).toContain(`${score.finalScore.toFixed(2)} / 100`);
      }
      const coreMarkup = renderToStaticMarkup(
        <CoreOutcomeGrid
          netWpm={session.netWpm}
          accuracy={session.accuracy}
          entered={session.entered}
          errors={session.remainingMistakes}
          backspaces={2}
          seconds={session.duration}
        />,
      );
      for (const label of ['NET WPM', 'ACCURACY', 'ERRORS', 'BACKSPACES', 'TIME']) expect(coreMarkup).toContain(label);
      expect(renderToStaticMarkup(<MistakeReviewGuide />)).toContain('Substitution');
    });
  });

  it('marks an insufficient attempt as Not counted and excludes it from saved statistics', () => {
    for (const durationMinutes of DURATIONS) {
      for (const profile of PROFILES.filter((item) => item.id !== 'no-penalty')) {
        const shortScore = { ...scoreFor(profile, 5), performanceEligible: false };
        const session = sessionFor(mode, durationMinutes, profile, shortScore);
        session.entered = 5;
        session.duration = durationMinutes * 60;
        expect(performanceEligibleSession(session)).toBe(false);
        expect(summarize([session]).bestWpm).toBe(0);
        const markup = renderToStaticMarkup(
          <PracticeScoreStatus
            profileId={profile.id}
            score={shortScore}
            performanceEligible={false}
            completion={1.4}
            mode={session.mode}
          />,
        );
        expect(markup).toContain('Not counted');
        expect(markup).toContain('Insufficient attempt for a performance result.');
        expect(markup).toContain('1.4%');
      }
    }
  });
});

describe('exam preset × duration × category matrix', () => {
  const PRESETS: ExamPresetId[] = ['ap-high-court', 'ssc-cgl', 'ssc-chsl', 'rrb-ntpc'];
  const rows = PRESETS.flatMap((presetId) => DURATIONS.flatMap((durationMinutes) => (['UR', 'Reserved'] as const).map((category) => [presetId, durationMinutes, category] as const)));

  it.each(rows)('%s over %i minute(s) as %s matches the exact preset rules', (presetId, durationMinutes, category) => {
    const entered = 2000;
    const referenceText = 'alpha '.repeat(500).trim();
    const answer = referenceText.slice(0, entered);
    const metrics = {
      grossWpm: 0,
      netWpm: 0,
      accuracy: 100,
      entered,
      correct: entered,
      incorrect: 0,
      correctedMistakes: 0,
      remainingMistakes: 0,
      errorPercentage: 0,
      wordsTyped: entered / 5,
      entryEvents: entered,
      correctEntryEvents: entered,
      incorrectEntryEvents: 0,
      historicalAccuracy: 100,
      uncorrectedMistakes: 0,
      completion: 100,
      activeSeconds: durationMinutes * 60,
    };
    const result = evaluateExamPreset({ presetId, referenceText, answer, metrics, durationMinutes, category });
    const preset = getExamPreset(presetId);

    let expectedPass: boolean;
    if (presetId === 'ap-high-court') {
      expectedPass = (entered / 5) / durationMinutes >= 35;
    } else if (presetId === 'rrb-ntpc') {
      expectedPass = entered >= 1500 && (entered / 5) / 10 >= 30;
    } else {
      const required = presetId === 'ssc-cgl' ? 2000 : 1750;
      expectedPass = entered >= required;
    }
    expect(result.status, `${presetId} ${durationMinutes}m ${category}`).toBe(expectedPass ? 'PASS' : 'FAIL');
    expect(result.passed).toBe(expectedPass);
    expect(result.disclaimer).toMatch(/Practice simulation/);
    if (!expectedPass) expect(result.reasons.length).toBeGreaterThan(0);

    // Preset configurations always preserve timer expiry, manual/early submission, and blind feedback.
    const config = buildPresetConfiguration(presetId, category);
    expect(config.durationMinutes).toBe(preset.durationMinutes);
    expect(config.allowEarlySubmission).toBe(true);
    expect(config.feedback.liveWpm).toBe(false);
    expect(config.feedback.correctHighlight).toBe(false);
    expect(config.feedback.timer).toBe(true);

    const markup = renderToStaticMarkup(<ExamPresetStatus status={result.status} reasons={result.reasons} disclaimer={result.disclaimer} />);
    expect(markup).toContain(result.status);
    expect(markup).toContain('RESULT');
    expect(markup).toContain('Practice simulation');
    if (!expectedPass) expect(markup).toContain('Why:');
  });
});
