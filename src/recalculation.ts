import { analyzeMistakes } from './errorAnalysis';
import { scorePractice, type ScoreEvidence, type ScoringProfile } from './scoring';
import { timedAttemptReferenceCharacters } from './scoringEvidence';
import { currentProvenance } from './provenance';
import type { Session, StoredExam } from './storage';
import {
  cutoffCategoryFromConfiguration,
  evaluateExamPreset,
  examPresetScoringProfile,
  isExamPresetId,
  normalizePresetText,
  presetIdFromConfiguration,
  type ExamPresetId,
} from './examPresets';

function effectiveReference(presetId: ExamPresetId | null, reference: string): string {
  return presetId ? normalizePresetText(presetId, reference) : reference;
}

function recomputeScore(reference: string, answer: string, profile: ScoringProfile, record: { editing?: { invalidKeyActions?: number; backspaceActions?: number; deletedCharacters?: number }; correctedMistakes?: number; backspaceActions?: number; deletedCharacters?: number; activeSeconds?: number }, timedContinuous: boolean) {
  const analysis = analyzeMistakes(reference, answer);
  const corrected = Math.max(0, record.correctedMistakes ?? 0);
  const finalAlignedErrors = analysis.characters.length + analysis.omittedWords + analysis.extraWords;
  const evidence: ScoreEvidence = {
    attemptedCharacters: [...answer].length,
    referenceCharacters: timedContinuous ? timedAttemptReferenceCharacters([...reference].length, record.activeSeconds ?? 0) : [...reference].length,
    incorrectCharacterErrors: finalAlignedErrors,
    incorrectWordErrors: analysis.words.filter((item) => item.type === 'substitution' || item.type === 'transposition' || item.type === 'capitalization').length,
    incorrectEntryEvents: corrected + finalAlignedErrors,
    invalidInputEvents: 0,
    invalidKeyActions: record.editing?.invalidKeyActions ?? 0,
    correctedMistakes: corrected,
    backspaceActions: record.editing?.backspaceActions ?? record.backspaceActions ?? 0,
    deletedCharacters: record.editing?.deletedCharacters ?? record.deletedCharacters ?? 0,
    omittedWords: analysis.omittedWords,
    extraWords: analysis.extraWords,
  };
  return { score: scorePractice(evidence, profile), mistakeAnalysis: analysis };
}

export function canRecalculateSession(session: Session): boolean {
  return Boolean(session.passageTextSnapshot && typeof session.answer === 'string' && session.scoringProfile);
}

export function recalculateSession(session: Session, now = new Date()): Session {
  if (!canRecalculateSession(session)) throw new Error('This legacy record does not have enough saved inputs to recalculate.');
  const reference = session.passageTextSnapshot!;
  const answer = session.answer!;
  const profile = session.scoringProfile!;
  const timedContinuous = session.mode === 'Timed test';
  const { score, mistakeAnalysis } = recomputeScore(reference, answer, profile, { ...session, activeSeconds: session.duration }, timedContinuous);
  const updated: Session = {
    ...session,
    score,
    mistakeAnalysis,
    provenance: currentProvenance(now),
    legacyRecord: false,
  };
  delete updated.legacyReason;
  return updated;
}

export function canRecalculateExam(exam: StoredExam): boolean {
  return Boolean(typeof exam.answer === 'string' && exam.passageTextSnapshot && (exam.scoringProfile || (exam.configuration && typeof exam.configuration === 'object' && 'scoringProfile' in exam.configuration)));
}

function examProfile(exam: StoredExam): ScoringProfile | undefined {
  if (exam.scoringProfile) return exam.scoringProfile;
  const config = exam.configuration as { scoringProfile?: ScoringProfile } | null;
  if (config?.scoringProfile) return config.scoringProfile;
  if (presetIdFromConfiguration(exam.configuration)) return examPresetScoringProfile;
  return undefined;
}

export function recalculateExam(exam: StoredExam, now = new Date()): StoredExam {
  if (!canRecalculateExam(exam)) throw new Error('This legacy record does not have enough saved inputs to recalculate.');
  const presetRaw = presetIdFromConfiguration(exam.configuration);
  const presetId = isExamPresetId(presetRaw) ? presetRaw : null;
  const reference = effectiveReference(presetId, exam.passageTextSnapshot!);
  const profile = examProfile(exam)!;
  const config = exam.configuration as { durationMinutes?: number } | null;
  const timedContinuous = exam.mode === 'endurance';
  const { score, mistakeAnalysis } = recomputeScore(reference, exam.answer, profile, { ...exam.metrics, editing: exam.editing, activeSeconds: exam.metrics.activeSeconds }, timedContinuous);
  const updated: StoredExam = {
    ...exam,
    scoringProfile: profile,
    score,
    mistakeAnalysis,
    provenance: currentProvenance(now),
    legacyRecord: false,
  };
  if (presetId) {
    const category = cutoffCategoryFromConfiguration(exam.configuration);
    updated.presetResult = evaluateExamPreset({
      presetId,
      referenceText: reference,
      answer: exam.answer,
      metrics: exam.metrics,
      durationMinutes: config?.durationMinutes ?? 10,
      category,
      mistakeAnalysis,
    });
  }
  delete updated.legacyReason;
  return updated;
}
