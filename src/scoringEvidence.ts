import { analyzeMistakes, type MistakeAnalysis } from './errorAnalysis';
import type { TypingLedger } from './engine';
import { countInvalidInputEvents, type ScoreEvidence } from './scoring';

export type ScoringSessionActions = {
  correctedMistakes: number;
  backspaceActions: number;
  deletedCharacters: number;
  invalidKeyActions: number;
};

export function buildScoringEvidence(reference: string, answer: string, ledger: TypingLedger, actions: ScoringSessionActions): { evidence: ScoreEvidence; mistakeAnalysis: MistakeAnalysis } {
  const mistakeAnalysis = analyzeMistakes(reference, answer);
  const correctedHistoricalErrors = (ledger.events ?? []).filter((event) => event.incorrect && !event.active).length;
  const finalAlignedCharacterErrors = mistakeAnalysis.characters.length;
  const invalidInputEvents = countInvalidInputEvents(ledger.errorObservations ?? []);
  const evidence: ScoreEvidence = {
    attemptedCharacters: [...answer].length,
    referenceCharacters: [...reference].length,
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
