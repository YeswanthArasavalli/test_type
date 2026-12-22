import { describe, expect, it } from 'vitest';
import { buildExamIntervals, examBlockedInput, examBlockedKey, genericExamConfiguration, immutableExamSnapshot, validateExamConfiguration } from './exam';
import { applyAnswerEdit, calculateMetrics, emptyTypingLedger } from './engine';
import { analyzeWeaknesses, compareAccuracyAttempts, makeDrill, performanceChange, selectPreviousAccuracyAttempt, weightedIntervalWpm, type SavedAccuracyAttempt } from './training';

describe('examination configuration and restrictions', () => {
 it('clamps custom duration and word limit and snapshots configuration immutably', () => {
  const config = validateExamConfiguration({ durationMinutes: 99, maxWords: 12.8, hiddenPassage: true });
  expect(config.durationMinutes).toBe(30); expect(config.maxWords).toBe(12); expect(config.hiddenPassage).toBe(true);
  const frozen = immutableExamSnapshot(config); expect(Object.isFrozen(frozen)).toBe(true); expect(Object.isFrozen(frozen.scoringProfile)).toBe(true);
 });
 it('blocks disabled deletion, navigation, clipboard, and undo while leaving ordinary practice unrestricted', () => {
  expect(examBlockedKey('Backspace', {}, genericExamConfiguration)).toBe(true);
  expect(examBlockedKey('ArrowLeft', {}, genericExamConfiguration)).toBe(true);
  expect(examBlockedKey('CapsLock', {}, genericExamConfiguration)).toBe(true);
  expect(examBlockedKey('Tab', {}, genericExamConfiguration)).toBe(true);
  expect(examBlockedKey('Delete', {}, genericExamConfiguration)).toBe(true);
  expect(examBlockedKey('Home', {}, genericExamConfiguration)).toBe(true);
  expect(examBlockedKey('End', {}, genericExamConfiguration)).toBe(true);
  expect(examBlockedKey('Tab', {}, { ...genericExamConfiguration, allowTab: true })).toBe(false);
  expect(examBlockedKey('CapsLock', {}, { ...genericExamConfiguration, allowCapsLock: true })).toBe(false);
  expect(examBlockedKey('ArrowLeft', {}, { ...genericExamConfiguration, allowArrowNavigation: true })).toBe(false);
  expect(examBlockedInput('insertFromPaste', genericExamConfiguration, false)).toBe(true);
  expect(examBlockedInput('historyUndo', genericExamConfiguration, false)).toBe(true);
 });
 it('uses final-answer alignment for live targeted-drill prefixes', () => {
  const target='memorandum; material record; measured amount; amendment Exact-word rehearsal: and.';
  for(const answer of [target.slice(0,49),target.slice(0,55)]) {
   const ledger=applyAnswerEdit('',answer,target,emptyTypingLedger);
   const live=calculateMetrics(target,answer,30,ledger,true);
   expect(live.accuracy).toBe(100);
   expect(live.remainingMistakes).toBe(0);
   expect(live.correctEntryEvents).toBe([...answer].length);
  }
 });
});

