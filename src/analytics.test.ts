import { describe, expect, it } from 'vitest';
import { aggregateAnalytics, filterAnalyticsRecords, unifyRecords, type AnalyticsRecord } from './analytics';
import type { Session, StoredExam } from './storage';

const validScore = (performanceEligible = true) => ({ performanceEligible, grossScore:100, typingMistakeDeduction:0, invalidKeyDeduction:0, characterErrorDeduction:0, wordErrorDeduction:0, correctionDeduction:0, backspaceDeduction:0, deletedCharacterDeduction:0, omittedWordDeduction:0, extraWordDeduction:0, totalDeductions:0, finalScore:100, maximumMarks:100, scorePercentage:100, formula:'test formula' });
const record = (patch: Partial<AnalyticsRecord>): AnalyticsRecord => ({ id:'s1', scoringProfileId:'standard', scoringProfileName:'Standard', score:validScore(), passageId:'p1', passageTitle:'One', category:'Legal English', difficulty:'Advanced', type:'normal', status:'completed', startedAt:'2026-06-01T10:00:00.000Z', finishedAt:'2026-06-01T10:10:00.000Z', durationSeconds:600, entryMetricsAvailable:true, metrics:{ grossWpm:30,netWpm:27,accuracy:90,entered:300,correct:270,incorrect:30,correctedMistakes:5,remainingMistakes:4,errorPercentage:10,wordsTyped:60,entryEvents:300,correctEntryEvents:270,incorrectEntryEvents:30,historicalAccuracy:90,uncorrectedMistakes:4,completion:90,activeSeconds:600 }, ...patch });
describe('analytics aggregation', () => {
 it('weights speed and accuracy by their actual denominators and excludes interrupted sessions', () => {
  const a = record({id:'a',durationSeconds:60,metrics:{...record({}).metrics,grossWpm:60,netWpm:50,entryEvents:100,correctEntryEvents:90,incorrectEntryEvents:10,entered:100,correct:90,incorrect:10,accuracy:90}});
  const b = record({id:'b',durationSeconds:540,metrics:{...record({}).metrics,grossWpm:30,netWpm:25,entryEvents:900,correctEntryEvents:810,incorrectEntryEvents:90,entered:900,correct:810,incorrect:90,accuracy:90}});
  const interrupted = record({id:'i',status:'interrupted',durationSeconds:600,metrics:{...record({}).metrics,entryEvents:10000,correctEntryEvents:0}});
  const stats = aggregateAnalytics([a,b,interrupted]);
  expect(stats.completed).toBe(2); expect(stats.interrupted).toBe(1); expect(stats.weightedGrossWpm).toBe(33);
  expect(stats.historicalAccuracy).toBe(90); expect(stats.finalAccuracy).toBe(90); expect(stats.entryEvents).toBe(1000);
 });
 it('aggregates final-answer accuracy from aligned character counts, not entry-event accuracy', () => {
  const short = record({ id:'partial', finishedAt:'2026-06-12T10:10:00.000Z', metrics:{ ...record({}).metrics, entered:7, correct:7, incorrect:1, accuracy:87.5, entryEvents:7, correctEntryEvents:7, incorrectEntryEvents:0, historicalAccuracy:100 } });
  const single = aggregateAnalytics([short]);
  expect(single.finalAccuracy).toBe(87.5);
  expect(single.historicalAccuracy).toBe(100);
  expect(single.trend[0]?.finalAccuracy).toBe(87.5);
  const longer = record({ id:'long', finishedAt:'2026-06-12T10:15:00.000Z', metrics:{ ...record({}).metrics, entered:40, correct:30, incorrect:10, accuracy:75 } });
  const multiple = aggregateAnalytics([short, longer]);
  expect(multiple.finalAccuracy).toBeCloseTo(37 / 48 * 100, 10);
  expect(multiple.trend[0]?.finalAccuracy).toBeCloseTo(37 / 48 * 100, 10);
 });
 it('excludes records without a valid final-answer denominator from weighted accuracy', () => {
  const unavailable = record({ id:'legacy-without-aligned-counts', metrics:{ ...record({}).metrics, entered:0, correct:0, incorrect:0, accuracy:90 } });
  expect(aggregateAnalytics([unavailable]).finalAccuracy).toBeNull();
  expect(aggregateAnalytics([record({ id:'valid' }), unavailable]).finalAccuracy).toBe(90);
 });
 it('marks event-based accuracy unavailable when only legacy rows lack event evidence', () => {
  const stats = aggregateAnalytics([record({entryMetricsAvailable:false})]);
  expect(stats.historicalAccuracy).toBeNull(); expect(stats.historicalCoverage).toBe(0); expect(stats.finalAccuracy).toBe(90);
 });
 it('keeps practice scores grouped by their immutable profile snapshots', () => {
  const a = record({ id:'a', scoringProfileId:'characters-v1', scoringProfileName:'Character practice', score:{ performanceEligible:true, grossScore:100, typingMistakeDeduction:0, invalidKeyDeduction:0, characterErrorDeduction:3, wordErrorDeduction:0, correctionDeduction:0, backspaceDeduction:0, deletedCharacterDeduction:0, omittedWordDeduction:0, extraWordDeduction:0, totalDeductions:3, finalScore:97, maximumMarks:100, scorePercentage:97, formula:'character formula' }, editing:{ backspaceActions:2, deleteActions:1, deletedCharacters:3, selectionReplacements:0, undoActions:0, redoActions:0 } });
  const b = record({ id:'b', scoringProfileId:'words-v1', scoringProfileName:'Word practice', score:{ performanceEligible:true, grossScore:50, typingMistakeDeduction:0, invalidKeyDeduction:0, characterErrorDeduction:0, wordErrorDeduction:10, correctionDeduction:0, backspaceDeduction:0, deletedCharacterDeduction:0, omittedWordDeduction:0, extraWordDeduction:0, totalDeductions:10, finalScore:40, maximumMarks:50, scorePercentage:80, formula:'word formula' } });
  const stats = aggregateAnalytics([a,b]);
  expect(stats.scoreProfiles).toHaveLength(2);
  expect(stats.editingSummary).toMatchObject({ availableSessions:1, backspaceActions:2, deleteActions:1, deletedCharacters:3 });
 });
 it('keeps unscored practice records and editing totals while excluding them from scored-performance averages', () => {
  const unscored=record({id:'unscored',scoringProfileId:'no-penalty',scoringProfileName:'Practice: no penalties',durationSeconds:120,metrics:{...record({}).metrics,grossWpm:90,netWpm:80,accuracy:99,entered:100,correct:99,incorrect:1},score:{grossScore:100,characterErrorDeduction:0,wordErrorDeduction:0,typingMistakeDeduction:0,invalidKeyDeduction:0,correctionDeduction:0,backspaceDeduction:0,deletedCharacterDeduction:0,omittedWordDeduction:0,extraWordDeduction:0,totalDeductions:0,finalScore:100,maximumMarks:100,scorePercentage:100,formula:'unscored'},editing:{backspaceActions:2,deleteActions:1,deletedCharacters:2,selectionReplacements:0,undoActions:0,redoActions:0}});
  const scored=record({id:'scored',scoringProfileId:'standard',scoringProfileName:'Standard',durationSeconds:60,metrics:{...record({}).metrics,grossWpm:40,netWpm:30,accuracy:80,entered:20,correct:16,incorrect:4}});
  const stats=aggregateAnalytics([unscored,scored]);
  expect(stats).toMatchObject({records:2,completed:2,activeSeconds:180,averageSessionWpm:30,weightedGrossWpm:40,finalAccuracy:80,bestWpm:30});
  expect(stats.editingSummary).toMatchObject({backspaceActions:2,deleteActions:1,deletedCharacters:2});
  expect(stats.scoreProfiles.map((x)=>x.id)).not.toContain('no-penalty');
  const onlyUnscored=aggregateAnalytics([unscored]);
  expect(onlyUnscored).toMatchObject({records:1,completed:1,activeSeconds:120,averageSessionWpm:null,weightedGrossWpm:null,finalAccuracy:null});
  expect(onlyUnscored.editingSummary.backspaceActions).toBe(2);
 });
 it('deduplicates stable IDs across session and examination stores',()=>{
  const m=record({id:'same'}).metrics;
  const session:Session={...m,id:'same',passageId:'p1',passageTitle:'session',mode:'Practice',completedAt:'2026-06-01T10:01:00Z',duration:60};
  const exam:StoredExam={id:'same',status:'completed',startedAt:'2026-06-01T10:00:00Z',finishedAt:'2026-06-01T10:02:00Z',passageId:'p1',passageTitle:'exam',configuration:{durationMinutes:1},answer:'text',reason:'timer-expired',metrics:m,intervals:[],mode:'exam',weaknessSummary:[]};
  const rows=unifyRecords([session],[exam]);expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({type:'exam',passageTitle:'exam'});expect(aggregateAnalytics(rows).completed).toBe(1);
 });
 it('keeps empty attempts visible while excluding them from completed performance aggregates',()=>{
  const empty=record({id:'empty',type:'exam',status:'empty',durationSeconds:0,metrics:{...record({}).metrics,entered:0,correct:0,incorrect:0,entryEvents:0,correctEntryEvents:0,incorrectEntryEvents:0,netWpm:0,grossWpm:0,accuracy:0,activeSeconds:0}});
  const rows=[empty];
  expect(aggregateAnalytics(rows)).toMatchObject({records:1,completed:0,interrupted:0,empty:1,activeSeconds:0,bestWpm:null,finalAccuracy:null});
  expect(filterAnalyticsRecords(rows,{period:'all',status:'empty'})).toEqual(rows);
 });
 it('keeps an empty normal practice history record without counting a completed performance session',()=>{
  const metrics={...record({}).metrics,entered:0,correct:0,incorrect:0,entryEvents:0,correctEntryEvents:0,incorrectEntryEvents:0,netWpm:0,grossWpm:0,accuracy:0,activeSeconds:0};
  const session:Session={...metrics,id:'empty-practice',passageId:'p1',passageTitle:'Unstarted',mode:'Practice',completedAt:'2026-06-01T10:00:00Z',duration:0,scoringProfile:{id:'no-penalty',name:'Practice: no penalties',basis:'character-errors',maximumMarks:100,characterPenalty:0,wordPenalty:0,correctedMistakePenalty:0,backspacePenalty:0,typingMistakePenalty:0,invalidKeyPenalty:0,deletedCharacterPenalty:0,omittedWordPenalty:0,extraWordPenalty:0,scoreFloor:0},entryMetricsAvailable:true};
  const rows=unifyRecords([session],[]);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({status:'empty',metrics:{entered:0},scoringProfileId:'no-penalty'});
  expect(aggregateAnalytics(rows)).toMatchObject({records:1,completed:0,empty:1,activeSeconds:0,averageSessionWpm:null,bestWpm:null,finalAccuracy:null});
 });
 it('preserves a three-session legacy history without fabricating new score or edit fields',()=>{
  const metrics=record({entryMetricsAvailable:false,score:undefined,editing:undefined}).metrics;
  const sessions:Session[]=['legacy-1','legacy-2','legacy-3'].map((id,index)=>({...metrics,id,passageId:`p-${index+1}`,passageTitle:`Saved ${index+1}`,mode:'Practice' as const,completedAt:`2026-06-0${index+1}T10:00:00Z`,duration:120,entryMetricsAvailable:false}));
  const rows=unifyRecords(sessions,[]);
  expect(rows).toHaveLength(3);
  expect(rows.map((row)=>row.metrics.netWpm)).toEqual([27,27,27]);
  expect(rows.every((row)=>row.score===undefined&&row.editing===undefined&&!row.entryMetricsAvailable)).toBe(true);
  expect(aggregateAnalytics(rows)).toMatchObject({completed:3,historicalAccuracy:null,historicalCoverage:0});
 });
 it('filters by period, type, category, difficulty, duration, and status', () => {
  const today = new Date(2026,5,12,12); const rows=[record({id:'today',finishedAt:'2026-06-12T05:00:00.000Z'}),record({id:'old',finishedAt:'2026-05-01T05:00:00.000Z'}),record({id:'interrupted',type:'exam',status:'interrupted',finishedAt:'2026-06-12T05:30:00.000Z'})];
  expect(filterAnalyticsRecords(rows,{period:'today',type:'all'},today).map((x)=>x.id)).toEqual(['today','interrupted']);
  expect(filterAnalyticsRecords(rows,{period:'all',type:'exam',status:'interrupted',minDuration:5},today).map((x)=>x.id)).toEqual(['interrupted']);
  expect(filterAnalyticsRecords(rows,{period:'custom',from:'2026-06-01',to:'2026-06-30',category:'Legal English',difficulty:'Advanced'},today).map((x)=>x.id)).toContain('today');
 });
});

