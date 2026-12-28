import type { ExamConfiguration } from './exam';
import { genericExamConfiguration } from './exam';
import type { Metrics } from './engine';
import { analyzeMistakes, type MistakeAnalysis } from './errorAnalysis';
import { noPenaltyProfile, type ScoringProfile } from './scoring';

export type ExamPresetId = 'ap-high-court' | 'ssc-cgl' | 'ssc-chsl' | 'rrb-ntpc';
export type CutoffCategory = 'UR' | 'Reserved';

export type ExamPreset = {
  id: ExamPresetId;
  title: string;
  shortTitle: string;
  body: string;
  durationMinutes: number;
  summary: string;
  rules: string[];
  cutoffOptions?: Array<{ value: CutoffCategory; label: string; cutoffPercent: number }>;
  targetLabel: string;
  hasWarmup?: boolean;
};

export type PresetResultMetric = { label: string; value: string };
export type PresetResult = {
  presetId: ExamPresetId;
  presetName: string;
  passed: boolean;
  status: 'PASS' | 'FAIL';
  reasons: string[];
  metrics: PresetResultMetric[];
  category?: CutoffCategory;
  formula?: string;
  disclaimer: string;
};

export function presetResultNetWpm(result?: Pick<PresetResult, 'metrics'> | null): number | undefined {
  const metric = result?.metrics?.find((item) => item.label === 'Net WPM');
  if (!metric || metric.value.trim() === '') return undefined;
  const value = Number(metric.value);
  return Number.isFinite(value) ? value : undefined;
}

const presetErrorMetricLabels: Record<ExamPresetId, string> = {
  'ap-high-court': 'Errors (incl. split words)',
  'ssc-cgl': 'Total mistakes',
  'ssc-chsl': 'Total mistakes',
  'rrb-ntpc': 'Total mistakes (full + half ÷ 2)',
};

export function presetResultErrorCount(result?: Pick<PresetResult, 'presetId' | 'metrics'> | null): number | undefined {
  if (!result?.metrics) return undefined;
  const metric = result.metrics.find((item) => item.label === presetErrorMetricLabels[result.presetId]);
  if (!metric || metric.value.trim() === '') return undefined;
  const value = Number(metric.value.replace(/,/g, ''));
  return Number.isFinite(value) ? value : undefined;
}

export const EXAM_PRESET_DISCLAIMER =
  'Practice simulation — not an official exam portal. Rules and cutoffs can vary by year and region.';

