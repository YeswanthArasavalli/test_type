import { describe, expect, it } from 'vitest';
import { competitiveProfile, extremeProfile, noPenaltyProfile, standardProfile, scorePractice, wordPenaltyProfile, countInvalidInputEvents } from './scoring';
import { applyAnswerEdit, emptyTypingLedger } from './engine';

const evidence = (patch: Partial<Parameters<typeof scorePractice>[0]> = {}) => ({ attemptedCharacters: 3, incorrectCharacterErrors: 0, incorrectWordErrors: 0, correctedMistakes: 0, backspaceActions: 0, deletedCharacters: 0, omittedWords: 0, extraWords: 0, ...patch });

describe('practice scoring profiles', () => {
  it('keeps a no-penalty practice score at maximum marks', () => {
    expect(scorePractice(evidence({ incorrectCharacterErrors: 9, incorrectWordErrors: 4 }), noPenaltyProfile).finalScore).toBe(100);
  });
  it('uses mutually exclusive character and word bases', () => {
    const word = scorePractice(evidence({ incorrectCharacterErrors: 8, incorrectWordErrors: 1 }), { ...wordPenaltyProfile, wordPenalty: 2 });
    expect(word.characterErrorDeduction).toBe(0);
    expect(word.wordErrorDeduction).toBe(2);
    const character = scorePractice(evidence({ incorrectCharacterErrors: 4, incorrectWordErrors: 1 }), { ...noPenaltyProfile, characterPenalty: 0.25 });
    expect(character.wordErrorDeduction).toBe(0);
    expect(character.finalScore).toBe(99);
  });
  it('does not double-charge omitted or extra words through the substituted-word base', () => {
    const result = scorePractice(evidence({ incorrectWordErrors: 0, omittedWords: 1, extraWords: 1 }), { ...wordPenaltyProfile, wordPenalty: 2, omittedWordPenalty: 1, extraWordPenalty: 0.5 });
    expect(result.wordErrorDeduction).toBe(0);
    expect(result.omittedWordDeduction).toBe(1);
    expect(result.extraWordDeduction).toBe(0.5);
    expect(result.finalScore).toBe(98.5);
  });
  it('applies configured editing penalties additively and shows their sum', () => {
    const result = scorePractice(evidence({ incorrectCharacterErrors: 1, correctedMistakes: 1, backspaceActions: 1, deletedCharacters: 1 }), { ...noPenaltyProfile, characterPenalty: 0.25, correctedMistakePenalty: 0.1, backspacePenalty: 0.05, deletedCharacterPenalty: 0.05 });
    expect(result.totalDeductions).toBeCloseTo(0.45);
    expect(result.finalScore).toBe(99.55);
    expect(result.formula).toContain('additional deductions');
  });
  it('charges the TT-01 custom profile for one actual deletion, independently of the Backspace action', () => {
    let ledger = applyAnswerEdit('', 'A cx', 'A cl', emptyTypingLedger);
    ledger = applyAnswerEdit('A cx', 'A c', 'A cl', ledger); // inferred removal without beforeinput
    ledger = applyAnswerEdit('A c', 'A cl', 'A cl', ledger);
    const custom = { ...noPenaltyProfile, id: 'custom', basis: 'entry-events' as const, typingMistakePenalty: 1, correctedMistakePenalty: 2, backspacePenalty: 1, deletedCharacterPenalty: 4 };
    const result = scorePractice(evidence({ attemptedCharacters: 4, incorrectEntryEvents: ledger.incorrectEntryEvents, correctedMistakes: 1, backspaceActions: 1, deletedCharacters: ledger.editing?.deletedCharacters ?? 0 }), custom);
    expect(result.totalDeductions).toBe(8);
    expect(result.finalScore).toBe(92);
  });
  it('charges one custom deleted-character penalty for deleting one emoji grapheme', () => {
    let ledger = applyAnswerEdit('', 'A😀', 'A', emptyTypingLedger);
    ledger = applyAnswerEdit('A😀', 'A', 'A', ledger, { start: 3, end: 3, inputType: 'deleteContentBackward' });
    const custom = { ...noPenaltyProfile, id: 'custom', basis: 'entry-events' as const, typingMistakePenalty: 1, correctedMistakePenalty: 2, backspacePenalty: 1, deletedCharacterPenalty: 4 };
    expect(ledger).toMatchObject({ incorrectEntryEvents: 1, editing: { backspaceActions: 1, deletedCharacters: 1 } });
    const result = scorePractice(evidence({ attemptedCharacters: 1, incorrectEntryEvents: ledger.incorrectEntryEvents, correctedMistakes: 1, backspaceActions: 1, deletedCharacters: ledger.editing?.deletedCharacters ?? 0 }), custom);
    expect(result.totalDeductions).toBe(8);
    expect(result.finalScore).toBe(92);
  });
  it('describes a missing score floor accurately in the result formula', () => {
    const noFloor = scorePractice(evidence({ attemptedCharacters: 100 }), { ...standardProfile, scoreFloor: null });
    expect(noFloor.formula).toContain('no score floor');
    expect(noFloor.formula).not.toContain('floor 0');
    const zeroFloor = scorePractice(evidence({ attemptedCharacters: 100 }), { ...standardProfile, scoreFloor: 0 });
    expect(zeroFloor.formula).toContain('floor 0');
  });
  it('returns unavailable for empty input and clamps the score floor to maximum marks', () => {
    const empty = scorePractice(evidence({ attemptedCharacters: 0 }), noPenaltyProfile);
    expect(empty.scoreAvailable).toBe(false);
    expect(empty.finalScore).toBe(0);
    const bounded = scorePractice(evidence({ incorrectCharacterErrors: 5 }), { ...noPenaltyProfile, maximumMarks: 50, characterPenalty: 2, scoreFloor: 45 });
    expect(bounded.finalScore).toBe(45);
    expect(bounded.totalDeductions).toBe(10);
    const noDeduction = scorePractice(evidence(), { ...noPenaltyProfile, maximumMarks: 50, scoreFloor: 60 });
    expect(noDeduction.finalScore).toBe(50);
  });
  it.each([
    [standardProfile, 5, 4, 2, 89],
    [competitiveProfile, 10, 8, 4, 78],
    [extremeProfile, 25, 16, 6, 53],
  ] as const)('matches the approved $0 worked example', (profile, backspaceDeduction, mistakeDeduction, invalidDeduction, finalScore) => {
    const result = scorePractice(evidence({ backspaceActions: 5, incorrectEntryEvents: 8, invalidKeyActions: 2 }), profile);
    expect(result.backspaceDeduction).toBe(backspaceDeduction);
    expect(result.typingMistakeDeduction).toBe(mistakeDeduction);
    expect(result.invalidKeyDeduction).toBe(invalidDeduction);
    expect(result.totalDeductions).toBe(backspaceDeduction + mistakeDeduction + invalidDeduction);
    expect(result.finalScore).toBe(finalScore);
  });
  it('counts invalid symbols in place of letters once, while preserving corrected and repeated entry events', () => {
    expect(countInvalidInputEvents([
      { expected: 'a', entered: '#', incorrectEvents: 2 },
      { expected: 'A', entered: 'a', incorrectEvents: 1 },
      { expected: ',', entered: ';', incorrectEvents: 1 },
      { expected: 'a', entered: ' ', incorrectEvents: 3 },
    ])).toBe(2);
    const result = scorePractice(evidence({ incorrectEntryEvents: 5, invalidInputEvents: 2, correctedMistakes: 3, backspaceActions: 1 }), standardProfile);
    expect(result.typingMistakeEvents).toBe(3);
    expect(result.typingMistakeDeduction).toBe(1.5);
    expect(result.invalidKeyDeduction).toBe(2);
    expect(result.backspaceDeduction).toBe(1);
  });
  it('does not charge an unattempted suffix and distinguishes insufficient completion from success', () => {
    const result = scorePractice(evidence({ attemptedCharacters: 3, referenceCharacters: 500 }), standardProfile);
    expect(result.totalDeductions).toBe(0);
    expect(result.finalScore).toBe(100);
    expect(result.performanceEligible).toBe(false);
    expect(scorePractice(evidence({ attemptedCharacters: 0 }), standardProfile).scoreAvailable).toBe(false);
  });
  it('clamps approved profile scores at zero when deductions exceed maximum marks', () => {
    const result = scorePractice(evidence({ attemptedCharacters: 100, incorrectEntryEvents: 100, backspaceActions: 100, invalidKeyActions: 100 }), extremeProfile);
    expect(result.totalDeductions).toBe(1000);
    expect(result.finalScore).toBe(0);
  });
  it('charges a correct-character deletion as Backspace only, not as an incorrect entry', () => {
    const target = 'ab';
    const first = applyAnswerEdit('', 'ab', target, emptyTypingLedger, { start: 0, end: 0, inputType: 'insertText' });
    const deleted = applyAnswerEdit('ab', 'a', target, first, { start: 2, end: 2, inputType: 'deleteContentBackward' });
    const restored = applyAnswerEdit('a', 'ab', target, deleted, { start: 1, end: 1, inputType: 'insertText' });
    const result = scorePractice(evidence({ attemptedCharacters: 2, incorrectEntryEvents: restored.incorrectEntryEvents, backspaceActions: 1 }), standardProfile);
    expect(restored.incorrectEntryEvents).toBe(0);
    expect(result.typingMistakeDeduction).toBe(0);
    expect(result.backspaceDeduction).toBe(1);
    expect(result.finalScore).toBe(99);
  });
});
