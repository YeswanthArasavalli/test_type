import { alignAttempt, alignAttemptFast } from './alignment';
import { analyzeMistakes } from './errorAnalysis';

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
export type TypingEvent = { id: number; expected: string; entered: string; incorrect: boolean; invalid: boolean; active: boolean; corrected: boolean; provisional?:boolean; observed?:boolean; expectedIndex?:number };
export type TypingLedger = { entryEvents: number; correctEntryEvents: number; incorrectEntryEvents: number; unresolvedErrors: boolean[]; characterOpportunities?: CharacterOpportunity[]; errorObservations?: ErrorObservation[]; editing?: { backspaceActions: number; deleteActions: number; deletedCharacters: number; selectionReplacements: number }; events?: TypingEvent[]; currentEventIds?: number[]; nextEventId?: number };
export type TextEdit = { start: number; end: number; inputType: string };
export const emptyTypingLedger: TypingLedger = { entryEvents: 0, correctEntryEvents: 0, incorrectEntryEvents: 0, unresolvedErrors: [], characterOpportunities: [], errorObservations: [] };
export function withCanonicalBackspaceActions(ledger: TypingLedger, backspaceActions: number): TypingLedger {
  return { ...ledger, editing: { backspaceActions, deleteActions: ledger.editing?.deleteActions ?? 0, deletedCharacters: ledger.editing?.deletedCharacters ?? 0, selectionReplacements: ledger.editing?.selectionReplacements ?? 0 } };
}
const targetCharacterCache = new Map<string, string[]>();
// The ES2023 browser baseline includes Intl.Segmenter. A code-point fallback
// would silently overcount combining and joined emoji, so no lossy fallback is used.
const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
function countGraphemeClusters(text: string) {
  let count = 0;
  for (const _segment of graphemeSegmenter.segment(text)) count++;
  return count;
}
function changedText(before: string[], after: string[]) {
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++;
  let suffix = 0;
  while (suffix < before.length - prefix && suffix < after.length - prefix && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix++;
  return {
    removed: before.slice(prefix, before.length - suffix).join(''),
    inserted: after.slice(prefix, after.length - suffix).join(''),
  };
}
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

export function compareAnswer(target: string, answer: string, optimal=false) {
  const typed = [...answer];
  const expected = targetCharacters(target); const { operations } = optimal ? alignAttempt(target,answer) : alignAttemptFast(target, answer);
  const correct = operations.filter((x) => x.kind === 'same').length;
  const missing = operations.filter((x) => x.kind === 'missing' && (x.typedIndex < typed.length || typed.length >= expected.length)).length;
  const incorrect = typed.length - correct + missing;
  const position = Math.min(expected.length, operations.reduce((latest, x) => x.typedIndex < typed.length ? Math.max(latest, x.expectedIndex + 1) : latest, 0));
  return { typed, expected, correct, incorrect, position, complete: typed.length === expected.length && correct === expected.length };
}

function classifyCurrent(target: string, answer: string, ids: number[], events: TypingEvent[], finalAlignment = false) {
  const { window, operations } = alignAttemptFast(target, answer);
  const mapping: Array<{ expected: string; incorrect: boolean; invalid: boolean; provisional:boolean; expectedIndex?:number }> = Array.from({ length: [...answer].length }, () => ({ expected: '', incorrect: true, invalid: false, provisional:false }));
  for (const op of operations) {
    if (op.kind === 'same') mapping[op.typedIndex] = { expected: window[op.expectedIndex] ?? '', expectedIndex:op.expectedIndex, incorrect: false, invalid: false, provisional:false };
    else if (op.kind === 'substitution') {
      const expected = window[op.expectedIndex] ?? ''; const entered = [...answer][op.typedIndex] ?? '';
      mapping[op.typedIndex] = { expected, expectedIndex:op.expectedIndex, incorrect: true, invalid: /\p{L}/u.test(expected) && !/\p{L}/u.test(entered) && !/\s/u.test(entered), provisional:op.typedIndex === [...answer].length-1 && [...answer].length < [...target].length };
    }
  }
  for (let i = 0; i < ids.length; i++) {
    const event = events.find((x) => x.id === ids[i]); const current = mapping[i];
    if (event && current) {
      // The first alignment and a tail classification are provisional. Once an
      // event is anchored, it is immutable historical evidence; later cursor
      // shifts cannot turn correct entries into false mistakes.
      const mayReconcile=finalAlignment || !event.observed || Boolean(event.provisional);
      if(mayReconcile)Object.assign(event,{expected:current.expected,entered:[...answer][i]??'',incorrect:current.incorrect,invalid:current.invalid && !/\s/u.test([...answer][i]??''),provisional:current.provisional,observed:true,active:true,expectedIndex:current.expectedIndex});
      else event.active=true;
    }
  }
  return ids.map((id) => events.find((item) => item.id === id)?.incorrect ?? true);
}

function reconciledEntryCounts(entryEvents: number, physicalIncorrect: number, finalErrors: number, activeIncorrect: number) {
  const activeCurrentIncorrect = Math.min(activeIncorrect, physicalIncorrect);
  const historicalIncorrect = Math.max(0, physicalIncorrect - activeCurrentIncorrect);
  const cappedErrors = Math.min(finalErrors, entryEvents);
  // Final errors can exceed physical incorrect events when an omission or a
  // grouped word error has no matching wrong key entry. Reclassify existing
  // correct events instead of inventing phantom entry events; conversely,
  // collapse extra active incorrect events when one word-level error spans
  // several entries.
  const collapsedActiveIncorrect = Math.min(activeCurrentIncorrect, cappedErrors);
  const incorrectEntryEvents = Math.min(entryEvents, Math.max(historicalIncorrect + collapsedActiveIncorrect, cappedErrors));
  const correctEntryEvents = entryEvents - incorrectEntryEvents;
  const uncorrectedMistakes = Math.min(finalErrors, incorrectEntryEvents);
  const correctedMistakes = incorrectEntryEvents - uncorrectedMistakes;
  return { entryEvents, correctEntryEvents, incorrectEntryEvents, correctedMistakes, uncorrectedMistakes };
}

export function reconcileTypingLedger(target:string, answer:string, ledger:TypingLedger):TypingLedger {
  const events=(ledger.events??[]).map((event)=>({...event})); const ids=[...(ledger.currentEventIds??[])];
  const marks=classifyCurrent(target,answer,ids,events,true); const errors=events.filter((x)=>x.incorrect); const grouped=new Map<string,ErrorObservation>();
  for(const item of errors){const key=`${item.expected}\u0000${item.entered}`;const row=grouped.get(key)??{expected:item.expected,entered:item.entered,category:entryCategory(item.expected),incorrectEvents:0,correctedEvents:0,remaining:0};row.incorrectEvents++;if(item.active)row.remaining++;else row.correctedEvents++;grouped.set(key,row);}
  const analysis=analyzeMistakes(target,answer);
  const finalErrors=analysis.characters.length+analysis.omittedWords+analysis.extraWords;
  const activeIncorrect=events.filter((event)=>event.active&&event.incorrect).length;
  const counts=reconciledEntryCounts(events.length,errors.length,finalErrors,activeIncorrect);
  return {...ledger,events,unresolvedErrors:marks,...counts,errorObservations:[...grouped.values()]};
}

/**
 * Entry events are kept separately from text alignment. Active characters are
 * re-aligned after every edit so a single insertion/deletion cannot poison the
 * rest of the line. Removed events retain their last aligned classification;
 * they are historical actions and are not erased by later correction.
 */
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
  // The text diff is the source of truth for removed characters. beforeinput
  // is not consistently delivered for browser, OSK, assistive, and alternate
  // input-method edits, so deletion penalties cannot depend on inputType.
  // Alignment above uses code-point indexes; browser selection offsets are
  // UTF-16. Use the actual selected slice for selection edits and the text
  // diff for other edits, without changing the ledger's alignment positions.
  const changed = changedText(before, after);
  const removedText = previous === next ? '' : edit && edit.end > edit.start ? previous.slice(edit.start, edit.end) : changed.removed;
  const removedCharacters = countGraphemeClusters(removedText);
  const selectionReplacement = removedCharacters > 0 && changed.inserted.length > 0;
  const events = (ledger.events ?? []).map((event) => ({ ...event }));
  let currentIds = [...(ledger.currentEventIds ?? before.map((_, index) => index + 1))];
  let nextEventId = ledger.nextEventId ?? (events.length ? Math.max(...events.map((x) => x.id)) + 1 : currentIds.length + 1);
  if (!ledger.events) events.push(...before.map((char, index) => ({ id: currentIds[index]!, expected: expected[index] ?? '', entered: char, incorrect: ledger.unresolvedErrors[index] ?? char !== expected[index], invalid: false, active: true, corrected: false })));
  classifyCurrent(target, previous, currentIds, events);
  for (const id of currentIds.slice(start, end)) {
    const removed = events.find((x) => x.id === id);
    if (removed) { removed.active = false; if (removed.incorrect) removed.corrected = true; }
  }
  const insertedIds = inserted.map(() => { const id = nextEventId++; events.push({ id, expected: '', entered: '', incorrect: false, invalid: false, active: true, corrected: false }); return id; });
  currentIds = [...currentIds.slice(0, start), ...insertedIds, ...currentIds.slice(end)];
  const marks = classifyCurrent(target, next, currentIds, events);
  if (edit && insertedIds.length && inserted.some((char) => /\s/u.test(char))) {
    // Spaces can align interchangeably when a user adds one beside an already
    // correct boundary. Preserve the new physical space against the cursor's
    // reference position so it cannot borrow the identity of the old space.
    const prior = alignAttemptFast(target, previous).operations;
    let expectedCursor = 0;
    for (const op of prior) if (op.typedIndex < start && op.kind !== 'extra') expectedCursor = Math.max(expectedCursor, op.expectedIndex + 1);
    for (let offset = 0; offset < insertedIds.length; offset++) {
      const event = events.find((item) => item.id === insertedIds[offset]); if (!event) continue;
      const entered = inserted[offset] ?? ''; if (!/\s/u.test(entered)) continue;
      const expectedIndex = expectedCursor + offset;
      const want = expected[expectedIndex] ?? '';
      if (entered === want) continue;
      event.expected = want; event.entered = entered; event.expectedIndex = expectedIndex < expected.length ? expectedIndex : undefined;
      event.incorrect = true; event.invalid = false;
      event.provisional = false; event.observed = true; event.active = true;
    }
  }
  const characterOpportunities = [...(ledger.characterOpportunities ?? [])];
  for (const id of insertedIds) { const want = events.find((item) => item.id === id)?.expected; if (!want) continue; const existing = characterOpportunities.find((item) => item.expected === want); if (existing) existing.opportunities++; else characterOpportunities.push({ expected: want, category: entryCategory(want), opportunities: 1 }); }
  const errors = events.filter((x) => x.incorrect);
  const observationMap = new Map<string, ErrorObservation>();
  for (const item of errors) {
    const key = `${item.expected}\u0000${item.entered}`; const row = observationMap.get(key) ?? { expected: item.expected, entered: item.entered, category: entryCategory(item.expected), incorrectEvents: 0, correctedEvents: 0, remaining: 0 };
    row.incorrectEvents++; if (item.active) row.remaining++; else row.correctedEvents++; observationMap.set(key, row);
  }
  const errorObservations = [...observationMap.values()];
  return {
    entryEvents: events.length,
    correctEntryEvents: events.length - errors.length,
    incorrectEntryEvents: errors.length,
    unresolvedErrors: marks,
    characterOpportunities,
    errorObservations,
    currentEventIds: currentIds, events, nextEventId,
    editing: { backspaceActions: (ledger.editing?.backspaceActions ?? 0) + (edit?.inputType === 'deleteContentBackward' || edit?.inputType === 'deleteWordBackward' ? 1 : 0), deleteActions: (ledger.editing?.deleteActions ?? 0) + (edit?.inputType === 'deleteContentForward' || edit?.inputType === 'deleteWordForward' ? 1 : 0), deletedCharacters: (ledger.editing?.deletedCharacters ?? 0) + removedCharacters, selectionReplacements: (ledger.editing?.selectionReplacements ?? 0) + (selectionReplacement ? 1 : 0) },
  };
}