describe('performance eligibility in analytics', () => {
  const score = (performanceEligible: boolean) => ({ performanceEligible, grossScore:100, characterErrorDeduction:0, wordErrorDeduction:0, typingMistakeDeduction:0, invalidKeyDeduction:0, correctionDeduction:0, backspaceDeduction:0, deletedCharacterDeduction:0, omittedWordDeduction:0, extraWordDeduction:0, totalDeductions:0, finalScore:100, maximumMarks:100, scorePercentage:100, formula:'test formula' });
  it('excludes insufficient scored attempts from averages, best speed, accuracy, and score profile evidence', () => {
    const insufficient = record({ id:'insufficient', scoringProfileId:'standard', scoringProfileName:'Standard', durationSeconds:60, metrics:{ ...record({}).metrics, grossWpm:100, netWpm:100, accuracy:100, entered:1, correct:1, incorrect:0, completion:1 }, score: score(false), editing:{ backspaceActions:1, deleteActions:0, deletedCharacters:0, selectionReplacements:0, undoActions:0, redoActions:0 } });
    const only = aggregateAnalytics([insufficient]);
    expect(only).toMatchObject({ records:1, completed:1, activeSeconds:60, averageSessionWpm:null, weightedGrossWpm:null, bestWpm:null, finalAccuracy:null });
    expect(only.weightedNetWpm).toBeNull();
    expect(only.scoreProfiles).toHaveLength(0);
    expect(only.editingSummary.backspaceActions).toBe(1);
    const eligible = record({ id:'eligible', scoringProfileId:'standard', scoringProfileName:'Standard', durationSeconds:60, metrics:{ ...record({}).metrics, grossWpm:40, netWpm:30, accuracy:95, entered:20, correct:19, incorrect:1 }, score: score(true) });
    const mixed = aggregateAnalytics([insufficient, eligible]);
    expect(mixed).toMatchObject({ completed:2, activeSeconds:120, averageSessionWpm:30, weightedGrossWpm:40, bestWpm:30, finalAccuracy:95 });
    expect(mixed.scoreProfiles).toHaveLength(1);
    expect(mixed.scoreProfiles[0]).toMatchObject({ id:'standard', sessions:1, averageScore:100 });
  });
  it('weights average net speed by active time and ignores sub-10-second speed noise', () => {
    const a = record({ id:'a', scoringProfileId:'standard', durationSeconds:60, metrics:{ ...record({}).metrics, grossWpm:60, netWpm:50 } });
    const b = record({ id:'b', scoringProfileId:'standard', durationSeconds:540, metrics:{ ...record({}).metrics, grossWpm:30, netWpm:25 } });
    const blip = record({ id:'blip', scoringProfileId:'standard', durationSeconds:2, metrics:{ ...record({}).metrics, grossWpm:500, netWpm:400 } });
    const stats = aggregateAnalytics([a,b,blip]);
    expect(stats.averageSessionWpm).toBe(37.5);
    expect(stats.weightedNetWpm).toBeCloseTo(27.5);
    expect(stats.weightedGrossWpm).toBe(33);
    expect(stats.bestWpm).toBe(50);
  });
});
