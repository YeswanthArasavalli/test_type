import { describe, expect, it } from 'vitest';
import { analyzeMistakes, type MistakeAnalysis, type WordDifference } from './errorAnalysis';
import {
  EXAM_PRESET_DISCLAIMER,
  EXAM_PRESETS,
  buildPresetConfiguration,
  countFullAndHalfMistakes,
  cutoffCategoryFromConfiguration,
  evaluateExamPreset,
  examPresetScoringProfile,
  getExamPreset,
  isExamPresetId,
  normalizePresetText,
  presetIdFromConfiguration,
  presetResultErrorCount,
  presetResultNetWpm,
  type ExamPresetId,
  type PresetScoreInput,
} from './examPresets';
import type { Metrics } from './engine';

const metrics = (entered: number): Metrics => ({
  grossWpm: 0,
  netWpm: 0,
  accuracy: 0,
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
  completion: 0,
  activeSeconds: 600,
});

const word = (type: WordDifference['type'], index: number): WordDifference => ({
  expected: 'word',
  typed: 'ward',
  type,
  expectedIndex: index,
  typedIndex: index,
});

const analysis = (words: WordDifference[], characters = 0, extraWords = 0, incompleteWords: WordDifference[] = []): MistakeAnalysis => ({
  characters: Array.from({ length: characters }, (_, index) => ({
    expected: 'a',
    typed: 'b',
    type: 'substitution',
    expectedIndex: index,
    typedIndex: index,
  })),
  words,
  incompleteWords,
  categories: {},
  attemptedCharacters: 0,
  unattemptedCharacters: 0,
  omittedWords: 0,
  extraWords,
  wordWeaknesses: [],
});

const evaluate = (input: Partial<PresetScoreInput> & Pick<PresetScoreInput, 'presetId' | 'metrics'>) =>
  evaluateExamPreset({
    referenceText: '',
    answer: '',
    durationMinutes: getExamPreset(input.presetId).durationMinutes,
    mistakeAnalysis: analysis([]),
    ...input,
  });

