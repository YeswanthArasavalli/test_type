import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MistakeReviewSection } from './MistakeReportView';
import { applyAnswerEdit, calculateMetrics, emptyTypingLedger, reconcileTypingLedger, type Metrics, type TypingLedger } from './engine';
import { genericExamConfiguration } from './exam';
import {
  buildPresetConfiguration,
  countFullAndHalfMistakes,
  evaluateExamPreset,
  EXAM_PRESETS,
  type ExamPresetId,
  type PresetResult,
} from './examPresets';
import { recalculateExam, recalculateSession } from './recalculation';
import { buildScoringEvidence } from './scoringEvidence';
import {
  characterPenaltyProfile,
  correctionPenaltyProfile,
  noPenaltyProfile,
  scorePractice,
  standardProfile,
  wordPenaltyProfile,
} from './scoring';
import type { Session, StoredExam } from './storage';

const REFERENCE = 'A clear message respects the record.';
const PUNCTUATION_REFERENCE = 'A clear, message respects the record.';

function typeSequentially(target: string, typed: string): TypingLedger {
  let previous = '';
  let ledger = emptyTypingLedger;
  for (const character of typed) {
    const next = previous + character;
    ledger = applyAnswerEdit(previous, next, target, ledger, {
      start: previous.length,
      end: previous.length,
      inputType: 'insertText',
    });
    previous = next;
  }
  return reconcileTypingLedger(target, previous, ledger);
}

function audit(target: string, typed: string, seconds = 60) {
  const ledger = typeSequentially(target, typed);
  const metrics = calculateMetrics(target, typed, seconds, ledger, true);
  const { evidence, mistakeAnalysis } = buildScoringEvidence(target, typed, ledger, {
    correctedMistakes: metrics.correctedMistakes,
    backspaceActions: metrics.backspaceActions ?? 0,
    deletedCharacters: metrics.deletedCharacters ?? 0,
    invalidKeyActions: 0,
  });
  return { ledger, metrics, evidence, analysis: mistakeAnalysis };
}

function presetResult(presetId: ExamPresetId, target: string, typed: string, metrics: Metrics, analysis: ReturnType<typeof audit>['analysis']): PresetResult {
  const entered = presetId === 'ssc-cgl' || presetId === 'ssc-chsl' ? 2000 : 1800;
  return evaluateExamPreset({
    presetId,
    referenceText: target,
    answer: typed,
    metrics: { ...metrics, entered },
    durationMinutes: presetId === 'ssc-cgl' ? 15 : 10,
    mistakeAnalysis: analysis,
  });
}

function presetMetric(result: PresetResult, label: string) {
  return result.metrics.find((item) => item.label === label)?.value;
}

type Scenario = {
  name: string;
  target: string;
  typed: string;
  entered: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  grossWpm: number;
  netWpm: number;
  characterTypes: string[];
  wordTypes: string[];
  omittedWords?: number;
  extraWords?: number;
  full: number;
  half: number;
  standardScore: number;
  apErrors: string;
  apNetWpm: string;
  sscFull: string;
  sscHalf: string;
  sscTotal: string;
  rrbTotal: string;
};

