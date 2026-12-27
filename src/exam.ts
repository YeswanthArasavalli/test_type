import type { Metrics, TypingLedger } from './engine';
import type { FeedbackSettings } from './storage';
import { noPenaltyProfile, type ScoringProfile } from './scoring';

export type ExamConfiguration = {
  version: 1; label: string; durationMinutes: number; maxWords: number | null;
  presentation: 'on-screen' | 'printed'; hiddenPassage: boolean;
  allowBackspace: boolean; allowDelete: boolean; allowArrowNavigation: boolean; allowHomeEnd: boolean; allowCapsLock: boolean; allowTab: boolean;
  allowSelection: boolean; allowMouseCaret: boolean; allowClipboard: boolean; allowShortcuts: boolean;
  allowPause: boolean; showLiveMetrics: boolean; showCharacterHighlighting: boolean; showTimer: boolean;
  includeMock: boolean; allowEarlySubmission: boolean; passageCompletion: 'finish' | 'continue-until-expiry';
  preset: 'guided' | 'blind' | 'printed' | 'custom'; feedback: FeedbackSettings; scoringProfile: ScoringProfile;
  interruptionEnabled: boolean; interruptionDurationSeconds: 15 | 30 | 45 | 60; interruptionTiming: 'fixed' | 'random'; interruptionCount: 1 | 2 | 3;
  presetId?: 'ap-high-court' | 'ssc-cgl' | 'ssc-chsl' | 'rrb-ntpc';
  categoryChoice?: 'UR' | 'Reserved';
};
export type ExamCompletionReason = 'timer-expired' | 'passage-complete' | 'word-limit' | 'early-submission' | 'interrupted';
export type ExamInterval = { startSecond: number; endSecond: number; entryEvents: number; correctEvents: number; incorrectEvents: number; correctionEvents: number; errorEventsPerMinute: number; accuracy: number; grossWpm: number; netWpm: number };
export type ExamResult = {
  id: string; status: 'active' | 'completed' | 'interrupted'; startedAt: string; finishedAt?: string;
  passageId: string; passageTitle: string; configuration: Readonly<ExamConfiguration>;
  answer?: string; reason?: ExamCompletionReason; metrics?: Metrics; intervals?: ExamInterval[];
  interruptionDetail?: 'reload-or-browser-close';
};

export const genericExamConfiguration: ExamConfiguration = {
  version: 1, label: 'Generic practice simulation', durationMinutes: 10, maxWords: null,
  presentation: 'on-screen', hiddenPassage: false,
  allowBackspace: false, allowDelete: false, allowArrowNavigation: false, allowHomeEnd: false, allowCapsLock: false, allowTab: false,
  allowSelection: false, allowMouseCaret: false, allowClipboard: false, allowShortcuts: false,
  allowPause: false, showLiveMetrics: false, showCharacterHighlighting: false, showTimer: true,
  includeMock: false, allowEarlySubmission: true, passageCompletion: 'finish',
  preset: 'guided', feedback: { correctHighlight: true, incorrectHighlight: true, currentCharacterHighlight: true, currentWordHighlight: true, completedTextHighlight: true, referenceFollowing: true, liveWpm: true, liveAccuracy: true, liveErrorCount: true, timer: true }, scoringProfile: noPenaltyProfile,
  interruptionEnabled: false, interruptionDurationSeconds: 30, interruptionTiming: 'fixed', interruptionCount: 1,
};

export function validateExamConfiguration(raw: Partial<ExamConfiguration>): ExamConfiguration {
  const duration = Number(raw.durationMinutes);
  const maxWords = raw.maxWords === null || raw.maxWords === undefined || raw.maxWords === 0 ? null : Number(raw.maxWords);
  return {
    ...genericExamConfiguration, ...raw,
    version: 1,
    label: typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim().slice(0, 80) : genericExamConfiguration.label,
    durationMinutes: Number.isFinite(duration) ? Math.min(30, Math.max(1, Math.round(duration))) : genericExamConfiguration.durationMinutes,
    maxWords: maxWords !== null && Number.isFinite(maxWords) ? Math.min(5000, Math.max(1, Math.floor(maxWords))) : null,
    presentation: raw.presentation === 'printed' ? 'printed' : 'on-screen',
    // Printed reference is an invariant, not an optional feedback preference.
    // The setup stage remains visible so candidates can inspect or print it.
    hiddenPassage: raw.presentation === 'printed' || Boolean(raw.hiddenPassage),
    passageCompletion: raw.passageCompletion === 'continue-until-expiry' ? 'continue-until-expiry' : 'finish',
    preset: ['guided','blind','printed','custom'].includes(raw.preset ?? '') ? raw.preset! : genericExamConfiguration.preset,
    feedback: { ...genericExamConfiguration.feedback, ...(raw.feedback ?? {}) },
    scoringProfile: raw.scoringProfile ? { ...noPenaltyProfile, ...raw.scoringProfile } : noPenaltyProfile,
    interruptionEnabled: Boolean(raw.interruptionEnabled),
    interruptionDurationSeconds: [15,30,45,60].includes(raw.interruptionDurationSeconds ?? 0) ? raw.interruptionDurationSeconds! : 30,
    interruptionTiming: raw.interruptionTiming === 'random' ? 'random' : 'fixed',
    interruptionCount: [1,2,3].includes(raw.interruptionCount ?? 0) ? raw.interruptionCount! : 1,
  };
}