describe('training analysis', () => {
 it('uses character opportunities and avoids character attribution after a length shift', () => {
  const repeated = analyzeWeaknesses('aaaa aaaa aaaa aaaa', 'baaa baaa baaa baaa');
  expect(repeated.some((x) => x.label === 'a' && x.opportunities === 16 && x.confidence === 'recurring')).toBe(true);
  expect(analyzeWeaknesses('the quick brown fox', 'x the quick brown fox').filter((x) => x.kind === 'character')).toEqual([]);
 });
 it('uses a general drill without sufficient evidence and targets recurring weaknesses deterministically', () => {
  expect(makeDrill([]).personalized).toBe(false);
  const one = makeDrill([{ kind: 'character', label: 'q', errors: 2, opportunities: 14, rate: 14.3, confidence: 'recurring' }]);
  expect(one.personalized).toBe(true); expect(one.text).toContain('q'); expect(one).toEqual(makeDrill([{ kind: 'character', label: 'q', errors: 2, opportunities: 14, rate: 14.3, confidence: 'recurring' }]));
 });
 it('retains corrected entry evidence and ranks a repeated error with opportunities as denominator', () => {
  const target = 'aaaaaaaaaaaa'; const wrong = 'bbbbbbbbbbbb';
  const ledger = applyAnswerEdit('', wrong, target, emptyTypingLedger);
  const corrected = applyAnswerEdit(wrong, 'abbbbbbbbbbb', target, ledger, { start: 0, end: 1, inputType: 'insertText' });
  const weakness = analyzeWeaknesses(target, 'abbbbbbbbbbb', 12, corrected).find((x) => x.label === 'a');
  expect(weakness).toMatchObject({ errors: 12, opportunities: 13, corrected: 1, remaining: 11, confidence: 'recurring', enteredCharacters: ['b'] });
  expect(calculateMetrics(target, 'abbbbbbbbbbb', 30, corrected).correctedMistakes).toBe(1);
  expect(analyzeWeaknesses('the quick brown fox', 'x the quick brown fox', 12).filter((x) => x.kind === 'character')).toEqual([]);
 });
 it('compares repeated accuracy attempts in percentage points and marks incomplete attempts', () => {
  const previous = { passageId:'p-51', netWpm:40, historicalAccuracy:94, accuracy:97, incorrectEntryEvents:8, correctedMistakes:3, uncorrectedMistakes:2, completion:80, reason:'manual-submission' };
  const current = { ...previous, netWpm:42, historicalAccuracy:95.5, accuracy:98, incorrectEntryEvents:6, correctedMistakes:4, uncorrectedMistakes:1, completion:100, reason:'passage-complete' };
  const comparison = compareAccuracyAttempts(previous,current)!;
  expect(comparison.previousComplete).toBe(false); expect(comparison.currentComplete).toBe(true);
  expect(comparison.rows.find((x) => x.label === 'Historical entry accuracy')).toMatchObject({ change:1.5, unit:'percentage points' });
  expect(comparison.rows.find((x) => x.label === 'Net WPM')?.change).toBe(2);
  expect(compareAccuracyAttempts(previous,{ ...current, passageId:'p-52' })).toBeNull();
 });
 it('selects the latest earlier comparable attempt, excludes self, and breaks timestamp ties by id', () => {
  const make = (id:string, finishedAt:string, patch:Partial<SavedAccuracyAttempt>={}):SavedAccuracyAttempt => ({ id, mode:'accuracy', status:'completed', finishedAt, passageId:'p-51', passageTextSnapshot:'same reference', netWpm:40, historicalAccuracy:94, accuracy:97, incorrectEntryEvents:8, correctedMistakes:3, uncorrectedMistakes:2, completion:80, reason:'manual', ...patch });
  const current = make('m-current','2026-12-21T12:00:00.000Z');
  const previous = selectPreviousAccuracyAttempt([
   current,
   make('b-old','2026-12-21T11:00:00.000Z'),
   make('a-tie','2026-12-21T12:00:00.000Z',{netWpm:31}),
   make('z-tie','2026-12-21T12:00:00.000Z',{netWpm:32}),
   make('future','2026-12-21T13:00:00.000Z'),
   make('other-passage','2026-12-21T11:59:00.000Z',{passageId:'p-52'}),
   make('other-mode','2026-12-21T11:59:00.000Z',{mode:'exam'}),
   make('interrupted','2026-12-21T11:59:00.000Z',{status:'interrupted'}),
   make('incompatible','2026-12-21T11:59:00.000Z',{historicalAccuracy:Number.NaN}),
   make('changed-reference','2026-12-21T11:59:00.000Z',{passageTextSnapshot:'different reference'}),
  ], current);
  expect(previous?.id).toBe('a-tie');
  expect(selectPreviousAccuracyAttempt([current],current)).toBeUndefined();
 });
 it('calculates a partial final interval and weights total speed by duration', () => {
  const samples = [
   { elapsedSeconds: 1, ledger: { entryEvents: 5, correctEntryEvents: 5, incorrectEntryEvents: 0, unresolvedErrors: [] }, answerLength: 5, correct: 5 },
   { elapsedSeconds: 60, ledger: { entryEvents: 305, correctEntryEvents: 300, incorrectEntryEvents: 5, unresolvedErrors: [true] }, answerLength: 300, correct: 299 },
   { elapsedSeconds: 90, ledger: { entryEvents: 455, correctEntryEvents: 445, incorrectEntryEvents: 10, unresolvedErrors: [true, true] }, answerLength: 450, correct: 448 },
  ];
  const intervals = buildExamIntervals(samples, 90);
  expect(intervals.map((i) => i.endSecond)).toEqual([60, 90]); expect(intervals[1]!.grossWpm).toBe(60);
  expect(weightedIntervalWpm(intervals)).toBe(60.7); expect(performanceChange(intervals)).not.toBeNull();
 });
 it('reconciles every cumulative entry event across quiet intervals and a final flush', () => {
  const ledger = (entryEvents:number, correctEntryEvents:number) => ({ entryEvents, correctEntryEvents, incorrectEntryEvents:entryEvents-correctEntryEvents, unresolvedErrors:[] });
  const samples = [
   { elapsedSeconds:0, ledger:ledger(0,0), answerLength:0, correct:0 },
   { elapsedSeconds:60, ledger:ledger(120,120), answerLength:120, correct:120 },
   { elapsedSeconds:120, ledger:ledger(120,120), answerLength:120, correct:120 },
   { elapsedSeconds:180, ledger:ledger(300,298), answerLength:298, correct:298 },
   { elapsedSeconds:300, ledger:ledger(777,776), answerLength:700, correct:699 },
  ];
  const intervals=buildExamIntervals(samples,300);
  expect(intervals).toHaveLength(5);
  expect(intervals.reduce((sum,row)=>sum+row.entryEvents,0)).toBe(777);
  expect(intervals.reduce((sum,row)=>sum+row.correctEvents,0)).toBe(776);
  expect(intervals.reduce((sum,row)=>sum+row.incorrectEvents,0)).toBe(1);
  expect(intervals.slice(2).some((row)=>row.entryEvents>0)).toBe(true);
 });
});