export function createTypingLedger(target: string, answer: string): TypingLedger {
  return applyAnswerEdit('', answer, target, emptyTypingLedger);
}

export function calculateMetrics(target: string, answer: string, seconds: number, ledger = createTypingLedger(target, answer), optimal=false, completionReferenceLength?: number): Metrics {
  const minutes = Math.max(seconds, 0) / 60;
  const entered = [...answer].length;
  let correct:number, incorrect:number, missing:number, attemptedReference:number;
  if (optimal) {
    const finalAnalysis=analyzeMistakes(target,answer);
    const omittedWords=finalAnalysis.omittedWords;
    const extraWords=finalAnalysis.extraWords;
    missing=finalAnalysis.characters.filter((x)=>x.type==='missing').length+omittedWords;
    incorrect=finalAnalysis.characters.length+omittedWords+extraWords;
    correct=Math.max(0,entered+missing-incorrect);
    attemptedReference=Math.max(0,[...target].length-finalAnalysis.unattemptedCharacters);
  } else {
    ({correct,incorrect}=compareAnswer(target,answer));
    const {operations}=alignAttemptFast(target,answer);
    missing=operations.filter((x)=>x.kind==='missing'&&(x.typedIndex<entered||entered>=[...target].length)).length;
    attemptedReference=operations.reduce((latest,x)=>x.typedIndex<entered?Math.max(latest,x.expectedIndex+1):latest,0);
  }
  const grossWpm = minutes > 0 ? Math.round((ledger.entryEvents / 5 / minutes) * 10) / 10 : 0;
  const accuracy = entered + missing ? Math.round((correct / (entered + missing)) * 1000) / 10 : 0;
  // Final answer errors are the source of truth for uncorrected mistakes, but
  // entry-event counts must stay tied to the physical ledger so interval and
  // historical totals cannot drift from the events that were actually typed.
  let activeCurrentIncorrect = 0;
  if (ledger.events && ledger.currentEventIds) {
    const eventsById = new Map(ledger.events.map((event) => [event.id, event]));
    activeCurrentIncorrect = ledger.currentEventIds.slice(0, entered).filter((id) => {
      const event = eventsById.get(id);
      return Boolean(event?.incorrect && event.active);
    }).length;
  }
  const physicalEntryEvents = ledger.events ? ledger.events.length : ledger.entryEvents;
  const { entryEvents, correctEntryEvents, incorrectEntryEvents, correctedMistakes, uncorrectedMistakes } = reconciledEntryCounts(physicalEntryEvents, ledger.incorrectEntryEvents, incorrect, activeCurrentIncorrect);
  const historicalAccuracy = entryEvents ? Math.round((correctEntryEvents / entryEvents) * 1000) / 10 : 0;
  const netWpm = Math.max(0, Math.round((grossWpm * accuracy / 100) * 10) / 10);
  return {
    grossWpm, netWpm, accuracy, entered, correct, incorrect,
    entryEvents, correctEntryEvents,
    incorrectEntryEvents, historicalAccuracy,
    correctedMistakes, uncorrectedMistakes,
    remainingMistakes: incorrect,
    errorPercentage: entered + missing ? Math.round(incorrect / (entered + missing) * 1000) / 10 : 0,
    wordsTyped: Math.floor(entered / 5), completion: completionReferenceLength && completionReferenceLength > 0 ? Math.min(100, Math.round(attemptedReference / completionReferenceLength * 100)) : target.length ? Math.min(100, Math.round(attemptedReference / target.length * 100)) : 100,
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