const SCENARIOS: Scenario[] = [
  {
    name: 'exact answer',
    target: REFERENCE,
    typed: REFERENCE,
    entered: 36, correct: 36, incorrect: 0, accuracy: 100, grossWpm: 7.2, netWpm: 7.2,
    characterTypes: [], wordTypes: [],
    full: 0, half: 0, standardScore: 100,
    apErrors: '0', apNetWpm: '36.0', sscFull: '0', sscHalf: '0', sscTotal: '0', rrbTotal: '0',
  },
  {
    name: 'skipped space',
    target: REFERENCE,
    typed: 'Aclear message respects the record.',
    entered: 35, correct: 35, incorrect: 1, accuracy: 97.2, grossWpm: 7, netWpm: 6.8,
    characterTypes: ['missing'], wordTypes: [],
    full: 0, half: 1, standardScore: 99.5,
    apErrors: '1', apNetWpm: '36.0', sscFull: '0', sscHalf: '1', sscTotal: '0.5', rrbTotal: '0.5',
  },
  {
    name: 'extra space',
    target: REFERENCE,
    typed: 'A  clear message respects the record.',
    entered: 37, correct: 36, incorrect: 1, accuracy: 97.3, grossWpm: 7.4, netWpm: 7.2,
    characterTypes: ['extra'], wordTypes: [],
    full: 0, half: 1, standardScore: 99.5,
    apErrors: '1', apNetWpm: '36.0', sscFull: '0', sscHalf: '1', sscTotal: '0.5', rrbTotal: '0.5',
  },
  {
    name: 'omitted character',
    target: REFERENCE,
    typed: 'A cler message respects the record.',
    entered: 35, correct: 35, incorrect: 1, accuracy: 97.2, grossWpm: 7, netWpm: 6.8,
    characterTypes: ['missing'], wordTypes: ['substitution'],
    full: 1, half: 0, standardScore: 99.5,
    apErrors: '1', apNetWpm: '36.0', sscFull: '1', sscHalf: '0', sscTotal: '1', rrbTotal: '1',
  },
  {
    name: 'inserted character',
    target: REFERENCE,
    typed: 'A cllear message respects the record.',
    entered: 37, correct: 36, incorrect: 1, accuracy: 97.3, grossWpm: 7.4, netWpm: 7.2,
    characterTypes: ['extra'], wordTypes: ['substitution'],
    full: 1, half: 0, standardScore: 99.5,
    apErrors: '1', apNetWpm: '36.0', sscFull: '1', sscHalf: '0', sscTotal: '1', rrbTotal: '1',
  },
  {
    name: 'skipped word',
    target: REFERENCE,
    typed: 'A message respects the record.',
    entered: 30, correct: 30, incorrect: 6, accuracy: 83.3, grossWpm: 6, netWpm: 5,
    characterTypes: ['missing', 'missing', 'missing', 'missing', 'missing', 'missing'], wordTypes: ['missing'],
    omittedWords: 1,
    full: 1, half: 0, standardScore: 97,
    apErrors: '6', apNetWpm: '35.9', sscFull: '1', sscHalf: '0', sscTotal: '1', rrbTotal: '1',
  },
  {
    name: 'extra word',
    target: REFERENCE,
    typed: 'A clear clear message respects the record.',
    entered: 42, correct: 36, incorrect: 6, accuracy: 85.7, grossWpm: 8.4, netWpm: 7.2,
    characterTypes: ['extra', 'extra', 'extra', 'extra', 'extra', 'space'], wordTypes: ['extra'],
    extraWords: 1,
    full: 1, half: 0, standardScore: 97,
    apErrors: '7', apNetWpm: '35.9', sscFull: '1', sscHalf: '0', sscTotal: '1', rrbTotal: '1',
  },
  {
    name: 'repeated word',
    target: REFERENCE,
    typed: 'A clear clear message respects the record.',
    entered: 42, correct: 36, incorrect: 6, accuracy: 85.7, grossWpm: 8.4, netWpm: 7.2,
    characterTypes: ['extra', 'extra', 'extra', 'extra', 'extra', 'space'], wordTypes: ['extra'],
    extraWords: 1,
    full: 1, half: 0, standardScore: 97,
    apErrors: '7', apNetWpm: '35.9', sscFull: '1', sscHalf: '0', sscTotal: '1', rrbTotal: '1',
  },
  {
    name: 'substituted character',
    target: REFERENCE,
    typed: 'A clxar message respects the record.',
    entered: 36, correct: 35, incorrect: 1, accuracy: 97.2, grossWpm: 7.2, netWpm: 7,
    characterTypes: ['substitution'], wordTypes: ['substitution'],
    full: 1, half: 0, standardScore: 99.5,
    apErrors: '1', apNetWpm: '36.0', sscFull: '1', sscHalf: '0', sscTotal: '1', rrbTotal: '1',
  },
  {
    name: 'capitalization error',
    target: REFERENCE,
    typed: 'a clear message respects the record.',
    entered: 36, correct: 35, incorrect: 1, accuracy: 97.2, grossWpm: 7.2, netWpm: 7,
    characterTypes: ['capitalization'], wordTypes: ['capitalization'],
    full: 0, half: 1, standardScore: 99.5,
    apErrors: '1', apNetWpm: '36.0', sscFull: '0', sscHalf: '1', sscTotal: '0.5', rrbTotal: '0.5',
  },
  {
    name: 'transposed letters',
    target: REFERENCE,
    typed: 'A claer message respects the record.',
    entered: 36, correct: 34, incorrect: 2, accuracy: 94.4, grossWpm: 7.2, netWpm: 6.8,
    characterTypes: ['transposition', 'transposition'], wordTypes: ['substitution'],
    full: 1, half: 0, standardScore: 99,
    apErrors: '2', apNetWpm: '36.0', sscFull: '1', sscHalf: '0', sscTotal: '1', rrbTotal: '1',
  },
  {
    name: 'omitted punctuation',
    target: PUNCTUATION_REFERENCE,
    typed: 'A clear message respects the record.',
    entered: 36, correct: 36, incorrect: 1, accuracy: 97.3, grossWpm: 7.2, netWpm: 7,
    characterTypes: ['missing'], wordTypes: [],
    full: 0, half: 1, standardScore: 99.5,
    apErrors: '1', apNetWpm: '36.0', sscFull: '0', sscHalf: '1', sscTotal: '0.5', rrbTotal: '0.5',
  },
  {
    name: 'extra punctuation',
    target: PUNCTUATION_REFERENCE,
    typed: 'A clear,, message respects the record.',
    entered: 38, correct: 37, incorrect: 1, accuracy: 97.4, grossWpm: 7.6, netWpm: 7.4,
    characterTypes: ['extra'], wordTypes: [],
    full: 0, half: 1, standardScore: 99.5,
    apErrors: '1', apNetWpm: '36.0', sscFull: '0', sscHalf: '1', sscTotal: '0.5', rrbTotal: '0.5',
  },
  {
    name: 'substituted punctuation',
    target: PUNCTUATION_REFERENCE,
    typed: 'A clear; message respects the record.',
    entered: 37, correct: 36, incorrect: 1, accuracy: 97.3, grossWpm: 7.4, netWpm: 7.2,
    characterTypes: ['punctuation'], wordTypes: [],
    full: 0, half: 1, standardScore: 99.5,
    apErrors: '1', apNetWpm: '36.0', sscFull: '0', sscHalf: '1', sscTotal: '0.5', rrbTotal: '0.5',
  },
];

