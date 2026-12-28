import type { ExamInterval, ExamConfiguration } from './exam';
import type { TypingLedger } from './engine';
import { alignAttempt, alignOptimal } from './alignment';
export type Weakness = { kind: 'character' | 'capitalization' | 'punctuation' | 'space' | 'number' | 'word'; label: string; errors: number; opportunities: number; rate: number; confidence: 'insufficient sample' | 'recurring'; corrected?: number; remaining?: number; enteredCharacters?: string[] };
const punctuation = /[.,;:!?"'()[\]{}-]/u;
const numeric = /\d/u;
export function analyzeWeaknesses(target: string, answer: string, minimumOpportunities = 12, ledger?: TypingLedger): Weakness[] {
 const { expected, typed, operations } = alignAttempt(target, answer);
 const counts = new Map<string, { errors: number; opportunities: number; kind: Weakness['kind']; label: string }>();
 for (const op of operations) {
  if (op.kind === 'extra') continue;
  if (op.kind === 'missing' && !(op.typedIndex < typed.length || typed.length >= expected.length)) continue;
  const e = expected[op.expectedIndex]!;
  const kind: Weakness['kind'] = e === ' ' ? 'space' : numeric.test(e) ? 'number' : punctuation.test(e) ? 'punctuation' : e !== e.toLowerCase() ? 'capitalization' : 'character';
  const key = kind + ':' + e; const current = counts.get(key) ?? { errors: 0, opportunities: 0, kind, label: e === ' ' ? 'space' : e };
  current.opportunities++; if (op.kind !== 'same') current.errors++; counts.set(key, current);
 }
 const words = target.match(/\S+/gu) ?? [], answerWords = answer.match(/\S+/gu) ?? [];
 const normalizeWord = (word: string) => word.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
 const wordOps = alignOptimal(words, answerWords, (a, b) => a === b, true);
 for (const op of wordOps) {
  if (op.kind === 'extra') continue;
  if (op.kind === 'missing' && !(op.typedIndex < answerWords.length || answerWords.length >= words.length)) continue;
  const word = words[op.expectedIndex]!;
  const answered = op.kind === 'missing' ? '' : answerWords[op.typedIndex] ?? '';
  const key = 'word:' + word.toLowerCase();
  const current = counts.get(key) ?? { errors: 0, opportunities: 0, kind: 'word' as const, label: word };
  current.opportunities++; if (normalizeWord(answered) !== normalizeWord(word)) current.errors++; counts.set(key, current);
 }
 if (ledger?.errorObservations?.length) {
  counts.clear();
  for (const opportunity of ledger.characterOpportunities ?? []) {
   const kind = opportunity.category === 'extra' ? 'character' : opportunity.category;
   const key = kind + ':' + opportunity.expected;
   const current = counts.get(key) ?? { errors: 0, opportunities: 0, kind, label: opportunity.expected === ' ' ? 'space' : opportunity.expected };
   current.opportunities += opportunity.opportunities; counts.set(key, current);
  }
  const enteredBy = new Map<string, Set<string>>(); const correctedBy = new Map<string, number>(); const remainingBy = new Map<string, number>();
  for (const event of ledger.errorObservations) {
   const kind = event.category === 'extra' ? 'character' : event.category; const key = kind + ':' + event.expected;
   const current = counts.get(key) ?? { errors: 0, opportunities: 0, kind, label: event.expected === ' ' ? 'space' : event.expected };
   current.errors += event.incorrectEvents; counts.set(key, current);
   const entered = enteredBy.get(key) ?? new Set<string>(); entered.add(event.entered); enteredBy.set(key, entered);
   correctedBy.set(key, (correctedBy.get(key) ?? 0) + event.correctedEvents); remainingBy.set(key, (remainingBy.get(key) ?? 0) + event.remaining);
  }
  return [...counts.entries()].map(([key, v]) => ({ ...v, rate: v.opportunities ? Math.round(v.errors / v.opportunities * 1000) / 10 : 0, confidence: v.opportunities >= minimumOpportunities ? 'recurring' : 'insufficient sample', corrected: correctedBy.get(key) ?? 0, remaining: remainingBy.get(key) ?? 0, enteredCharacters: [...(enteredBy.get(key) ?? [])] } as Weakness)).filter((v) => v.errors > 0).sort((a, b) => (b.confidence === 'recurring' ? 1 : 0) - (a.confidence === 'recurring' ? 1 : 0) || b.rate - a.rate || b.errors - a.errors).slice(0, 12);
 }
 return [...counts.values()].map((v) => ({ ...v, kind: v.kind === 'character' && /[A-Z]/u.test(v.label) ? 'capitalization' : v.kind, rate: v.opportunities ? Math.round(v.errors / v.opportunities * 1000) / 10 : 0, confidence: v.opportunities >= minimumOpportunities ? 'recurring' : 'insufficient sample' } as Weakness)).filter((v) => v.errors > 0).sort((a, b) => (b.confidence === 'recurring' ? 1 : 0) - (a.confidence === 'recurring' ? 1 : 0) || b.rate - a.rate || b.errors - a.errors).slice(0, 12);
}
export function makeDrill(weaknesses: Weakness[], seed = 1) {
 const items = weaknesses.filter((w) => w.confidence === 'recurring');
 if (!items.length) return { personalized: false, label: 'General accuracy drill', text: 'Please review the written record carefully. Each figure, date, and reference must agree with the supporting document. The clerk checked the final copy before it was sent.' };
 const examples: Record<string,string> = { a:'appeal; application; authority; administrative record', b:'brief; board; supporting basis; verified balance', c:'court; certified copy; compliance; case record', d:'direction; delivered document; disputed date; record', e:'evidence; reference; service; received request; reasoned decision', f:'file; finding; final order; factual review', g:'government; judgment; signed register; legal ground', h:'hearing; chronology; authorised officer; each matter', i:'inquiry; official instruction; filing; written decision', j:'judgment; adjudication; justified conclusion; subject', k:'working record; known fact; checked document; final mark', l:'legal issue; ledger; listed matter; applicable rule', m:'memorandum; material record; measured amount; amendment', n:'notice; numbered entry; reasoned note; written finding', o:'order; official record; outcome; supporting document', p:'proceeding; paragraph; principal amount; public notice', q:'question; equal opportunity; subsequent request; sequence', r:'record; registry; reference; reason; correct entry', s:'service; statement; submission; signed schedule', t:'test; date; statutory text; supporting statement', u:'authority; disputed rule; due process; subsequent review', v:'verification; evidence; revised entry; relevant event', w:'written order; witness; review; working paper', y:'year; payment; inquiry; chronology; separately', z:'zero balance; authorised; finalised; recorded value' };
 const prompts = items.slice(0, 5).map((w) => w.kind === 'word' ? 'Exact-word rehearsal: ' + w.label + '. Type it once, then use it in a sentence: the officer checked ' + w.label + ' against the signed record.' : w.kind === 'number' ? 'Reference ' + w.label + ' / 2048; dated 17.06.2026; item ' + w.label + ' is recorded.' : w.kind === 'punctuation' ? 'Order: “' + w.label + '”; check (and confirm) the entry.' : w.kind === 'space' ? 'A clear record keeps each word distinct and readable.' : w.kind === 'capitalization' ? 'The Registry recorded ' + w.label + ' in the Official File.' : examples[w.label.toLowerCase()] ?? 'The clerk reviewed the record, checked each reference, and confirmed the final entry.');
 return { personalized: true, label: 'Targeted drill (' + items.slice(0, 5).map((w) => w.label).join(', ') + ')', text: Array.from({ length: 3 }, (_, i) => prompts[(i + Math.abs(seed)) % prompts.length]).join(' ') };
}
export function addWordMistakeEvidence<T extends { word:string; errors:number; opportunities:number; entered:string[] }>(base: Weakness[], rows:T[], minimumOpportunities=3): Weakness[] {
 const words:Weakness[]=rows.map((x)=>({kind:'word',label:x.word,errors:x.errors,opportunities:x.opportunities,rate:x.opportunities?Math.round(x.errors/x.opportunities*1000)/10:0,confidence:x.opportunities>=minimumOpportunities&&x.errors>=2?'recurring':'insufficient sample',corrected:0,remaining:x.errors,enteredCharacters:x.entered}));
 return [...base,...words].sort((a,b)=>(b.confidence==='recurring'?1:0)-(a.confidence==='recurring'?1:0)||b.rate-a.rate||b.errors-a.errors).slice(0,12);
}
export type ExamDraft = { configuration: Readonly<ExamConfiguration>; passageId: string; startedAt: string; mode: 'exam' | 'accuracy' | 'drill' | 'endurance' };
export function freezeExamDraft(configuration: ExamConfiguration, passageId: string, mode: ExamDraft['mode']): ExamDraft { return Object.freeze({ configuration: Object.freeze({ ...configuration }), passageId, startedAt: new Date().toISOString(), mode }); }
export function weightedIntervalWpm(intervals: ExamInterval[]) { const seconds = intervals.reduce((n, i) => n + i.endSecond - i.startSecond, 0); const chars = intervals.reduce((n, i) => n + i.entryEvents, 0); return seconds ? Math.round(chars / 5 / (seconds / 60) * 10) / 10 : 0; }
export function performanceChange(intervals: ExamInterval[]) { if (intervals.length < 2) return null; return Math.round((intervals.at(-1)!.netWpm - intervals[0]!.netWpm) * 10) / 10; }
export type AccuracyAttempt = { passageId: string; netWpm: number; historicalAccuracy: number; accuracy: number; incorrectEntryEvents: number; correctedMistakes: number; uncorrectedMistakes: number; completion: number; reason: string };
export type SavedAccuracyAttempt = AccuracyAttempt & { id: string; mode: string; status: 'completed' | 'interrupted'; finishedAt: string; passageTextSnapshot?: string };
export function selectPreviousAccuracyAttempt(records: SavedAccuracyAttempt[], current: SavedAccuracyAttempt): SavedAccuracyAttempt | undefined {
 const metricKeys: Array<keyof AccuracyAttempt> = ['netWpm','historicalAccuracy','accuracy','incorrectEntryEvents','correctedMistakes','uncorrectedMistakes','completion'];
 const hasMetrics = (record: SavedAccuracyAttempt) => metricKeys.every((key) => Number.isFinite(record[key]));
 const currentTime = Date.parse(current.finishedAt);
 if (!Number.isFinite(currentTime) || !hasMetrics(current)) return undefined;
 return records.filter((record) => {
  const time = Date.parse(record.finishedAt);
  if (record.id === current.id || record.status !== 'completed' || record.mode !== current.mode || record.passageId !== current.passageId || !Number.isFinite(time) || !hasMetrics(record)) return false;
  if (record.passageTextSnapshot !== undefined && current.passageTextSnapshot !== undefined && record.passageTextSnapshot !== current.passageTextSnapshot) return false;
  return time < currentTime || time === currentTime && record.id.localeCompare(current.id) < 0;
 }).sort((a,b) => Date.parse(b.finishedAt)-Date.parse(a.finishedAt) || b.id.localeCompare(a.id))[0];
}
export function compareAccuracyAttempts(previous: AccuracyAttempt, current: AccuracyAttempt) {
 if (previous.passageId !== current.passageId) return null;
 const delta = (a: number, b: number) => Math.round((b-a)*10)/10;
 return { samePassage: true as const, previousComplete: previous.completion >= 100, currentComplete: current.completion >= 100, rows: [
  { label: 'Net WPM', previous: previous.netWpm, current: current.netWpm, change: delta(previous.netWpm,current.netWpm), unit: 'WPM' },
  { label: 'Historical entry accuracy', previous: previous.historicalAccuracy, current: current.historicalAccuracy, change: delta(previous.historicalAccuracy,current.historicalAccuracy), unit: 'percentage points' },
  { label: 'Final-answer accuracy', previous: previous.accuracy, current: current.accuracy, change: delta(previous.accuracy,current.accuracy), unit: 'percentage points' },
  { label: 'Incorrect entry events', previous: previous.incorrectEntryEvents, current: current.incorrectEntryEvents, change: delta(previous.incorrectEntryEvents,current.incorrectEntryEvents), unit: 'events' },
  { label: 'Corrected mistakes', previous: previous.correctedMistakes, current: current.correctedMistakes, change: delta(previous.correctedMistakes,current.correctedMistakes), unit: 'events' },
  { label: 'Remaining mistakes', previous: previous.uncorrectedMistakes, current: current.uncorrectedMistakes, change: delta(previous.uncorrectedMistakes,current.uncorrectedMistakes), unit: 'errors' },
  { label: 'Completion', previous: previous.completion, current: current.completion, change: delta(previous.completion,current.completion), unit: 'percentage points' },
 ], previousReason: previous.reason, currentReason: current.reason };
}
export type IntervalSample = { elapsedSeconds: number; ledger: TypingLedger; answerLength: number; correct: number };
