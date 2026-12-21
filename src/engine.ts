export type Metrics = {
  grossWpm: number; netWpm: number; accuracy: number; entered: number;
  correct: number; incorrect: number; correctedMistakes: number;
  remainingMistakes: number; errorPercentage: number; wordsTyped: number;
  entryEvents: number; correctEntryEvents: number; incorrectEntryEvents: number;
  historicalAccuracy: number; uncorrectedMistakes: number;
  completion: number; activeSeconds: number;
  backspaceActions?: number; deleteActions?: number; deletedCharacters?: number; selectionReplacements?: number;
};
export type EntryCategory = 'character' | 'capitalization' | 'punctuation' | 'space' | 'number' | 'extra';
export type CharacterOpportunity = { expected: string; category: EntryCategory; opportunities: number };
export type ErrorObservation = { expected: string; entered: string; category: EntryCategory; incorrectEvents: number; correctedEvents: number; remaining: number };
export type TypingLedger = { entryEvents: number; correctEntryEvents: number; incorrectEntryEvents: number; unresolvedErrors: boolean[]; characterOpportunities?: CharacterOpportunity[]; errorObservations?: ErrorObservation[]; editing?: { backspaceActions: number; deleteActions: number; deletedCharacters: number; selectionReplacements: number } };
export type TextEdit = { start: number; end: number; inputType: string };
export const emptyTypingLedger: TypingLedger = { entryEvents: 0, correctEntryEvents: 0, incorrectEntryEvents: 0, unresolvedErrors: [], characterOpportunities: [], errorObservations: [] };
const targetCharacterCache = new Map<string, string[]>();
function targetCharacters(target: string) {
  let characters = targetCharacterCache.get(target);
  if (!characters) {
    characters = [...target];
    if (targetCharacterCache.size >= 400) targetCharacterCache.delete(targetCharacterCache.keys().next().value!);
    targetCharacterCache.set(target, characters);
  }
  return characters;
}