export function immutableExamSnapshot(config: ExamConfiguration): Readonly<ExamConfiguration> {
  const normalized = validateExamConfiguration(config);
  return Object.freeze({ ...normalized, scoringProfile: Object.freeze({ ...normalized.scoringProfile }) });
}

export function examBlockedKey(key: string, modifiers: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }, config: ExamConfiguration): boolean {
  const lower = key.toLowerCase();
  if (!config.allowBackspace && key === 'Backspace') return true;
  if (!config.allowDelete && key === 'Delete') return true;
  if (!config.allowArrowNavigation && key.startsWith('Arrow')) return true;
  if (!config.allowHomeEnd && (key === 'Home' || key === 'End')) return true;
  if (!config.allowCapsLock && key === 'CapsLock') return true;
  if (!config.allowTab && key === 'Tab') return true;
  const command = Boolean(modifiers.ctrlKey || modifiers.metaKey);
  if (command && !config.allowClipboard && ['a','c','v','x','insert'].includes(lower)) return true;
  if (command && !config.allowShortcuts && ['a','c','v','x','z','y','insert','home','end','arrowleft','arrowright','arrowup','arrowdown'].includes(lower)) return true;
  return false;
}

export function examBlockedInput(inputType: string, config: ExamConfiguration, hasSelection: boolean): boolean {
  if (!config.allowClipboard && /paste|drop|yank/iu.test(inputType)) return true;
  if (!config.allowBackspace && /delete.*backward/iu.test(inputType)) return true;
  if (!config.allowDelete && /delete.*forward/iu.test(inputType)) return true;
  if (!config.allowClipboard && /deleteByCut/iu.test(inputType)) return true;
  if (!config.allowShortcuts && /historyUndo|historyRedo/iu.test(inputType)) return true;
  if (!config.allowSelection && hasSelection && /^insert/iu.test(inputType)) return true;
  return false;
}

export function examWordsTyped(answer: string) { return Math.floor([...answer].length / 5); }
export function examMayFinishEarly(config: ExamConfiguration) { return config.allowEarlySubmission; }
export function examShouldFinishOnPassage(config: ExamConfiguration) { return config.passageCompletion === 'finish'; }
export function remainingExamSeconds(startedAtMs: number, nowMs: number, durationMinutes: number) {
  return Math.max(0, durationMinutes * 60 - Math.max(0, nowMs - startedAtMs) / 1000);
}
export function examExpired(startedAtMs: number, nowMs: number, durationMinutes: number) { return nowMs - startedAtMs >= durationMinutes * 60_000; }

export type ExamIntervalSample = { elapsedSeconds: number; ledger: Pick<TypingLedger, 'entryEvents' | 'correctEntryEvents' | 'incorrectEntryEvents' | 'errorObservations'>; answerLength: number; correct: number };

export function buildExamIntervals(samples: ExamIntervalSample[], durationSeconds: number): ExamInterval[] {
  if (durationSeconds <= 0 || samples.length === 0) return [];
  const ordered = [...samples].sort((a, b) => a.elapsedSeconds - b.elapsedSeconds);
  const intervals: ExamInterval[] = [];
  for (let start = 0; start < durationSeconds; start += 60) {
    const end = Math.min(durationSeconds, start + 60);
    const inRange = ordered.filter((s) => s.elapsedSeconds > start && s.elapsedSeconds <= end);
    const before = ordered.filter((s) => s.elapsedSeconds <= start).at(-1);
    const last = inRange.at(-1) ?? before;
    if (!last) continue;
    const eventCount = last.ledger.entryEvents - (before?.ledger.entryEvents ?? 0);
    const correctEvents = last.ledger.correctEntryEvents - (before?.ledger.correctEntryEvents ?? 0);
    const incorrectEvents = last.ledger.incorrectEntryEvents - (before?.ledger.incorrectEntryEvents ?? 0);
    const correctedCount = (ledger: ExamIntervalSample['ledger'] | undefined) => (ledger?.errorObservations ?? []).reduce((sum, event) => sum + event.correctedEvents, 0);
    const correctionEvents = correctedCount(last.ledger) - correctedCount(before?.ledger);
    const typed = Math.max(0, last.answerLength - (before?.answerLength ?? 0));
    const correct = Math.max(0, last.correct - (before?.correct ?? 0));
    const accuracy = typed ? correct / typed * 100 : 0;
    const minutes = (end - start) / 60;
    const grossWpm = minutes ? eventCount / 5 / minutes : 0;
    intervals.push({ startSecond: start, endSecond: end, entryEvents: eventCount, correctEvents, incorrectEvents, correctionEvents, errorEventsPerMinute: Math.round(incorrectEvents / minutes * 10) / 10, accuracy: Math.round(accuracy * 10) / 10, grossWpm: Math.round(grossWpm * 10) / 10, netWpm: Math.round(grossWpm * accuracy * 10 / 1000) / 10 });
  }
  return intervals;
}