describe('final scoring audit for isolated typing errors', () => {
  it.each(SCENARIOS)('isolates $name in metrics, mistake analysis, practice scores, and all four exam presets', (scenario) => {
    const { metrics, evidence, analysis } = audit(scenario.target, scenario.typed);

    expect(metrics).toMatchObject({
      entered: scenario.entered,
      correct: scenario.correct,
      incorrect: scenario.incorrect,
      accuracy: scenario.accuracy,
      grossWpm: scenario.grossWpm,
      netWpm: scenario.netWpm,
    });
    expect(analysis.characters.map((item) => item.type)).toEqual(scenario.characterTypes);
    expect(analysis.words.map((item) => item.type)).toEqual(scenario.wordTypes);
    expect(analysis.omittedWords).toBe(scenario.omittedWords ?? 0);
    expect(analysis.extraWords).toBe(scenario.extraWords ?? 0);
    expect(countFullAndHalfMistakes(analysis)).toEqual({ full: scenario.full, half: scenario.half });
    expect(evidence.incorrectCharacterErrors).toBe(scenario.incorrect);
    expect(scorePractice(evidence, standardProfile).finalScore).toBe(scenario.standardScore);
    expect(scorePractice(evidence, noPenaltyProfile).finalScore).toBe(100);
    expect(scorePractice(evidence, characterPenaltyProfile).finalScore).toBe(Math.round((100 - scenario.incorrect * 0.25) * 100) / 100);
    expect(scorePractice(evidence, wordPenaltyProfile).finalScore).toBe(Math.round((100 - scenario.wordTypes.filter((type) => type === 'substitution' || type === 'transposition' || type === 'capitalization').length) * 100) / 100);
    expect(scorePractice(evidence, correctionPenaltyProfile).finalScore).toBe(100);

    const ap = presetResult('ap-high-court', scenario.target, scenario.typed, metrics, analysis);
    expect(presetMetric(ap, 'Errors (incl. split words)')).toBe(scenario.apErrors);
    expect(presetMetric(ap, 'Net WPM')).toBe(scenario.apNetWpm);

    const cgl = presetResult('ssc-cgl', scenario.target, scenario.typed, metrics, analysis);
    expect(presetMetric(cgl, 'Key depressions')).toBe('2000 / 2000');
    expect(presetMetric(cgl, 'Full mistakes')).toBe(scenario.sscFull);
    expect(presetMetric(cgl, 'Half mistakes')).toBe(scenario.sscHalf);
    expect(presetMetric(cgl, 'Total mistakes')).toBe(scenario.sscTotal);

    const chsl = presetResult('ssc-chsl', scenario.target, scenario.typed, metrics, analysis);
    expect(presetMetric(chsl, 'Key depressions')).toBe('2000 / 1750');
    expect(presetMetric(chsl, 'Full mistakes')).toBe(scenario.sscFull);
    expect(presetMetric(chsl, 'Half mistakes')).toBe(scenario.sscHalf);
    expect(presetMetric(chsl, 'Total mistakes')).toBe(scenario.sscTotal);

    const rrb = presetResult('rrb-ntpc', scenario.target, scenario.typed, metrics, analysis);
    expect(presetMetric(rrb, 'Total mistakes (full + half ÷ 2)')).toBe(scenario.rrbTotal);
    expect(presetMetric(rrb, 'Net WPM')).toBe('36.0');
  });

  it('does not report later correct words when a word is skipped or inserted', () => {
    const skipped = audit(REFERENCE, 'A message respects the record.');
    expect(skipped.analysis.words).toEqual([
      expect.objectContaining({ type: 'missing', expected: 'clear', typed: '' }),
    ]);
    expect(skipped.analysis.characters).toHaveLength(6);
    expect(skipped.analysis.characters.every((item) => item.expectedIndex < 8)).toBe(true);

    const extra = audit(REFERENCE, 'A clear clear message respects the record.');
    expect(extra.analysis.words).toEqual([
      expect.objectContaining({ type: 'extra', expected: '', typed: 'clear' }),
    ]);
    expect(extra.analysis.characters).toHaveLength(6);
    expect(extra.analysis.characters.every((item) => item.expectedIndex < 8)).toBe(true);
  });

  it('keeps Mistake Review rows isolated to the actual errors', () => {
    const skipped = audit(REFERENCE, 'A message respects the record.');
    const skippedHtml = renderToStaticMarkup(
      <MistakeReviewSection analysis={skipped.analysis} correct={skipped.metrics.correct} incorrect={skipped.metrics.incorrect} accuracy={skipped.metrics.accuracy} />,
    );
    expect(skippedHtml.split('<span class="mistake-type">Missing character</span>').length - 1).toBe(6);
    expect(skippedHtml.split('<span class="mistake-type">Missing word</span>').length - 1).toBe(1);
    expect(skippedHtml).not.toContain('Wrong word');
    expect(skippedHtml).not.toContain('Wrong character');

    const substituted = audit(REFERENCE, 'A clxar message respects the record.');
    const substitutedHtml = renderToStaticMarkup(
      <MistakeReviewSection analysis={substituted.analysis} correct={substituted.metrics.correct} incorrect={substituted.metrics.incorrect} accuracy={substituted.metrics.accuracy} />,
    );
    expect(substitutedHtml.split('<span class="mistake-type">Wrong character</span>').length - 1).toBe(1);
    expect(substitutedHtml.split('<span class="mistake-type">Wrong word</span>').length - 1).toBe(1);
    expect(substitutedHtml).not.toContain('Missing word');
    expect(substitutedHtml).not.toContain('Extra word');
  });

  it('uses the same isolated evidence through Practice, Timed, Accuracy, and Endurance records', () => {
    const answer = 'A message respects the record.';
    const { metrics, analysis } = audit(REFERENCE, answer);
    const actions = { backspaceActions: 0, deleteActions: 0, invalidKeyActions: 0, deletedCharacters: 0, selectionReplacements: 0, undoActions: 0, redoActions: 0 };
    const sessionBase: Session = {
      ...metrics,
      id: 'audit-session',
      passageId: 'audit-passage',
      passageTitle: 'Audit passage',
      passageTextSnapshot: REFERENCE,
      answer,
      mode: 'Practice',
      completedAt: '2026-12-28T00:00:00.000Z',
      duration: 60,
      scoringProfile: standardProfile,
      editing: actions,
    };
    const practice = recalculateSession(sessionBase);
    const timed = recalculateSession({ ...sessionBase, mode: 'Timed test' });
    expect(practice.score?.finalScore).toBe(97);
    expect(timed.score?.finalScore).toBe(97);
    for (const record of [practice, timed]) {
      expect(record.mistakeAnalysis?.words.map((item) => item.type)).toEqual(['missing']);
      expect(record.mistakeAnalysis?.characters).toHaveLength(6);
      expect(record.mistakeAnalysis?.omittedWords).toBe(1);
      expect(record.mistakeAnalysis?.extraWords).toBe(0);
    }

    const examBase = (mode: StoredExam['mode'], configuration: unknown): StoredExam => ({
      id: `audit-${mode}`,
      status: 'completed',
      startedAt: '2026-12-28T00:00:00.000Z',
      finishedAt: '2026-12-28T00:01:00.000Z',
      passageId: 'audit-passage',
      passageTitle: 'Audit passage',
      passageTextSnapshot: REFERENCE,
      configuration,
      answer,
      reason: 'manual',
      metrics: { ...metrics, activeSeconds: 60 },
      intervals: [],
      mode,
      weaknessSummary: [],
      scoringProfile: standardProfile,
      editing: actions,
    });
    const accuracy = recalculateExam(examBase('accuracy', genericExamConfiguration));
    const endurance = recalculateExam(examBase('endurance', genericExamConfiguration));
    expect(accuracy.score?.finalScore).toBe(97);
    expect(endurance.score?.finalScore).toBe(97);
    for (const record of [accuracy, endurance]) {
      expect(record.mistakeAnalysis?.words.map((item) => item.type)).toEqual(['missing']);
      expect(record.mistakeAnalysis?.characters).toHaveLength(6);
      expect(record.mistakeAnalysis?.omittedWords).toBe(1);
      expect(record.mistakeAnalysis?.extraWords).toBe(0);
      expect(record.presetResult).toBeUndefined();
    }
    expect(analysis.characters).toHaveLength(6);
  });

  it('recalculates every exam preset from isolated mistakes without cascading later words', () => {
    const answer = 'A message respects the record.';
    const { metrics } = audit(REFERENCE, answer);
    const actions = { backspaceActions: 0, deleteActions: 0, invalidKeyActions: 0, deletedCharacters: 0, selectionReplacements: 0, undoActions: 0, redoActions: 0 };
    for (const preset of EXAM_PRESETS) {
      const record = recalculateExam({
        id: `audit-${preset.id}`,
        status: 'completed',
        startedAt: '2026-12-28T00:00:00.000Z',
        finishedAt: '2026-12-28T00:10:00.000Z',
        passageId: 'audit-passage',
        passageTitle: 'Audit passage',
        passageTextSnapshot: REFERENCE,
        configuration: buildPresetConfiguration(preset.id),
        answer,
        reason: 'manual',
        metrics: { ...metrics, activeSeconds: 600, entered: preset.id === 'ssc-cgl' || preset.id === 'ssc-chsl' ? 2000 : 1800 },
        intervals: [],
        mode: 'exam',
        weaknessSummary: [],
        scoringProfile: standardProfile,
        editing: actions,
      });
      expect(record.mistakeAnalysis?.words.filter((item) => item.type === 'substitution')).toHaveLength(0);
      expect(record.presetResult).toBeDefined();
      if (preset.id === 'rrb-ntpc') {
        // RRB repeats the passage, so the untipped second copy is reported as omitted, never as substitutions.
        expect(record.mistakeAnalysis?.omittedWords).toBe(7);
        expect(record.mistakeAnalysis?.characters.length).toBeGreaterThanOrEqual(6);
        expect(record.mistakeAnalysis?.words.some((item) => item.type === 'missing' && item.expected === 'clear')).toBe(true);
        const rrbTotal = record.presetResult?.metrics.find((item) => item.label === 'Total mistakes (full + half ÷ 2)')?.value;
        expect(Number(rrbTotal)).toBeLessThanOrEqual(7);
      } else {
        expect(record.mistakeAnalysis?.characters).toHaveLength(6);
        expect(record.mistakeAnalysis?.omittedWords).toBe(1);
      }
      if (preset.id === 'ap-high-court') {
        expect(record.presetResult?.metrics.find((item) => item.label === 'Errors (incl. split words)')?.value).toBe('6');
      } else if (preset.id === 'rrb-ntpc') {
        expect(record.presetResult?.metrics.find((item) => item.label === 'Total mistakes (full + half ÷ 2)')?.value).toBeDefined();
      } else {
        expect(record.presetResult?.metrics.find((item) => item.label === 'Full mistakes')?.value).toBe('1');
      }
    }
  });

  it('keeps all four exam presets blind with no live highlighting or live feedback', () => {
    for (const preset of EXAM_PRESETS) {
      const configuration = buildPresetConfiguration(preset.id);
      expect(configuration.preset).toBe('blind');
      expect(configuration.showLiveMetrics).toBe(false);
      expect(configuration.showCharacterHighlighting).toBe(false);
      expect(configuration.feedback).toMatchObject({
        correctHighlight: false,
        incorrectHighlight: false,
        currentCharacterHighlight: false,
        currentWordHighlight: false,
        completedTextHighlight: false,
        referenceFollowing: false,
        liveWpm: false,
        liveAccuracy: false,
        liveErrorCount: false,
        timer: true,
      });
    }
  });
});