describe('exam preset definitions and configuration', () => {
  it('ships all four one-click presets with disclaimers and exact durations', () => {
    expect(EXAM_PRESETS.map((preset) => preset.id)).toEqual(['ap-high-court', 'ssc-cgl', 'ssc-chsl', 'rrb-ntpc']);
    expect(EXAM_PRESET_DISCLAIMER).toMatch(/Practice simulation — not an official exam portal/);
    expect(EXAM_PRESETS.every((preset) => preset.rules.length >= 5 && preset.targetLabel.length > 0)).toBe(true);
    expect(getExamPreset('ap-high-court')).toMatchObject({ durationMinutes: 10, hasWarmup: true });
    expect(getExamPreset('ssc-cgl')).toMatchObject({ durationMinutes: 15 });
    expect(getExamPreset('ssc-chsl')).toMatchObject({ durationMinutes: 10 });
    expect(getExamPreset('rrb-ntpc')).toMatchObject({ durationMinutes: 10 });
    expect(getExamPreset('ssc-cgl').cutoffOptions).toEqual([
      { value: 'UR', label: 'UR — 5% error cutoff', cutoffPercent: 5 },
      { value: 'Reserved', label: 'Reserved — 7% error cutoff', cutoffPercent: 7 },
    ]);
    expect(getExamPreset('ssc-chsl').cutoffOptions?.map((option) => option.cutoffPercent)).toEqual([7, 10]);
    expect(isExamPresetId('ssc-cgl')).toBe(true);
    expect(isExamPresetId('made-up')).toBe(false);
  });

  it('builds blind-feedback preset configurations with preset-specific key and clipboard rules', () => {
    const ap = buildPresetConfiguration('ap-high-court');
    expect(ap).toMatchObject({
      durationMinutes: 10,
      maxWords: 450,
      presetId: 'ap-high-court',
      preset: 'blind',
      scoringProfile: examPresetScoringProfile,
      allowBackspace: false,
      allowDelete: false,
      allowArrowNavigation: false,
      allowClipboard: false,
      allowShortcuts: false,
      passageCompletion: 'continue-until-expiry',
    });
    expect(ap.feedback).toMatchObject({
      correctHighlight: false,
      incorrectHighlight: false,
      liveWpm: false,
      liveAccuracy: false,
      timer: true,
    });

    const sscCgl = buildPresetConfiguration('ssc-cgl', 'Reserved');
    expect(sscCgl).toMatchObject({
      durationMinutes: 15,
      presetId: 'ssc-cgl',
      categoryChoice: 'Reserved',
      allowBackspace: true,
      allowDelete: true,
      allowArrowNavigation: true,
      allowClipboard: false,
      passageCompletion: 'continue-until-expiry',
    });
    const sscChsl = buildPresetConfiguration('ssc-chsl');
    expect(sscChsl).toMatchObject({ durationMinutes: 10, presetId: 'ssc-chsl', allowBackspace: true, allowClipboard: false });

    const rrb = buildPresetConfiguration('rrb-ntpc');
    expect(rrb).toMatchObject({
      durationMinutes: 10,
      presetId: 'rrb-ntpc',
      allowBackspace: false,
      allowDelete: false,
      allowArrowNavigation: false,
      allowClipboard: false,
      allowShortcuts: false,
      passageCompletion: 'continue-until-expiry',
    });
    expect(examPresetScoringProfile.id).toBe('exam-preset');
  });

  it('recognizes preset identity and category from saved configuration snapshots', () => {
    expect(presetIdFromConfiguration(buildPresetConfiguration('ssc-cgl'))).toBe('ssc-cgl');
    expect(presetIdFromConfiguration({ label: 'AP High Court (Typist / Copyist)' })).toBe('ap-high-court');
    expect(presetIdFromConfiguration({ label: 'SSC CHSL (LDC / JSA)' })).toBe('ssc-chsl');
    expect(presetIdFromConfiguration({ label: 'Custom rules' })).toBeNull();
    expect(presetIdFromConfiguration(null)).toBeNull();
    expect(cutoffCategoryFromConfiguration(buildPresetConfiguration('ssc-cgl', 'Reserved'))).toBe('Reserved');
    expect(cutoffCategoryFromConfiguration({ categoryChoice: 'Other' })).toBe('UR');
  });

  it('normalizes preset text: AP single-line 450-word cap, RRB retype, SSC trim', () => {
    const ap = normalizePresetText('ap-high-court', `  one\n\n${Array.from({ length: 500 }, (_, i) => `w${i}`).join(' ')}  `);
    expect(ap).not.toContain('\n');
    expect(ap.split(' ')).toHaveLength(450);
    expect(ap.startsWith('one w0 w1')).toBe(true);

    expect(normalizePresetText('rrb-ntpc', ' alpha beta ')).toBe('alpha beta alpha beta');
    expect(normalizePresetText('rrb-ntpc', '')).toBe('');
    expect(normalizePresetText('ssc-cgl', '  keep\nlines  ')).toBe('keep\nlines');
    expect(normalizePresetText('ssc-chsl', '  trimmed  ')).toBe('trimmed');
  });
});