export const EXAM_PRESETS: ExamPreset[] = [
  {
    id: 'ap-high-court',
    title: 'AP High Court (Typist / Copyist)',
    shortTitle: 'AP High Court',
    body: '10 minutes · continuous text · target 35–45 Net WPM',
    durationMinutes: 10,
    summary:
      'Continuous text with no paragraph breaks, 450-word cap, 5 characters = 1 word, Backspace/Ctrl/Arrow keys disabled and Delete/Paste blocked.',
    rules: [
      '10 minutes, continuous text with no paragraph breaks',
      '450-word cap; 5 characters = 1 word',
      'Accidental space inside a word counts as a separate word',
      'Net WPM with error deduction; target 35–45 WPM',
      'Backspace, Ctrl, and Arrow keys disabled; Delete and Paste blocked',
    ],
    targetLabel: 'PASS at 35+ Net WPM',
    hasWarmup: true,
  },
  {
    id: 'ssc-cgl',
    title: 'SSC CGL (DEST)',
    shortTitle: 'SSC CGL DEST',
    body: '15 minutes · 2,000 key depressions (~27 WPM)',
    durationMinutes: 15,
    summary:
      'Split-screen passage above typing area, manual scroll, no live error highlighting. Backspace and arrows allowed; Copy/Paste blocked. Full mistakes 1.0, half mistakes 0.5.',
    rules: [
      '15 minutes; 2,000 key depressions required (~27 WPM)',
      'Split-screen passage above typing area; manual scroll',
      'No live error highlighting; Backspace and arrows allowed',
      'Copy and Paste disabled',
      'Full mistakes 1.0; half mistakes 0.5',
      'Error percentage checked against the selected category cutoff',
    ],
    cutoffOptions: [
      { value: 'UR', label: 'UR — 5% error cutoff', cutoffPercent: 5 },
      { value: 'Reserved', label: 'Reserved — 7% error cutoff', cutoffPercent: 7 },
    ],
    targetLabel: '2,000 key depressions within the error cutoff',
  },
  {
    id: 'ssc-chsl',
    title: 'SSC CHSL (LDC / JSA)',
    shortTitle: 'SSC CHSL',
    body: '10 minutes · 1,750 key depressions (35 WPM)',
    durationMinutes: 10,
    summary:
      'Split-screen passage above typing area, manual scroll, no live error highlighting. Backspace and arrows allowed; Copy/Paste blocked. Full mistakes 1.0, half mistakes 0.5.',
    rules: [
      '10 minutes; 1,750 key depressions required (35 WPM)',
      'Split-screen passage above typing area; manual scroll',
      'No live error highlighting; Backspace and arrows allowed',
      'Copy and Paste disabled',
      'Full mistakes 1.0; half mistakes 0.5',
      'Error percentage checked against the selected category cutoff',
    ],
    cutoffOptions: [
      { value: 'UR', label: 'UR — 7% error cutoff', cutoffPercent: 7 },
      { value: 'Reserved', label: 'Reserved — 10% error cutoff', cutoffPercent: 10 },
    ],
    targetLabel: '1,750 key depressions within the error cutoff',
  },
  {
    id: 'rrb-ntpc',
    title: 'RRB NTPC (CBTST)',
    shortTitle: 'RRB NTPC',
    body: '10 minutes · 300 words minimum · 30 Net WPM to qualify',
    durationMinutes: 10,
    summary:
      'Split-screen with zero word/error highlighting, manual scroll. Backspace, Delete, Arrows, Copy and Paste disabled. Minimum 300 words / 1,500 keystrokes; retype from the start if you finish early.',
    rules: [
      '10 minutes; minimum 300 words / 1,500 keystrokes',
      'Split-screen with zero word/error highlighting; manual scroll',
      'Backspace, Delete, Arrow keys, Copy and Paste disabled',
      'Auto-disqualified below 300 words / 1,500 keystrokes',
      '30 Net WPM required to qualify',
      'Retype from the start if you finish the passage early',
    ],
    targetLabel: '300+ words, 1,500+ keystrokes, 30+ Net WPM',
  },
];

export function getExamPreset(id: ExamPresetId): ExamPreset {
  return EXAM_PRESETS.find((preset) => preset.id === id) ?? EXAM_PRESETS[0]!;
}

export function isExamPresetId(value: unknown): value is ExamPresetId {
  return EXAM_PRESETS.some((preset) => preset.id === value);
}

const blindFeedback = {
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
};

export const examPresetScoringProfile: ScoringProfile = {
  ...noPenaltyProfile,
  id: 'exam-preset',
  name: 'Exam preset (practice)',
};

