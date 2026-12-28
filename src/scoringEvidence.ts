import { analyzeMistakes, type MistakeAnalysis } from './errorAnalysis';
import type { TypingLedger } from './engine';
import { countInvalidInputEvents, type ScoreEvidence } from './scoring';

export type ScoringSessionActions = {
  correctedMistakes: number;
  backspaceActions: number;
  deletedCharacters: number;
  invalidKeyActions: number;
};
export type ScoringEvidenceOptions = { referenceCharacters?: number };

// Timed continuous sessions concatenate the whole library. Their reporting
// threshold uses the text a 60 WPM pace would cover in the active time, capped
// at the reference length, so a full timed attempt is not judged against
// hundreds of passages the candidate never had time to reach.
export const TIMED_ATTEMPT_REFERENCE_WPM = 60;
export function timedAttemptReferenceCharacters(referenceCharacters: number, activeSeconds: number) {
  const reference = Math.max(0, Math.floor(referenceCharacters));
  const paced = Math.max(0, Math.ceil(Math.max(0, activeSeconds) * (TIMED_ATTEMPT_REFERENCE_WPM * 5 / 60)));
  return Math.min(reference, paced);
}

export function buildScoringEvidence(reference: string, answer: string, ledger: TypingLedger, actions: ScoringSessionActions, options: ScoringEvidenceOptions = {}): { evidence: ScoreEvidence; mistakeAnalysis: MistakeAnalysis } {
  const mistakeAnalysis = analyzeMistakes(reference, answer);
  const correctedHistoricalErrors = (ledger.events ?? []).filter((event) => event.incorrect && !event.active).length;
  // Omitted and repeated words are final word-level errors, not dozens of
  // per-character differences, so include them in the final error count.
  const finalAlignedCharacterErrors = mistakeAnalysis.characters.length + mistakeAnalysis.omittedWords + mistakeAnalysis.extraWords;
  const invalidInputEvents = countInvalidInputEvents(ledger.errorObservations ?? []);
  const evidence: ScoreEvidence = {
    attemptedCharacters: [...answer].length,
    referenceCharacters: options.referenceCharacters ?? [...reference].length,
    incorrectCharacterErrors: finalAlignedCharacterErrors,
    incorrectWordErrors: mistakeAnalysis.words.filter((item) => item.type === 'substitution' || item.type === 'transposition' || item.type === 'capitalization').length,
    incorrectEntryEvents: correctedHistoricalErrors + finalAlignedCharacterErrors,
    invalidInputEvents,
    invalidKeyActions: actions.invalidKeyActions,
    correctedMistakes: actions.correctedMistakes,
    backspaceActions: actions.backspaceActions,
    deletedCharacters: actions.deletedCharacters,
    omittedWords: mistakeAnalysis.omittedWords,
    extraWords: mistakeAnalysis.extraWords,
  };
  return { evidence, mistakeAnalysis };
}