describe('exam preset scoring', () => {
  it('counts full mistakes as substitutions, missing, and extra words; half for the rest', () => {
    const result = countFullAndHalfMistakes(
      analysis(
        [
          word('substitution', 0),
          word('substitution', 1),
          word('missing', 2),
          word('extra', 3),
          word('capitalization', 4),
          word('spacing', 5),
          word('transposition', 6),
          word('incomplete', 7),
        ],
        0,
        0,
        [word('incomplete', 8)],
      ),
    );
    expect(result).toEqual({ full: 4, half: 5 });
    expect(countFullAndHalfMistakes(analysis([], 3))).toEqual({ full: 3, half: 0 });
  });

  it('treats joined, split, omitted, and repeated words as one mistake without double counting', () => {
    const joined = analyzeMistakes('A clear message', 'Aclear message');
    const split = analyzeMistakes('A clear message', 'A cl ear message');
    const omitted = analyzeMistakes('A clear message', 'A message');
    const repeated = analyzeMistakes('A clear message', 'A clear clear message');
    expect(countFullAndHalfMistakes(joined)).toEqual({ full: 0, half: 1 });
    expect(countFullAndHalfMistakes(split)).toEqual({ full: 0, half: 1 });
    expect(countFullAndHalfMistakes(omitted)).toEqual({ full: 1, half: 0 });
    expect(countFullAndHalfMistakes(repeated)).toEqual({ full: 1, half: 0 });

    const phrase = 'A clear message respects the purpose first,';
    const answer = 'Aclear message respectsthe purposefirst,';
    const apPhrase = evaluate({
      presetId: 'ap-high-court',
      metrics: metrics([...answer].length),
      durationMinutes: 10,
      mistakeAnalysis: analyzeMistakes(phrase, answer),
    });
    expect(apPhrase.metrics).toContainEqual({ label: 'Errors (incl. split words)', value: '3' });

    for (const [reference, typed] of [['A clear message', 'Aclear message'], ['A clear message', 'A cl ear message'], ['A clear message', 'A message'], ['A clear message', 'A clear clear message']]) {
      const partial = evaluate({
        presetId: 'ap-high-court',
        metrics: metrics([...typed!].length),
        durationMinutes: 10,
        mistakeAnalysis: analyzeMistakes(reference!, typed!),
      });
      expect(partial.metrics).toContainEqual({ label: 'Errors (incl. split words)', value: '1' });
    }
  });

  it('evaluates AP High Court net WPM, error deduction, and separate split words', () => {
    const pass = evaluate({ presetId: 'ap-high-court', metrics: metrics(1800), durationMinutes: 10 });
    expect(pass).toMatchObject({ status: 'PASS', passed: true, reasons: [], presetId: 'ap-high-court' });
    expect(pass.metrics).toContainEqual({ label: 'Net WPM', value: '36.0' });
    expect(pass.metrics).toContainEqual({ label: 'Target range', value: '35–45 WPM' });
    expect(pass.disclaimer).toBe(EXAM_PRESET_DISCLAIMER);

    const slow = evaluate({ presetId: 'ap-high-court', metrics: metrics(1700), durationMinutes: 10 });
    expect(slow.status).toBe('FAIL');
    expect(slow.reasons).toContain('Net WPM 34 below 35');

    const empty = evaluate({ presetId: 'ap-high-court', metrics: metrics(0), durationMinutes: 10 });
    expect(empty.status).toBe('FAIL');
    expect(empty.reasons).toContain('No answer typed');

    const split = evaluate({
      presetId: 'ap-high-court',
      metrics: metrics(1800),
      durationMinutes: 10,
      mistakeAnalysis: analysis([word('spacing', 0)], 0, 1),
    });
    expect(split.status).toBe('PASS');
    expect(split.metrics).toContainEqual({ label: 'Errors (incl. split words)', value: '2' });
  });

  it('applies SSC CGL cutoff differences between UR and Reserved', () => {
    const mistakes = (count: number) => analysis(Array.from({ length: count }, (_, index) => word('substitution', index)));
    const ur = evaluate({ presetId: 'ssc-cgl', metrics: metrics(2000), durationMinutes: 15, category: 'UR', mistakeAnalysis: mistakes(21) });
    expect(ur.status).toBe('FAIL');
    expect(ur.metrics).toContainEqual({ label: 'Error %', value: '5.3%' });
    expect(ur.reasons).toContain('Error 5.3% above 5% cutoff (UR)');
    const reserved = evaluate({ presetId: 'ssc-cgl', metrics: metrics(2000), durationMinutes: 15, category: 'Reserved', mistakeAnalysis: mistakes(21) });
    expect(reserved.status).toBe('PASS');
    expect(reserved.metrics).toContainEqual({ label: 'Cutoff (Reserved)', value: '7%' });

    const short = evaluate({ presetId: 'ssc-cgl', metrics: metrics(1999), durationMinutes: 15 });
    expect(short.status).toBe('FAIL');
    expect(short.reasons).toContain('Key depressions 1999 below 2000');

    const mixed = evaluate({
      presetId: 'ssc-cgl',
      metrics: metrics(2000),
      durationMinutes: 15,
      mistakeAnalysis: analysis(
        [
          ...Array.from({ length: 10 }, (_, index) => word('substitution', index)),
          ...Array.from({ length: 10 }, (_, index) => word('capitalization', 20 + index)),
        ],
        0,
        0,
        [word('incomplete', 40)],
      ),
    });
    expect(mixed.metrics).toContainEqual({ label: 'Full mistakes', value: '10' });
    expect(mixed.metrics).toContainEqual({ label: 'Half mistakes', value: '11' });
    expect(mixed.metrics).toContainEqual({ label: 'Total mistakes', value: '15.5' });
  });

  it('applies SSC CHSL cutoff differences and requires 1,750 key depressions', () => {
    const mistakes = (count: number) => analysis(Array.from({ length: count }, (_, index) => word('substitution', index)));
    const ur = evaluate({ presetId: 'ssc-chsl', metrics: metrics(1750), durationMinutes: 10, category: 'UR', mistakeAnalysis: mistakes(25) });
    expect(ur.status).toBe('FAIL');
    expect(ur.reasons).toContain('Error 7.1% above 7% cutoff (UR)');
    const reserved = evaluate({ presetId: 'ssc-chsl', metrics: metrics(1750), durationMinutes: 10, category: 'Reserved', mistakeAnalysis: mistakes(25) });
    expect(reserved.status).toBe('PASS');
    expect(evaluate({ presetId: 'ssc-chsl', metrics: metrics(1749), durationMinutes: 10 }).reasons).toContain('Key depressions 1749 below 1750');
  });

  it('uses the exact RRB NTPC mistake, relaxation, and Net WPM formulas', () => {
    const mistakes = (count: number) => analysis(Array.from({ length: count }, (_, index) => word('substitution', index)));
    const pass = evaluate({ presetId: 'rrb-ntpc', metrics: metrics(1600), durationMinutes: 10, mistakeAnalysis: mistakes(17) });
    expect(pass.status).toBe('PASS');
    expect(pass.metrics).toEqual([
      { label: 'Total words typed', value: '320.0' },
      { label: 'Keystrokes', value: '1600' },
      { label: 'Total mistakes (full + half ÷ 2)', value: '17' },
      { label: 'Error relaxed (5%)', value: '16' },
      { label: 'Final mistakes', value: '1' },
      { label: 'Net WPM', value: '31.0' },
    ]);
    expect(pass.formula).toBe(
      'Total Mistakes = Full + Half ÷ 2; Error Relaxed = 0.05 × Total Words Typed; Final Mistakes = max(0, Total Mistakes − Error Relaxed); Net WPM = max(0, (Total Words Typed − (Final Mistakes × 10)) ÷ 10)',
    );

    const fail = evaluate({ presetId: 'rrb-ntpc', metrics: metrics(1600), durationMinutes: 10, mistakeAnalysis: mistakes(19) });
    expect(fail.status).toBe('FAIL');
    expect(fail.metrics).toContainEqual({ label: 'Final mistakes', value: '3' });
    expect(fail.metrics).toContainEqual({ label: 'Net WPM', value: '29.0' });
    expect(fail.reasons).toContain('Net WPM 29 below 30');

    const half = evaluate({
      presetId: 'rrb-ntpc',
      metrics: metrics(1600),
      durationMinutes: 10,
      mistakeAnalysis: analysis([word('substitution', 0), word('capitalization', 1)]),
    });
    expect(half.metrics).toContainEqual({ label: 'Total mistakes (full + half ÷ 2)', value: '1.5' });

    const short = evaluate({ presetId: 'rrb-ntpc', metrics: metrics(1000), durationMinutes: 10 });
    expect(short.reasons).toContain('Keystrokes 1000 below 1,500 (200 words below 300)');
    expect(evaluate({ presetId: 'rrb-ntpc', metrics: metrics(0), durationMinutes: 10 }).reasons).toContain('No answer typed');
  });

  it('produces PASS for a clean qualifying attempt and FAIL for an empty attempt across all presets', () => {
    const full: Record<ExamPresetId, number> = { 'ap-high-court': 1800, 'ssc-cgl': 2000, 'ssc-chsl': 1750, 'rrb-ntpc': 1500 };
    for (const preset of EXAM_PRESETS) {
      const passed = evaluate({ presetId: preset.id, metrics: metrics(full[preset.id]), durationMinutes: preset.durationMinutes });
      expect(passed.status, `${preset.id} qualifying attempt`).toBe('PASS');
      const empty = evaluate({ presetId: preset.id, metrics: metrics(0), durationMinutes: preset.durationMinutes });
      expect(empty.status, `${preset.id} empty attempt`).toBe('FAIL');
      expect(empty.reasons).toContain('No answer typed');
    }
  });
});