export function buildPresetConfiguration(
  id: ExamPresetId,
  category: CutoffCategory = 'UR',
  overrides: Partial<ExamConfiguration> = {},
): ExamConfiguration {
  const preset = getExamPreset(id);
  const base: ExamConfiguration = {
    ...genericExamConfiguration,
    label: preset.title,
    durationMinutes: preset.durationMinutes,
    preset: 'blind',
    showLiveMetrics: false,
    showCharacterHighlighting: false,
    showTimer: true,
    feedback: { ...blindFeedback },
    includeMock: false,
    allowEarlySubmission: true,
    allowPause: false,
    interruptionEnabled: false,
    scoringProfile: examPresetScoringProfile,
    presetId: id,
    categoryChoice: category,
  };
  if (id === 'ap-high-court') {
    return {
      ...base,
      maxWords: 450,
      presentation: 'on-screen',
      hiddenPassage: false,
      allowBackspace: false,
      allowDelete: false,
      allowArrowNavigation: false,
      allowHomeEnd: false,
      allowCapsLock: false,
      allowTab: false,
      allowSelection: false,
      allowMouseCaret: false,
      allowClipboard: false,
      allowShortcuts: false,
      passageCompletion: 'continue-until-expiry',
      ...overrides,
    };
  }
  if (id === 'ssc-cgl' || id === 'ssc-chsl') {
    return {
      ...base,
      maxWords: null,
      presentation: 'on-screen',
      hiddenPassage: false,
      allowBackspace: true,
      allowDelete: true,
      allowArrowNavigation: true,
      allowHomeEnd: true,
      allowSelection: true,
      allowMouseCaret: true,
      allowClipboard: false,
      allowShortcuts: false,
      passageCompletion: 'continue-until-expiry',
      ...overrides,
    };
  }
  return {
    ...base,
    maxWords: null,
    presentation: 'on-screen',
    hiddenPassage: false,
    allowBackspace: false,
    allowDelete: false,
    allowArrowNavigation: false,
    allowHomeEnd: false,
    allowCapsLock: false,
    allowTab: false,
    allowSelection: false,
    allowMouseCaret: false,
    allowClipboard: false,
    allowShortcuts: false,
    passageCompletion: 'continue-until-expiry',
    ...overrides,
  };
}

export function presetIdFromConfiguration(configuration: unknown): ExamPresetId | null {
  if (!configuration || typeof configuration !== 'object') return null;
  const raw = configuration as { presetId?: unknown; categoryChoice?: unknown; label?: unknown };
  if (isExamPresetId(raw.presetId)) return raw.presetId;
  if (typeof raw.label === 'string') {
    const label = raw.label;
    const preset = EXAM_PRESETS.find((item) => label === item.title || label.toLowerCase().includes(item.shortTitle.toLowerCase()));
    if (preset) return preset.id;
  }
  return null;
}

export function cutoffCategoryFromConfiguration(configuration: unknown): CutoffCategory {
  const raw = configuration && typeof configuration === 'object' ? (configuration as { categoryChoice?: unknown }) : {};
  return raw.categoryChoice === 'Reserved' ? 'Reserved' : 'UR';
}

export function normalizePresetText(id: ExamPresetId, text: string): string {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (id === 'ap-high-court') {
    const singleLine = clean.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
    const words = singleLine.split(' ');
    return words.slice(0, 450).join(' ');
  }
  if (id === 'rrb-ntpc') {
    // Retype from the start when the passage is completed early.
    return clean ? `${clean} ${clean}` : clean;
  }
  return clean;
}

export type PresetScoreInput = {
  presetId: ExamPresetId;
  referenceText: string;
  answer: string;
  metrics: Metrics;
  durationMinutes: number;
  category?: CutoffCategory;
  mistakeAnalysis?: MistakeAnalysis;
};

