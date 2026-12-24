export type ScoringBasis = 'character-errors' | 'word-errors' | 'entry-events';
export type ScoringProfile = {
  id: string;
  name: string;
  basis: ScoringBasis;
  maximumMarks: number;
  characterPenalty: number;
  wordPenalty: number;
  correctedMistakePenalty: number;
  backspacePenalty: number;
  typingMistakePenalty: number;
  invalidKeyPenalty: number;
  deletedCharacterPenalty: number;
  omittedWordPenalty: number;
  extraWordPenalty: number;
  scoreFloor: number | null;
};
export const noPenaltyProfile: ScoringProfile = { id: 'no-penalty', name: 'Practice: no penalties', basis: 'character-errors', maximumMarks: 100, characterPenalty: 0, wordPenalty: 0, correctedMistakePenalty: 0, backspacePenalty: 0, typingMistakePenalty: 0, invalidKeyPenalty: 0, deletedCharacterPenalty: 0, omittedWordPenalty: 0, extraWordPenalty: 0, scoreFloor: 0 };
export const characterPenaltyProfile: ScoringProfile = { ...noPenaltyProfile, id: 'character-penalty', name: 'Character-error practice', characterPenalty: 0.25 };
export const wordPenaltyProfile: ScoringProfile = { ...noPenaltyProfile, id: 'word-penalty', name: 'Word-error practice', basis: 'word-errors', wordPenalty: 1 };
export const correctionPenaltyProfile: ScoringProfile = { ...noPenaltyProfile, id: 'correction-penalty', name: 'Correction practice', correctedMistakePenalty: 0.25 };
export const standardProfile: ScoringProfile = { ...noPenaltyProfile, id: 'standard', name: 'Standard', basis: 'entry-events', backspacePenalty: 1, typingMistakePenalty: 0.5, invalidKeyPenalty: 1 };
export const competitiveProfile: ScoringProfile = { ...standardProfile, id: 'competitive', name: 'Competitive', backspacePenalty: 2, typingMistakePenalty: 1, invalidKeyPenalty: 2 };
export const extremeProfile: ScoringProfile = { ...standardProfile, id: 'extreme', name: 'Extreme', backspacePenalty: 5, typingMistakePenalty: 2, invalidKeyPenalty: 3 };