describe('preset net WPM extraction', () => {
  it('returns the exact exam Net WPM metric for AP High Court and RRB NTPC and nothing for SSC', () => {
    const ap = evaluate({ presetId: 'ap-high-court', metrics: metrics(120), mistakeAnalysis: analysis([]) });
    expect(presetResultNetWpm(ap)).toBe(2.4);
    expect(presetResultNetWpm(ap)).toBe(Number(ap.metrics.find((item) => item.label === 'Net WPM')!.value));

    const rrb = evaluate({ presetId: 'rrb-ntpc', metrics: metrics(1600), mistakeAnalysis: analysis([]) });
    expect(presetResultNetWpm(rrb)).toBe(32);
    expect(presetResultNetWpm(rrb)).toBe(Number(rrb.metrics.find((item) => item.label === 'Net WPM')!.value));

    const ssc = evaluate({ presetId: 'ssc-cgl', metrics: metrics(2000), mistakeAnalysis: analysis([]) });
    expect(presetResultNetWpm(ssc)).toBeUndefined();
    expect(presetResultNetWpm(undefined)).toBeUndefined();
  });

  it('extracts the exact preset error total used by the result card', () => {
    const joined = analyzeMistakes('A clear message', 'Aclear message');
    const ap = evaluate({ presetId: 'ap-high-court', metrics: metrics(120), mistakeAnalysis: joined });
    const cgl = evaluate({ presetId: 'ssc-cgl', metrics: metrics(2000), mistakeAnalysis: joined });
    const chsl = evaluate({ presetId: 'ssc-chsl', metrics: metrics(1750), mistakeAnalysis: joined });
    const rrb = evaluate({ presetId: 'rrb-ntpc', metrics: metrics(1600), mistakeAnalysis: joined });
    expect(presetResultErrorCount(ap)).toBe(1);
    expect(presetResultErrorCount(cgl)).toBe(0.5);
    expect(presetResultErrorCount(chsl)).toBe(0.5);
    expect(presetResultErrorCount(rrb)).toBe(0.5);
    expect(presetResultErrorCount({ presetId: 'ssc-cgl', metrics: [{ label: 'Total mistakes', value: '12.5' }] })).toBe(12.5);
    expect(presetResultErrorCount({ presetId: 'ssc-cgl', metrics: [{ label: 'Total mistakes', value: 'not-a-number' }] })).toBeUndefined();
    expect(presetResultErrorCount({ presetId: 'rrb-ntpc', metrics: [] })).toBeUndefined();
    expect(presetResultErrorCount(undefined)).toBeUndefined();
  });
});
