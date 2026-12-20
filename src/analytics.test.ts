import { describe, expect, it } from 'vitest';
import { aggregateAnalytics, filterAnalyticsRecords, unifyRecords, type AnalyticsRecord } from './analytics';
import type { Session, StoredExam } from './storage';

const record = (patch: Partial<AnalyticsRecord>): AnalyticsRecord => ({ id:'s1', passageId:'p1', passageTitle:'One', category:'Legal English', difficulty:'Advanced', type:'normal', status:'completed', startedAt:'2026-06-01T10:00:00.000Z', finishedAt:'2026-06-01T10:10:00.000Z', durationSeconds:600, entryMetricsAvailable:true, metrics:{ grossWpm:30,netWpm:27,accuracy:90,entered:300,correct:270,incorrect:30,correctedMistakes:5,remainingMistakes:4,errorPercentage:10,wordsTyped:60,entryEvents:300,correctEntryEvents:270,incorrectEntryEvents:30,historicalAccuracy:90,uncorrectedMistakes:4,completion:90,activeSeconds:600 }, ...patch });
describe('analytics aggregation', () => {
 it('weights speed and accuracy by their actual denominators and excludes interrupted sessions', () => {
  const a = record({id:'a',durationSeconds:60,metrics:{...record({}).metrics,grossWpm:60,netWpm:50,entryEvents:100,correctEntryEvents:90,incorrectEntryEvents:10,entered:100,correct:90,accuracy:90}});
  const b = record({id:'b',durationSeconds:540,metrics:{...record({}).metrics,grossWpm:30,netWpm:25,entryEvents:900,correctEntryEvents:810,incorrectEntryEvents:90,entered:900,correct:810,accuracy:90}});
  const interrupted = record({id:'i',status:'interrupted',durationSeconds:600,metrics:{...record({}).metrics,entryEvents:10000,correctEntryEvents:0}});
  const stats = aggregateAnalytics([a,b,interrupted]);
  expect(stats.completed).toBe(2); expect(stats.interrupted).toBe(1); expect(stats.weightedGrossWpm).toBe(33);
  expect(stats.historicalAccuracy).toBe(90); expect(stats.finalAccuracy).toBe(90); expect(stats.entryEvents).toBe(1000);
 });
 it('marks event-based accuracy unavailable when only legacy rows lack event evidence', () => {
  const stats = aggregateAnalytics([record({entryMetricsAvailable:false})]);
  expect(stats.historicalAccuracy).toBeNull(); expect(stats.historicalCoverage).toBe(0); expect(stats.finalAccuracy).toBe(90);
 });
 it('deduplicates stable IDs across session and examination stores',()=>{
  const m=record({id:'same'}).metrics;
  const session:Session={...m,id:'same',passageId:'p1',passageTitle:'session',mode:'Practice',completedAt:'2026-06-01T10:01:00Z',duration:60};
  const exam:StoredExam={id:'same',status:'completed',startedAt:'2026-06-01T10:00:00Z',finishedAt:'2026-06-01T10:02:00Z',passageId:'p1',passageTitle:'exam',configuration:{durationMinutes:1},answer:'text',reason:'timer-expired',metrics:m,intervals:[],mode:'exam',weaknessSummary:[]};
  const rows=unifyRecords([session],[exam]);expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({type:'exam',passageTitle:'exam'});expect(aggregateAnalytics(rows).completed).toBe(1);
 });
 it('filters by period, type, category, difficulty, duration, and status', () => {
  const today = new Date(2026,5,12,12); const rows=[record({id:'today',finishedAt:'2026-06-12T05:00:00.000Z'}),record({id:'old',finishedAt:'2026-05-01T05:00:00.000Z'}),record({id:'interrupted',type:'exam',status:'interrupted',finishedAt:'2026-06-12T05:30:00.000Z'})];
  expect(filterAnalyticsRecords(rows,{period:'today',type:'all'},today).map((x)=>x.id)).toEqual(['today','interrupted']);
  expect(filterAnalyticsRecords(rows,{period:'all',type:'exam',status:'interrupted',minDuration:5},today).map((x)=>x.id)).toEqual(['interrupted']);
  expect(filterAnalyticsRecords(rows,{period:'custom',from:'2026-06-01',to:'2026-06-30',category:'Legal English',difficulty:'Advanced'},today).map((x)=>x.id)).toContain('today');
 });
});