export type ScoreEvidence = { attemptedCharacters: number; referenceCharacters?: number; incorrectCharacterErrors: number; incorrectWordErrors: number; incorrectEntryEvents?: number; invalidInputEvents?: number; invalidKeyActions?: number; correctedMistakes: number; backspaceActions: number; deletedCharacters: number; omittedWords: number; extraWords: number };
export type ScoreResult = { scoreAvailable?: boolean; performanceEligible?: boolean; grossScore: number; characterErrorDeduction: number; wordErrorDeduction: number; typingMistakeDeduction: number; invalidKeyDeduction: number; invalidInputEvents?: number; invalidKeyActions?: number; typingMistakeEvents?: number; correctionDeduction: number; backspaceDeduction: number; deletedCharacterDeduction: number; omittedWordDeduction: number; extraWordDeduction: number; totalDeductions: number; finalScore: number; maximumMarks: number; scorePercentage: number; formula: string };
export function countInvalidInputEvents(observations: ReadonlyArray<{ expected: string; entered: string; incorrectEvents: number }>) {
  return observations.filter((x) => /\p{L}/u.test(x.expected) && !/\p{L}/u.test(x.entered) && !/\s/u.test(x.entered)).reduce((sum, x) => sum + clampCount(x.incorrectEvents), 0);
}
const clampCount = (value: number) => Number.isFinite(value) ? Math.max(0, value) : 0;
export function normalizeScoringProfile(value: Partial<ScoringProfile>): ScoringProfile {
  const n = (x: unknown, fallback: number) => typeof x === 'number' && Number.isFinite(x) ? Math.max(0, x) : fallback;
  const maximumMarks = n(value.maximumMarks, 100);
  return { ...noPenaltyProfile, ...value, id: typeof value.id === 'string' ? value.id : 'custom', name: typeof value.name === 'string' && value.name.trim() ? value.name.trim().slice(0, 80) : 'Custom practice profile', basis: value.basis === 'word-errors' || value.basis === 'entry-events' ? value.basis : 'character-errors', maximumMarks, characterPenalty: n(value.characterPenalty, 0), wordPenalty: n(value.wordPenalty, 0), correctedMistakePenalty: n(value.correctedMistakePenalty, 0), backspacePenalty: n(value.backspacePenalty, 0), typingMistakePenalty: n(value.typingMistakePenalty, 0), invalidKeyPenalty: n(value.invalidKeyPenalty, 0), deletedCharacterPenalty: n(value.deletedCharacterPenalty, 0), omittedWordPenalty: n(value.omittedWordPenalty, 0), extraWordPenalty: n(value.extraWordPenalty, 0), scoreFloor: value.scoreFloor === null ? null : Math.min(maximumMarks, n(value.scoreFloor, 0)) };
}
export function describeScoringProfile(rawProfile: ScoringProfile) {
  const p=normalizeScoringProfile(rawProfile); const base=p.basis==='character-errors'?`Gross score ${p.maximumMarks} − character errors × ${p.characterPenalty}`:p.basis==='word-errors'?`Gross score ${p.maximumMarks} − substituted, transposed, or capitalization word errors × ${p.wordPenalty}`:`Gross score ${p.maximumMarks} − Backspace actions × ${p.backspacePenalty} − typing mistakes × ${p.typingMistakePenalty} − invalid key actions × ${p.invalidKeyPenalty}`;
  const additions=[['corrected mistake',p.correctedMistakePenalty],['deleted character',p.deletedCharacterPenalty],['omitted word',p.omittedWordPenalty],['extra word',p.extraWordPenalty]].filter(([,n])=>Number(n)>0).map(([name,n])=>`${name} × ${n}`);
  return `${base}${additions.length?` − ${additions.join(' − ')}`:''}; ${p.scoreFloor===null?'no score floor':`floor ${p.scoreFloor}`}.`;
}
export function scorePractice(evidence: ScoreEvidence, rawProfile: ScoringProfile): ScoreResult {
  const p = normalizeScoringProfile(rawProfile);
  const scoreAvailable = clampCount(evidence.attemptedCharacters) > 0;
  const characterErrorDeduction = p.basis === 'character-errors' ? clampCount(evidence.incorrectCharacterErrors) * p.characterPenalty : 0;
  const wordErrorDeduction = p.basis === 'word-errors' ? clampCount(evidence.incorrectWordErrors) * p.wordPenalty : 0;
  const invalidInputEvents = clampCount(evidence.invalidInputEvents ?? 0);
  const typingMistakeEvents = Math.max(0, clampCount(evidence.incorrectEntryEvents ?? evidence.incorrectCharacterErrors) - invalidInputEvents);
  const typingMistakeDeduction = p.basis === 'entry-events' ? typingMistakeEvents * p.typingMistakePenalty : 0;
  const invalidKeyActions = clampCount(evidence.invalidKeyActions ?? 0);
  const invalidKeyDeduction = p.basis === 'entry-events' ? (invalidInputEvents + invalidKeyActions) * p.invalidKeyPenalty : 0;
  const correctionDeduction = clampCount(evidence.correctedMistakes) * p.correctedMistakePenalty;
  const backspaceDeduction = clampCount(evidence.backspaceActions) * p.backspacePenalty;
  const deletedCharacterDeduction = clampCount(evidence.deletedCharacters) * p.deletedCharacterPenalty;
  const omittedWordDeduction = clampCount(evidence.omittedWords) * p.omittedWordPenalty;
  const extraWordDeduction = clampCount(evidence.extraWords) * p.extraWordPenalty;
  const grossScore = p.maximumMarks;
  const totalDeductions = characterErrorDeduction + wordErrorDeduction + typingMistakeDeduction + invalidKeyDeduction + correctionDeduction + backspaceDeduction + deletedCharacterDeduction + omittedWordDeduction + extraWordDeduction;
  const raw = grossScore - totalDeductions;
  const finalScore = scoreAvailable ? Math.max(p.scoreFloor ?? -Infinity, Math.min(grossScore, raw)) : 0;
  const formula = p.basis === 'character-errors'
    ? `${p.maximumMarks} − (${evidence.incorrectCharacterErrors} character errors × ${p.characterPenalty})`
    : p.basis === 'word-errors' ? `${p.maximumMarks} − (${evidence.incorrectWordErrors} substituted, transposed, or capitalization word errors × ${p.wordPenalty})` : `${p.maximumMarks} − (${evidence.backspaceActions} Backspace actions × ${p.backspacePenalty}) − (${typingMistakeEvents} typing mistakes × ${p.typingMistakePenalty}) − (${invalidInputEvents + invalidKeyActions} invalid key actions × ${p.invalidKeyPenalty})`;
  const extras = [`${evidence.correctedMistakes} corrected × ${p.correctedMistakePenalty}`, ...(p.basis === 'entry-events' ? [] : [`${evidence.backspaceActions} Backspace actions × ${p.backspacePenalty}`]), `${evidence.deletedCharacters} deleted characters × ${p.deletedCharacterPenalty}`, `${evidence.omittedWords} omitted words × ${p.omittedWordPenalty}`, `${evidence.extraWords} extra words × ${p.extraWordPenalty}`];
  const attempted = clampCount(evidence.attemptedCharacters); const referenceLength = clampCount(evidence.referenceCharacters ?? attempted); const performanceEligible = scoreAvailable && attempted >= Math.max(10, Math.ceil(referenceLength * 0.1));
  return { scoreAvailable, performanceEligible, grossScore, characterErrorDeduction, wordErrorDeduction, typingMistakeDeduction, invalidKeyDeduction, invalidInputEvents, invalidKeyActions, typingMistakeEvents, correctionDeduction, backspaceDeduction, deletedCharacterDeduction, omittedWordDeduction, extraWordDeduction, totalDeductions, finalScore: Math.round(finalScore * 100) / 100, maximumMarks: p.maximumMarks, scorePercentage: scoreAvailable && p.maximumMarks ? Math.round(finalScore / p.maximumMarks * 1000) / 10 : 0, formula: scoreAvailable ? `${formula}; additional deductions: ${extras.join(', ')}${p.scoreFloor === null ? '; no score floor' : `; floor ${p.scoreFloor}`}` : 'No answer entered; score unavailable.' };
}
