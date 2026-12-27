import { describe, expect, it } from 'vitest';
import { aggregateAnalytics, type AnalyticsRecord } from './analytics';
import { buildDailyPlan } from './trainingPlan';
const summary = aggregateAnalytics([]);
describe('daily training recommendations', () => {
 it('uses a baseline assessment when history is insufficient and fits the time budget', () => {
  const plan=buildDailyPlan({date:'2026-12-20',availableMinutes:20,targetWpm:60,targetAccuracy:98,difficulty:'Advanced',examDuration:15,summary,recurringWeaknesses:[]});
  expect(plan.personalized).toBe(false); expect(plan.reason).toMatch(/Baseline/); expect(plan.activities.reduce((n,a)=>n+a.minutes,0)).toBe(20); expect(plan.activities.some((a)=>a.kind==='accuracy')).toBe(true);
  expect(plan.activities.find((a)=>a.kind==='passage')?.reason).toContain('an Advanced passage');
  const intermediate=buildDailyPlan({date:'2026-12-20',availableMinutes:20,targetWpm:60,targetAccuracy:98,difficulty:'Intermediate',examDuration:15,summary,recurringWeaknesses:[]});
  expect(intermediate.activities.find((a)=>a.kind==='passage')?.reason).toContain('an Intermediate passage');
 });
 it('prioritizes evidence-backed weakness and endurance work within configured time', () => {
  const rows: AnalyticsRecord[]=[]; for(let i=0;i<3;i++) rows.push({id:`short${i}`,passageId:'p',passageTitle:'short',category:'Legal',difficulty:'Advanced',type:'normal',status:'completed',startedAt:'2026-12-20T10:00:00Z',finishedAt:`2026-12-20T10:0${i}:00Z`,durationSeconds:120,entryMetricsAvailable:true,scoringProfileId:'standard',score:{performanceEligible:true,grossScore:100,characterErrorDeduction:0,wordErrorDeduction:0,typingMistakeDeduction:0,invalidKeyDeduction:0,correctionDeduction:0,backspaceDeduction:0,deletedCharacterDeduction:0,omittedWordDeduction:0,extraWordDeduction:0,totalDeductions:0,finalScore:100,maximumMarks:100,scorePercentage:100,formula:'test'},metrics:{grossWpm:90,netWpm:80,accuracy:99,entered:100,correct:99,incorrect:1,correctedMistakes:0,remainingMistakes:1,errorPercentage:1,wordsTyped:20,entryEvents:100,correctEntryEvents:99,incorrectEntryEvents:1,historicalAccuracy:99,uncorrectedMistakes:1,completion:99,activeSeconds:120}});
  rows.push({id:'long',passageId:'p',passageTitle:'long',category:'Legal',difficulty:'Advanced',type:'endurance',status:'completed',startedAt:'2026-12-20T10:00:00Z',finishedAt:'2026-12-20T10:20:00Z',durationSeconds:1200,entryMetricsAvailable:true,scoringProfileId:'standard',score:{performanceEligible:true,grossScore:100,characterErrorDeduction:0,wordErrorDeduction:0,typingMistakeDeduction:0,invalidKeyDeduction:0,correctionDeduction:0,backspaceDeduction:0,deletedCharacterDeduction:0,omittedWordDeduction:0,extraWordDeduction:0,totalDeductions:0,finalScore:100,maximumMarks:100,scorePercentage:100,formula:'test'},metrics:{...rows[0]!.metrics,grossWpm:50,netWpm:45,activeSeconds:1200}});
  const plan=buildDailyPlan({date:'2026-12-20',availableMinutes:45,targetWpm:75,targetAccuracy:98,difficulty:'Expert',examDuration:15,summary:aggregateAnalytics(rows),recurringWeaknesses:[{kind:'punctuation',label:'semicolon',rate:25,opportunities:20}]});
  expect(plan.personalized).toBe(true); expect(plan.activities.some((a)=>a.kind==='drill')).toBe(true); expect(plan.activities.some((a)=>a.kind==='timed'||a.kind==='endurance')).toBe(true); expect(plan.activities.reduce((n,a)=>n+a.minutes,0)).toBe(45);
  const expert=buildDailyPlan({date:'2026-12-20',availableMinutes:45,targetWpm:45,targetAccuracy:98,difficulty:'Expert',examDuration:15,summary:{...summary,completed:3,finalAccuracy:99,averageSessionWpm:45},recurringWeaknesses:[]});
  expect(expert.activities.find((a)=>a.kind==='passage')?.reason).toContain('an Expert passage');
 });
 it('never exceeds even a short budget when several evidence-backed recommendations compete',()=>{
  const crowded={...summary,completed:3,averageSessionWpm:35,finalAccuracy:70,profile:{...summary.profile,shortPeakSamples:2,sustainableWpm:30,recentBestWpm:65}};
  const plan=buildDailyPlan({date:'2026-12-20',availableMinutes:10,targetWpm:60,targetAccuracy:98,difficulty:'Expert',examDuration:15,summary:crowded,recurringWeaknesses:[{kind:'punctuation',label:'semicolon',rate:25,opportunities:20}]});
  expect(plan.activities.reduce((n,a)=>n+a.minutes,0)).toBe(10);expect(plan.activities.every((a)=>a.minutes>0)).toBe(true);
 });
});