type FullHalf = { full: number; half: number };
const punctuationPattern = /\p{P}/u;
function punctuationCount(text: string) {
  let count = 0;
  for (const character of text) if (punctuationPattern.test(character)) count += 1;
  return count;
}
function isWhitespaceDifference(item: MistakeAnalysis['characters'][number]) {
  return item.type === 'space' || /\s/u.test(item.expected) || /\s/u.test(item.typed);
}
function isPunctuationDifference(item: MistakeAnalysis['characters'][number]) {
  return item.type === 'punctuation' || punctuationPattern.test(item.expected) || punctuationPattern.test(item.typed);
}
function isMinorCharacterDifference(item: MistakeAnalysis['characters'][number]) {
  return isWhitespaceDifference(item) || isPunctuationDifference(item) || item.type === 'capitalization' || item.type === 'transposition' || item.type === 'number';
}
export function countFullAndHalfMistakes(analysis: MistakeAnalysis): FullHalf {
  const wordOps = [...analysis.words, ...(analysis.incompleteWords ?? [])];
  let full = 0;
  let half = 0;
  for (const item of wordOps) {
    if (item.type === 'substitution' || item.type === 'missing' || item.type === 'extra') full += 1;
    else half += 1; // capitalization, spacing, transposition, incomplete
  }
  if (!wordOps.length) {
    for (const item of analysis.characters) {
      if (isMinorCharacterDifference(item)) half += 1;
      else full += 1;
    }
    return { full, half };
  }
  // Word operations already own their letters, casing, and spelling. Only
  // isolated spacing and punctuation differences are added here as half
  // mistakes, without charging the separator or token punctuation that
  // belongs to an omitted or inserted word.
  const structuralWordOps = analysis.words.filter((item) => item.type === 'missing' || item.type === 'extra');
  const spacingWordOps = analysis.words.filter((item) => item.type === 'spacing').length;
  let whitespaceErrors = analysis.characters.filter(isWhitespaceDifference).length;
  whitespaceErrors = Math.max(0, whitespaceErrors - structuralWordOps.length - spacingWordOps);
  let punctuationErrors = analysis.characters.filter(isPunctuationDifference).length;
  for (const item of structuralWordOps) punctuationErrors -= punctuationCount(item.type === 'missing' ? item.expected : item.typed);
  half += whitespaceErrors + Math.max(0, punctuationErrors);
  return { full, half };
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

export function evaluateExamPreset(input: PresetScoreInput): PresetResult {
  const preset = getExamPreset(input.presetId);
  const analysis = input.mistakeAnalysis ?? analyzeMistakes(input.referenceText, input.answer);
  const minutes = Math.max(1, input.durationMinutes);
  const reasons: string[] = [];
  const metrics: PresetResultMetric[] = [];

  if (input.presetId === 'ap-high-court') {
    const entered = Math.max(0, Math.floor(input.metrics.entered || [...input.answer].length));
    const wordsTyped = entered / 5;
    const omittedWords = Math.max(analysis.omittedWords, analysis.words.filter((item) => item.type === 'missing').length);
    const extraWords = Math.max(analysis.extraWords, analysis.words.filter((item) => item.type === 'extra').length);
    const spacingWords = analysis.words.filter((item) => item.type === 'spacing').length;
    const spacingCharacters = analysis.characters.filter(isWhitespaceDifference).length;
    // Joined/split word groups already carry a spacing word error and the
    // matching whitespace character diff; count the pair once rather than as
    // two independent errors. Omitted/extra words are one word-level error.
    const separateSpaces = extraWords + omittedWords + Math.max(0, spacingWords - spacingCharacters);
    const errors = analysis.characters.length + separateSpaces;
    const grossWpm = wordsTyped / minutes;
    const netWpm = Math.max(0, (wordsTyped - errors / 5) / minutes);
    const targetMin = 35;
    if (entered === 0) reasons.push('No answer typed');
    if (netWpm < targetMin) reasons.push(`Net WPM ${round1(netWpm)} below ${targetMin}`);
    metrics.push(
      { label: 'Net WPM', value: round1(netWpm).toFixed(1) },
      { label: 'Gross WPM', value: round1(grossWpm).toFixed(1) },
      { label: 'Words typed (5 chars = 1 word)', value: round1(wordsTyped).toFixed(1) },
      { label: 'Errors (incl. split words)', value: String(errors) },
      { label: 'Target range', value: '35–45 WPM' },
    );
    return {
      presetId: input.presetId,
      presetName: preset.title,
      passed: reasons.length === 0,
      status: reasons.length === 0 ? 'PASS' : 'FAIL',
      reasons,
      metrics,
      formula: `Net WPM = (words typed − errors ÷ 5) ÷ ${minutes} min; 5 characters = 1 word`,
      disclaimer: EXAM_PRESET_DISCLAIMER,
    };
  }

  if (input.presetId === 'rrb-ntpc') {
    const entered = Math.max(0, Math.floor(input.metrics.entered || [...input.answer].length));
    const totalWordsTyped = entered / 5;
    const { full, half } = countFullAndHalfMistakes(analysis);
    const totalMistakes = full + half / 2;
    const errorRelaxed = 0.05 * totalWordsTyped;
    const finalMistakes = Math.max(0, totalMistakes - errorRelaxed);
    const netWpm = Math.max(0, (totalWordsTyped - finalMistakes * 10) / 10);
    if (entered < 1500) reasons.push(`Keystrokes ${entered} below 1,500 (${round1(totalWordsTyped)} words below 300)`);
    if (entered === 0) reasons.push('No answer typed');
    if (netWpm < 30) reasons.push(`Net WPM ${round1(netWpm)} below 30`);
    metrics.push(
      { label: 'Total words typed', value: round1(totalWordsTyped).toFixed(1) },
      { label: 'Keystrokes', value: String(entered) },
      { label: 'Total mistakes (full + half ÷ 2)', value: String(round1(totalMistakes)) },
      { label: 'Error relaxed (5%)', value: String(round1(errorRelaxed)) },
      { label: 'Final mistakes', value: String(round1(finalMistakes)) },
      { label: 'Net WPM', value: round1(netWpm).toFixed(1) },
    );
    return {
      presetId: input.presetId,
      presetName: preset.title,
      passed: reasons.length === 0,
      status: reasons.length === 0 ? 'PASS' : 'FAIL',
      reasons,
      metrics,
      formula:
        'Total Mistakes = Full + Half ÷ 2; Error Relaxed = 0.05 × Total Words Typed; Final Mistakes = max(0, Total Mistakes − Error Relaxed); Net WPM = max(0, (Total Words Typed − (Final Mistakes × 10)) ÷ 10)',
      disclaimer: EXAM_PRESET_DISCLAIMER,
    };
  }

  const category = input.category ?? 'UR';
  const cutoffOption = preset.cutoffOptions?.find((option) => option.value === category) ?? preset.cutoffOptions?.[0];
  const cutoffPercent = cutoffOption?.cutoffPercent ?? 5;
  const entered = Math.max(0, Math.floor(input.metrics.entered || [...input.answer].length));
  const requiredDepressions = input.presetId === 'ssc-cgl' ? 2000 : 1750;
  const { full, half } = countFullAndHalfMistakes(analysis);
  const totalMistakes = full + half / 2;
  const wordsTyped = entered / 5;
  const errorPercent = wordsTyped > 0 ? (totalMistakes * 5 / entered) * 100 : 100;
  if (entered === 0) reasons.push('No answer typed');
  if (entered < requiredDepressions) reasons.push(`Key depressions ${entered} below ${requiredDepressions}`);
  if (errorPercent > cutoffPercent) reasons.push(`Error ${round1(errorPercent).toFixed(1)}% above ${cutoffPercent}% cutoff (${category})`);
  metrics.push(
    { label: 'Key depressions', value: `${entered} / ${requiredDepressions}` },
    { label: 'Words typed (5 keystrokes = 1 word)', value: round1(wordsTyped).toFixed(1) },
    { label: 'Full mistakes', value: String(full) },
    { label: 'Half mistakes', value: String(half) },
    { label: 'Total mistakes', value: String(round1(totalMistakes)) },
    { label: 'Error %', value: `${round1(errorPercent).toFixed(1)}%` },
    { label: `Cutoff (${category})`, value: `${cutoffPercent}%` },
  );
  return {
    presetId: input.presetId,
    presetName: preset.title,
    passed: reasons.length === 0,
    status: reasons.length === 0 ? 'PASS' : 'FAIL',
    reasons,
    metrics,
    category,
    formula:
      'Total Mistakes = Full + Half ÷ 2; Error % = Total Mistakes × 5 ÷ Key Depressions × 100 (5 keystrokes = 1 word)',
    disclaimer: EXAM_PRESET_DISCLAIMER,
  };
}