function entryCategory(expected: string): EntryCategory {
  if (expected === ' ') return 'space';
  if (/\d/u.test(expected)) return 'number';
  if (/[.,;:!?"'()[\]{}-]/u.test(expected)) return 'punctuation';
  if (/\p{Lu}/u.test(expected)) return 'capitalization';
  return 'character';
}

export function compareAnswer(target: string, answer: string) {
  const typed = [...answer];
  const expected = targetCharacters(target);
  let current = 0;
  while (current < typed.length && current < expected.length && typed[current] === expected[current]) current++;
  const correct = typed.reduce((sum, char, i) => sum + (char === expected[i] ? 1 : 0), 0);
  const incorrect = typed.length - correct;
  return { typed, expected, correct, incorrect, position: Math.min(typed.length, expected.length), complete: typed.length >= expected.length && correct === expected.length };
}

/** Preserves error marks for untouched text and records each inserted/replaced character event. */
export function applyAnswerEdit(previous: string, next: string, target: string, ledger: TypingLedger, edit?: TextEdit): TypingLedger {
  const before = [...previous]; const after = [...next]; const expected = targetCharacters(target);
  let start = -1; let end = -1; let inserted: string[] = [];
  if (edit) {
    start = Math.min(before.length, Math.max(0, edit.start)); end = Math.min(before.length, Math.max(start, edit.end));
    if (start === end && edit.inputType === 'deleteContentBackward') start = Math.max(0, start - 1);
    else if (start === end && edit.inputType === 'deleteContentForward') end = Math.min(before.length, end + 1);
    else if (start === end && edit.inputType === 'deleteWordBackward') { while (start > 0 && /\s/u.test(before[start - 1])) start--; while (start > 0 && !/\s/u.test(before[start - 1])) start--; }
    else if (start === end && edit.inputType === 'deleteWordForward') { while (end < before.length && !/\s/u.test(before[end])) end++; while (end < before.length && /\s/u.test(before[end])) end++; }
    const insertedCount = after.length - (before.length - (end - start));
    if (insertedCount >= 0 && before.slice(0, start).join('') === after.slice(0, start).join('') && before.slice(end).join('') === after.slice(start + insertedCount).join('')) inserted = after.slice(start, start + insertedCount);
    else start = end = -1;
  }
  if (start < 0) {
    start = 0;
    while (start < before.length && start < after.length && before[start] === after[start]) start++;
    let suffix = 0;
    while (suffix < before.length - start && suffix < after.length - start && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix++;
    end = before.length - suffix;
    inserted = after.slice(start, after.length - suffix);
  }
  const oldMarks = ledger.unresolvedErrors;
  const insertedMarks = inserted.map((char, index) => char !== expected[start + index]);
  const keptSuffix = oldMarks.slice(end);
  const correctEntryEvents = insertedMarks.filter((wrong) => !wrong).length;
  const incorrectEntryEvents = insertedMarks.length - correctEntryEvents;
  const characterOpportunities = [...(ledger.characterOpportunities ?? [])];
  const errorObservations = [...(ledger.errorObservations ?? [])].map((item) => ({ ...item }));
  const opportunity = (char: string) => { const existing = characterOpportunities.find((item) => item.expected === char); if (existing) existing.opportunities++; else characterOpportunities.push({ expected: char, category: entryCategory(char), opportunities: 1 }); };
  const observeError = (want: string, got: string) => { const category = entryCategory(want); const existing = errorObservations.find((item) => item.expected === want && item.entered === got); if (existing) { existing.incorrectEvents++; existing.remaining++; } else errorObservations.push({ expected: want, entered: got, category, incorrectEvents: 1, correctedEvents: 0, remaining: 1 }); };
  inserted.forEach((char, index) => { const want = expected[start + index]; if (want === undefined) return; opportunity(want); if (char !== want) observeError(want, char); });
  for (let index = start; index < Math.min(end, oldMarks.length); index++) if (oldMarks[index]) {
    const want = expected[index]; const got = before[index]; if (want === undefined || got === undefined) continue;
    const previous = errorObservations.find((item) => item.expected === want && item.entered === got);
    if (previous && previous.remaining > 0) { previous.correctedEvents++; previous.remaining--; }
  }
  return {
    entryEvents: ledger.entryEvents + insertedMarks.length,
    correctEntryEvents: ledger.correctEntryEvents + correctEntryEvents,
    incorrectEntryEvents: ledger.incorrectEntryEvents + incorrectEntryEvents,
    unresolvedErrors: [...oldMarks.slice(0, start), ...insertedMarks, ...keptSuffix],
    characterOpportunities,
    errorObservations,
    editing: { backspaceActions: (ledger.editing?.backspaceActions ?? 0) + (edit?.inputType === 'deleteContentBackward' || edit?.inputType === 'deleteWordBackward' ? 1 : 0), deleteActions: (ledger.editing?.deleteActions ?? 0) + (edit?.inputType === 'deleteContentForward' || edit?.inputType === 'deleteWordForward' ? 1 : 0), deletedCharacters: (ledger.editing?.deletedCharacters ?? 0) + (edit?.inputType?.startsWith('delete') ? Math.max(0, end - start) : 0), selectionReplacements: (ledger.editing?.selectionReplacements ?? 0) + (edit && edit.end > edit.start && inserted.length ? 1 : 0) },
  };
}

export function createTypingLedger(target: string, answer: string): TypingLedger {
  return applyAnswerEdit('', answer, target, emptyTypingLedger);
}

export function calculateMetrics(target: string, answer: string, seconds: number, ledger = createTypingLedger(target, answer)): Metrics {
  const { correct, incorrect } = compareAnswer(target, answer);
  const minutes = Math.max(seconds, 0) / 60;
  const entered = [...answer].length;
  const grossWpm = minutes > 0 ? Math.round((ledger.entryEvents / 5 / minutes) * 10) / 10 : 0;
  const accuracy = entered ? Math.round((correct / entered) * 1000) / 10 : 0;
  const historicalAccuracy = ledger.entryEvents ? Math.round((ledger.correctEntryEvents / ledger.entryEvents) * 1000) / 10 : 0;
  const uncorrectedMistakes = ledger.unresolvedErrors.filter(Boolean).length;
  const netWpm = Math.max(0, Math.round((grossWpm * accuracy / 100) * 10) / 10);
  return {
    grossWpm, netWpm, accuracy, entered, correct, incorrect,
    entryEvents: ledger.entryEvents, correctEntryEvents: ledger.correctEntryEvents,
    incorrectEntryEvents: ledger.incorrectEntryEvents, historicalAccuracy,
    correctedMistakes: ledger.incorrectEntryEvents - uncorrectedMistakes, uncorrectedMistakes,
    remainingMistakes: incorrect,
    errorPercentage: entered ? Math.round(incorrect / entered * 1000) / 10 : 0,
    wordsTyped: Math.floor(entered / 5), completion: target.length ? Math.min(100, Math.round(correct / target.length * 100)) : 100,
    activeSeconds: Math.max(0, Math.floor(seconds)),
    backspaceActions: ledger.editing?.backspaceActions ?? 0,
    deleteActions: ledger.editing?.deleteActions ?? 0,
    deletedCharacters: ledger.editing?.deletedCharacters ?? 0,
    selectionReplacements: ledger.editing?.selectionReplacements ?? 0,
  };
}

export function formatTime(seconds: number) {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}
