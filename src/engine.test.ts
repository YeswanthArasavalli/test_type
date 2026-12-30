import { describe, expect, it } from 'vitest';
import { applyAnswerEdit, calculateMetrics, compareAnswer, createTypingLedger, emptyTypingLedger, formatTime, reconcileTypingLedger, withCanonicalBackspaceActions } from './engine';
import { buildContinuousPassage, passages } from './passages';

describe('typing comparison', () => {
  it('uses the observed Backspace action count consistently in final metrics', () => {
    const ledger = withCanonicalBackspaceActions(createTypingLedger('A', 'A'), 1);
    const result = calculateMetrics('A', 'A', 1, ledger, true);
    expect(result.backspaceActions).toBe(1);
    expect(ledger.editing?.backspaceActions).toBe(result.backspaceActions);
  });
  it('matches spaces, punctuation, capitalization, and line breaks character by character', () => {
    const result = compareAnswer('Case, test!\nNext.', 'Case, test!\nNext.');
    expect(result.complete).toBe(true); expect(result.correct).toBe(17); expect(result.incorrect).toBe(0);
    expect(compareAnswer('Case, test!', 'case, test!').incorrect).toBe(1);
    expect(compareAnswer('a b.', 'a b.').correct).toBe(4);
  });
  it('treats required leading and repeated whitespace as correct when it matches the reference', () => {
    const target='  The  Court  received the record.';
    const result=compareAnswer(target,target,true);
    expect(result.complete).toBe(true); expect(result.incorrect).toBe(0); expect(result.correct).toBe([...target].length);
  });
  it('reports wrong and extra characters, and keeps position at the target length', () => {
    const result = compareAnswer('abc', 'axcd');
    expect(result.correct).toBe(2); expect(result.incorrect).toBe(2); expect(result.position).toBe(3); expect(result.complete).toBe(false);
  });
  it('tracks historical entry events separately from current answer errors through deletion and correction', () => {
    let ledger = applyAnswerEdit('', 'ax', 'abc', emptyTypingLedger);
    expect(ledger).toMatchObject({ entryEvents: 2, correctEntryEvents: 1, incorrectEntryEvents: 1, unresolvedErrors: [false, true] });
    ledger = applyAnswerEdit('ax', 'a', 'abc', ledger);
    expect(ledger.incorrectEntryEvents).toBe(1); expect(ledger.unresolvedErrors.filter(Boolean)).toHaveLength(0);
    ledger = applyAnswerEdit('a', 'ax', 'abc', ledger);
    expect(ledger).toMatchObject({ entryEvents: 3, correctEntryEvents: 1, incorrectEntryEvents: 2, unresolvedErrors: [false, true] });
    const result = calculateMetrics('abc', 'ax', 10, ledger);
    expect(result.correctedMistakes).toBe(1); expect(result.uncorrectedMistakes).toBe(1);
    expect(result.accuracy).toBe(50); expect(result.historicalAccuracy).toBeCloseTo(33.3);
  });
  it('preserves marks through multiple deletions and counts a corrected wrong edit without borrowing positional errors', () => {
    let ledger = createTypingLedger('abcde', 'abxde');
    ledger = applyAnswerEdit('abxde', 'abe', 'abcde', ledger); // remove two characters, including the wrong x
    const result = calculateMetrics('abcde', 'abe', 60, ledger);
    expect(result.incorrectEntryEvents).toBe(1); expect(result.uncorrectedMistakes).toBe(1);
    expect(result.correctedMistakes).toBe(0); expect(result.incorrect).toBe(1);
  });
  it('does not record a deleted correct character as a mistake event', () => {
    const ledger = applyAnswerEdit('ab', 'a', 'ab', createTypingLedger('ab', 'ab'));
    const result = calculateMetrics('ab', 'a', 10, ledger);
    expect(result.entryEvents).toBe(2); expect(result.correctEntryEvents).toBe(2); expect(result.incorrectEntryEvents).toBe(0);
    expect(result.correctedMistakes).toBe(0); expect(result.uncorrectedMistakes).toBe(0);
  });
  it('counts extra characters as incorrect entry events and as final-answer errors', () => {
    const ledger = createTypingLedger('abc', 'abcd');
    const result = calculateMetrics('abc', 'abcd', 60, ledger);
    expect(result.entryEvents).toBe(4); expect(result.correctEntryEvents).toBe(3); expect(result.incorrectEntryEvents).toBe(1);
    expect(result.incorrect).toBe(1); expect(result.uncorrectedMistakes).toBe(1); expect(result.accuracy).toBe(75);
  });
  it('separates a shifted positional error from a wrong entry event during a middle edit', () => {
    let ledger = createTypingLedger('abc', 'ab');
    ledger = applyAnswerEdit('ab', 'axb', 'abc', ledger);
    expect(ledger.incorrectEntryEvents).toBe(1);
    expect(calculateMetrics('abc', 'axb', 10, ledger).incorrect).toBe(2);
    ledger = applyAnswerEdit('axb', 'abb', 'abc', ledger);
    const result = calculateMetrics('abc', 'abb', 10, ledger);
    expect(result.correctedMistakes).toBe(0); expect(result.uncorrectedMistakes).toBe(1);
    expect(result.incorrect).toBe(1); expect(result.incorrectEntryEvents).toBe(1);
  });
  it('uses the edit selection to preserve the correct mistake when repeated letters are deleted', () => {
    const target = 'aba'; const before = 'aaa';
    const ledger = createTypingLedger(target, before); // the middle a is an incorrect entry event
    const after = 'aa';
    const edited = applyAnswerEdit(before, after, target, ledger, { start: 0, end: 1, inputType: 'deleteByCut' });
    const result = calculateMetrics(target, after, 10, edited);
    expect(result.correctedMistakes).toBe(0); expect(result.uncorrectedMistakes).toBe(1);
    expect(result.incorrect).toBe(1);
  });
  it('counts text actually removed even when beforeinput metadata is unavailable', () => {
    let ledger = applyAnswerEdit('', 'A cx', 'A cl', emptyTypingLedger);
    ledger = applyAnswerEdit('A cx', 'A c', 'A cl', ledger); // browser/IME change without an inputType
    ledger = applyAnswerEdit('A c', 'A cl', 'A cl', ledger);
    const result = calculateMetrics('A cl', 'A cl', 60, ledger);
    expect(result).toMatchObject({ entryEvents: 5, correctEntryEvents: 4, incorrectEntryEvents: 1, correctedMistakes: 1, uncorrectedMistakes: 0, backspaceActions: 0, deletedCharacters: 1 });
  });
  it('counts selected and multi-character replacement removals, but not a no-op deletion', () => {
    let ledger = createTypingLedger('abcdef', 'abXdef');
    ledger = applyAnswerEdit('abXdef', 'abdef', 'abcdef', ledger, { start: 2, end: 3, inputType: 'deleteContentBackward' });
    expect(ledger.editing?.deletedCharacters).toBe(1);
    ledger = applyAnswerEdit('abdef', 'af', 'abcdef', ledger, { start: 1, end: 4, inputType: 'deleteByCut' });
    expect(ledger.editing).toMatchObject({ deletedCharacters: 4, selectionReplacements: 0 });
    ledger = applyAnswerEdit('af', 'af', 'abcdef', ledger, { start: 0, end: 0, inputType: 'deleteContentBackward' });
    expect(ledger.editing?.deletedCharacters).toBe(4);
    let replacement = createTypingLedger('abcdef', 'abcdef');
    replacement = applyAnswerEdit('abcdef', 'abXef', 'abcdef', replacement, { start: 2, end: 4, inputType: 'insertReplacementText' });
    expect(replacement.editing).toMatchObject({ deletedCharacters: 2, selectionReplacements: 1 });
  });
  it.each([
    ['A', 1],
    ['😀', 1],
    ['AB', 2],
    ['é', 1],
    ['e\u0301', 1],
    ['👨‍👩‍👧‍👦', 1],
    ['👍🏽', 1],
    ['🇺🇸', 1],
    ['A😀B👍🏽🇺🇸', 5],
  ])('counts removed grapheme clusters in %j as %i', (removedText, expectedCount) => {
    const ledger = createTypingLedger('', removedText);
    const deleted = applyAnswerEdit(removedText, '', '', ledger, { start: removedText.length, end: removedText.length, inputType: 'deleteContentBackward' });
    expect(deleted.editing?.deletedCharacters).toBe(expectedCount);
  });
  it('keeps consecutive and no-op Backspaces separate from grapheme deletion counts', () => {
    let ledger = createTypingLedger('', 'AB');
    ledger = applyAnswerEdit('AB', 'A', '', ledger, { start: 2, end: 2, inputType: 'deleteContentBackward' });
    ledger = applyAnswerEdit('A', '', '', ledger, { start: 1, end: 1, inputType: 'deleteContentBackward' });
    expect(ledger.editing).toMatchObject({ backspaceActions: 2, deletedCharacters: 2 });
    ledger = applyAnswerEdit('', '', '', ledger, { start: 0, end: 0, inputType: 'deleteContentBackward' });
    expect(ledger.editing).toMatchObject({ backspaceActions: 3, deletedCharacters: 2 });
  });
  it('counts graphemes removed in the middle, by selection, and during selection replacement', () => {
    let middle = createTypingLedger('', 'A👨‍👩‍👧‍👦B');
    middle = applyAnswerEdit('A👨‍👩‍👧‍👦B', 'AB', '', middle, { start: 12, end: 12, inputType: 'deleteContentBackward' });
    expect(middle.editing).toMatchObject({ backspaceActions: 1, deletedCharacters: 1, selectionReplacements: 0 });
    let multiple = createTypingLedger('', 'A👨‍👩‍👧‍👦B');
    multiple = applyAnswerEdit('A👨‍👩‍👧‍👦B', 'A👨‍👩‍👧‍👦', '', multiple, { start: 13, end: 13, inputType: 'deleteContentBackward' });
    multiple = applyAnswerEdit('A👨‍👩‍👧‍👦', 'A', '', multiple, { start: 12, end: 12, inputType: 'deleteContentBackward' });
    expect(multiple.editing).toMatchObject({ backspaceActions: 2, deletedCharacters: 2, selectionReplacements: 0 });
    let selected = createTypingLedger('', 'ABCD');
    selected = applyAnswerEdit('ABCD', 'AD', '', selected, { start: 1, end: 3, inputType: 'deleteByCut' });
    expect(selected.editing).toMatchObject({ deletedCharacters: 2, selectionReplacements: 0 });
    let selectedEmoji = createTypingLedger('', 'A👨‍👩‍👧‍👦B');
    selectedEmoji = applyAnswerEdit('A👨‍👩‍👧‍👦B', 'AB', '', selectedEmoji, { start: 1, end: 12, inputType: 'deleteContentBackward' });
    expect(selectedEmoji.editing).toMatchObject({ backspaceActions: 1, deletedCharacters: 1, selectionReplacements: 0 });
    let replacement = createTypingLedger('', 'A👨‍👩‍👧‍👦B');
    replacement = applyAnswerEdit('A👨‍👩‍👧‍👦B', 'AXB', '', replacement, { start: 1, end: 12, inputType: 'insertReplacementText' });
    expect(replacement.editing).toMatchObject({ deletedCharacters: 1, selectionReplacements: 1 });
  });
  it('calculates gross/net WPM with five-character words and corrected mistakes separately', () => {
    const ledger = createTypingLedger('abcdefghij', 'abcdefghijkl');
    ledger.unresolvedErrors = [];
    const result = calculateMetrics('abcdefghij', 'abcdefghij', 60, { ...ledger, entryEvents: 12, correctEntryEvents: 10, incorrectEntryEvents: 2 });
    expect(result.grossWpm).toBe(2.4); expect(result.netWpm).toBe(2.4); expect(result.accuracy).toBe(100);
    expect(result.correctedMistakes).toBe(2); expect(result.uncorrectedMistakes).toBe(0); expect(result.completion).toBe(100);
  });
  it('calculates current-answer accuracy, error percentage, words, and never negative net speed', () => {
    const result = calculateMetrics('abcdefghij', 'abcxef', 60);
    expect(result.grossWpm).toBeCloseTo(1.2); expect(result.correct).toBe(5); expect(result.incorrect).toBe(1);
    expect(result.accuracy).toBeCloseTo(83.3); expect(result.errorPercentage).toBeCloseTo(16.7); expect(result.wordsTyped).toBe(1);
    expect(calculateMetrics('abc', 'xxx', 10).netWpm).toBe(0);
  });
  it('keeps joined-word spacing errors isolated and reconciles final mistakes with the ledger', () => {
    const target = 'A clear message respects the purpose first,';
    const answer = 'Aclear message respectsthe purposefirst,';
    const ledger = createTypingLedger(target, answer);
    const result = calculateMetrics(target, answer, 60, ledger, true);
    expect(result.incorrect).toBe(3);
    expect(result.remainingMistakes).toBe(3);
    expect(result.uncorrectedMistakes).toBe(3);
    expect(result.uncorrectedMistakes).toBeGreaterThan(0);
    expect(result.historicalAccuracy).toBeLessThan(100);
    expect(result.correctedMistakes + result.uncorrectedMistakes).toBe(result.incorrectEntryEvents);
    expect(result.entryEvents).toBe(result.correctEntryEvents + result.incorrectEntryEvents);
  });
  it('never reports zero uncorrected mistakes or perfect historical accuracy while final errors exist', () => {
    const ledger = createTypingLedger('A clear', 'Aclear');
    const result = calculateMetrics('A clear', 'Aclear', 60, ledger, true);
    expect(result.incorrect).toBe(1);
    expect(result.remainingMistakes).toBe(1);
    expect(result.uncorrectedMistakes).toBe(1);
    expect(result.historicalAccuracy).toBeLessThan(100);
    expect(result.correctedMistakes).toBe(0);
    expect(result.incorrectEntryEvents).toBe(1);
    expect(result.entryEvents).toBe(result.correctEntryEvents + result.incorrectEntryEvents);
  });
  it('counts omitted and repeated words as one final error rather than character explosions', () => {
    const omittedAnswer = 'A message';
    const omittedLedger = createTypingLedger('A clear message', omittedAnswer);
    const omitted = calculateMetrics('A clear message', omittedAnswer, 60, omittedLedger, true);
    expect(omitted.incorrect).toBe(1);
    expect(omitted.uncorrectedMistakes).toBe(1);
    expect(omitted.correctedMistakes + omitted.uncorrectedMistakes).toBe(omitted.incorrectEntryEvents);
    expect(omitted.historicalAccuracy).toBeLessThan(100);
    const repeatedAnswer = 'A clear clear message';
    const repeatedLedger = createTypingLedger('A clear message', repeatedAnswer);
    const repeated = calculateMetrics('A clear message', repeatedAnswer, 60, repeatedLedger, true);
    expect(repeated.incorrect).toBe(1);
    expect(repeated.uncorrectedMistakes).toBe(1);
    expect(repeated.correctedMistakes + repeated.uncorrectedMistakes).toBe(repeated.incorrectEntryEvents);
  });
  it('keeps physical entry-event totals aligned with the reconciled ledger during endurance attempts', () => {
    const run = buildContinuousPassage(passages[0]!);
    const answer = 'abcdefghijklmno';
    const ledger = reconcileTypingLedger(run.text, answer, createTypingLedger(run.text, answer));
    const result = calculateMetrics(run.text, answer, 242, ledger, true);
    expect(result.entryEvents).toBe(15);
    expect(result.entryEvents).toBe(result.correctEntryEvents + result.incorrectEntryEvents);
    expect(result.incorrectEntryEvents).toBe(ledger.incorrectEntryEvents);
    expect(result.correctEntryEvents).toBe(ledger.correctEntryEvents);
    expect(result.uncorrectedMistakes).toBeLessThanOrEqual(result.incorrectEntryEvents);
    expect(result.correctedMistakes + result.uncorrectedMistakes).toBe(result.incorrectEntryEvents);
  });
  it('never invents phantom entry events when an omission has no wrong physical entry', () => {
    const ledger = reconcileTypingLedger('attachments. The court', 'attache', createTypingLedger('attachments. The court', 'attache'));
    const result = calculateMetrics('attachments. The court', 'attache', 60, ledger, true);
    expect(result.incorrect).toBe(1);
    expect(result.entryEvents).toBe(7);
    expect(result.entryEvents).toBe(result.correctEntryEvents + result.incorrectEntryEvents);
    expect(result.incorrectEntryEvents).toBe(1);
    expect(result.uncorrectedMistakes).toBe(1);
    expect(result.correctedMistakes).toBe(0);
  });
  it('handles zero-input and zero-duration safely without counting untyped target characters', () => {
    const result = calculateMetrics('a long passage', '', 0);
    expect(result.entered).toBe(0); expect(result.correct).toBe(0); expect(result.accuracy).toBe(0); expect(result.historicalAccuracy).toBe(0);
    expect(result.grossWpm).toBe(0); expect(result.netWpm).toBe(0); expect(result.completion).toBe(0);
  });
  it('formats timers without negative values', () => { expect(formatTime(65)).toBe('01:05'); expect(formatTime(-4)).toBe('00:00'); });
});
