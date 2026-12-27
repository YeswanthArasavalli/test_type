import type { Metrics } from './engine';
import type { Session, StoredExam } from './storage';
import type { ScoreResult } from './scoring';
import type { EditingStatistics } from './storage';

export type ActivityType = 'normal' | 'timed' | 'accuracy' | 'drill' | 'endurance' | 'exam';
export type AnalyticsRecord = {
 id: string; passageId: string; passageTitle: string; category: string; difficulty: string;
 type: ActivityType; status: string; startedAt: string; finishedAt: string;
 durationSeconds: number; metrics: Metrics; entryMetricsAvailable: boolean;
 score?: ScoreResult; scoringProfileId?: string; scoringProfileName?: string; editing?: EditingStatistics; interruptionSeconds?: number; feedbackMode?: string; targetWpm?: number; hardCopy?: boolean; legacyRecord?: boolean; legacyReason?: string;
};
export type AnalyticsFilters = { period: 'today' | '7d' | '30d' | 'all' | 'custom'; from?: string; to?: string; type?: 'all' | ActivityType; category?: string; difficulty?: string; minDuration?: number; maxDuration?: number; status?: 'all' | 'completed' | 'interrupted' | 'empty' | 'unsupported'; source?: 'all' | 'hard-copy' | 'on-screen' };

export function unifyRecords(sessions: Session[], exams: StoredExam[], passageMeta: Map<string, { category: string; difficulty: string }> = new Map()): AnalyticsRecord[] {
 const normal = sessions.map((s): AnalyticsRecord => ({ id:s.id, passageId:s.passageId, passageTitle:s.passageTitle, category:passageMeta.get(s.passageId)?.category ?? 'Unknown', difficulty:passageMeta.get(s.passageId)?.difficulty ?? 'Unknown', type:s.mode === 'Practice' ? 'normal' : 'timed', status:s.entered > 0 ? 'completed' : 'empty', startedAt:new Date(Date.parse(s.completedAt) - s.duration * 1000).toISOString(), finishedAt:s.completedAt, durationSeconds:s.duration, metrics:s, entryMetricsAvailable:s.entryMetricsAvailable ?? (Number.isFinite(s.entryEvents) && Number.isFinite(s.correctEntryEvents) && Number.isFinite(s.incorrectEntryEvents) && Number.isFinite(s.historicalAccuracy)), score:s.score, scoringProfileId:s.scoringProfile?.id, scoringProfileName:s.scoringProfile?.name, editing:s.editing, targetWpm:s.trainingSnapshot?.targetWpm, feedbackMode:s.trainingSnapshot ? Object.values(s.trainingSnapshot.feedback).every((v)=>!v) ? 'blind' : 'guided' : undefined, hardCopy:s.hardCopy === true, legacyRecord:s.legacyRecord, legacyReason:s.legacyReason }));
 const phase2 = exams.map((r): AnalyticsRecord => { const type: ActivityType = r.mode === 'exam' ? 'exam' : r.mode; const duration = Math.max(0, r.metrics.activeSeconds ?? 0); const cfg = r.configuration as { preset?: string; interruptionSeconds?: number; feedback?: Record<string,boolean> } | null; return { id:r.id, passageId:r.passageId, passageTitle:r.passageTitle, category:passageMeta.get(r.passageId)?.category ?? 'Unknown', difficulty:passageMeta.get(r.passageId)?.difficulty ?? 'Unknown', type, status:r.status, startedAt:r.startedAt, finishedAt:r.finishedAt, durationSeconds:duration, metrics:r.metrics, entryMetricsAvailable:Number.isFinite(r.metrics.entryEvents) && Number.isFinite(r.metrics.correctEntryEvents) && Number.isFinite(r.metrics.incorrectEntryEvents) && Number.isFinite(r.metrics.historicalAccuracy), score:r.score, scoringProfileId:r.scoringProfile?.id, scoringProfileName:r.scoringProfile?.name, editing:r.editing, interruptionSeconds:r.interruptionSeconds, feedbackMode:cfg?.preset, hardCopy:r.hardCopy === true, legacyRecord:r.legacyRecord, legacyReason:r.legacyReason }; });
 const byId=new Map<string,AnalyticsRecord>();
 for(const row of [...normal,...phase2]){const prior=byId.get(row.id);if(!prior||Date.parse(row.finishedAt)>Date.parse(prior.finishedAt))byId.set(row.id,row);}
 return [...byId.values()].sort((a,b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt));
}

function inLocalDay(value: string, date: Date) { const x = new Date(value); return x.getFullYear() === date.getFullYear() && x.getMonth() === date.getMonth() && x.getDate() === date.getDate(); }
export function filterAnalyticsRecords(records: AnalyticsRecord[], filters: AnalyticsFilters, now = new Date()) {
 const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
 const from = filters.period === 'today' ? todayStart : filters.period === '7d' ? new Date(todayStart.getTime() - 6 * 86_400_000) : filters.period === '30d' ? new Date(todayStart.getTime() - 29 * 86_400_000) : filters.period === 'custom' && filters.from ? new Date(`${filters.from}T00:00:00`) : null;
 const to = filters.period === 'custom' && filters.to ? new Date(`${filters.to}T23:59:59.999`) : now;
 return records.filter((r) => {
  const at = new Date(r.finishedAt);
  if (filters.period === 'today' && !inLocalDay(r.finishedAt, now)) return false;
  if (from && at < from) return false;
  if (filters.period !== 'all' && to && at > to) return false;
  if (filters.type && filters.type !== 'all' && r.type !== filters.type) return false;
  if (filters.category && filters.category !== 'All' && r.category !== filters.category) return false;
  if (filters.difficulty && filters.difficulty !== 'All' && r.difficulty !== filters.difficulty) return false;
  if (filters.status === 'unsupported' && ['completed','interrupted','empty'].includes(r.status)) return false;
  if (filters.status && filters.status !== 'all' && filters.status !== 'unsupported' && r.status !== filters.status) return false;
  if (filters.minDuration !== undefined && r.durationSeconds < filters.minDuration * 60) return false;
  if (filters.maxDuration !== undefined && r.durationSeconds > filters.maxDuration * 60) return false;
  if (filters.source === 'hard-copy' && r.hardCopy !== true) return false;
  if (filters.source === 'on-screen' && r.hardCopy === true) return false;
  return true;
 });
}

export function isPerformanceEligible(record: AnalyticsRecord): boolean {
 if (record.legacyRecord) return false;
 if (record.status !== 'completed') return false;
 if (record.scoringProfileId === 'no-penalty') return false;
 if (!record.score) return false;
 if (record.score.scoreAvailable === false) return false;
 if (record.score.performanceEligible !== true) return false;
 if (record.durationSeconds < 10) return false;
 if (record.metrics.entered <= 0) return false;
 return true;
}

export function aggregateAnalytics(records: AnalyticsRecord[]) {
 const completed = records.filter((r) => r.status === 'completed');
 const scored = completed.filter(isPerformanceEligible);
 const speedRows = scored.filter((r) => r.durationSeconds >= 10);
 const duration = completed.reduce((n,r) => n + r.durationSeconds, 0);
 const scoredDuration = speedRows.reduce((n,r) => n + r.durationSeconds, 0);
 const weightedSpeed = scoredDuration ? speedRows.reduce((n,r) => n + r.metrics.grossWpm * r.durationSeconds, 0) / scoredDuration : null;
 const weightedNetSpeed = scoredDuration ? speedRows.reduce((n,r) => n + r.metrics.netWpm * r.durationSeconds, 0) / scoredDuration : null;
 const applicable = completed.filter((r) => r.entryMetricsAvailable && r.metrics.entryEvents > 0);
 const eventDenominator = applicable.reduce((n,r) => n + r.metrics.entryEvents, 0);
 const correctEvents = applicable.reduce((n,r) => n + r.metrics.correctEntryEvents, 0);
 const finalAnswerRecords = scored.filter((r) => Number.isFinite(r.metrics.correct) && Number.isFinite(r.metrics.incorrect) && r.metrics.correct >= 0 && r.metrics.incorrect >= 0 && r.metrics.correct + r.metrics.incorrect > 0);
 const typedChars = finalAnswerRecords.reduce((n,r) => n + r.metrics.entered, 0);
 const correctChars = finalAnswerRecords.reduce((n,r) => n + r.metrics.correct, 0);
 const finalAnswerCharacters = finalAnswerRecords.reduce((n,r) => n + r.metrics.correct + r.metrics.incorrect, 0);
 const incorrectEvents = applicable.reduce((n,r) => n + r.metrics.incorrectEntryEvents, 0);
 const corrected = completed.reduce((n,r) => n + r.metrics.correctedMistakes, 0);
 const remaining = completed.reduce((n,r) => n + r.metrics.uncorrectedMistakes, 0);
 const byDay = new Map<string, AnalyticsRecord[]>();
 for (const r of completed) { const d = new Date(r.finishedAt); const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; byDay.set(key,[...(byDay.get(key) ?? []),r]); }
 const trend = [...byDay.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([date, items]) => {
  const scoredItems = items.filter(isPerformanceEligible);
  const minutes = scoredItems.reduce((n,r) => n + r.durationSeconds, 0) / 60;
  const weighted = scoredItems.reduce((n,r) => n + r.metrics.grossWpm * r.durationSeconds, 0);
  const rows = items.filter((r) => r.entryMetricsAvailable);
  const events = rows.reduce((n,r) => n + r.metrics.entryEvents, 0);
  const wrong = rows.reduce((n,r) => n + r.metrics.incorrectEntryEvents, 0);
  const correct = rows.reduce((n,r) => n + r.metrics.correctEntryEvents, 0);
  const finalRows = scoredItems.filter((r) => Number.isFinite(r.metrics.correct) && Number.isFinite(r.metrics.incorrect) && r.metrics.correct >= 0 && r.metrics.incorrect >= 0 && r.metrics.correct + r.metrics.incorrect > 0);
  const allEntered = finalRows.reduce((n,r) => n + r.metrics.correct + r.metrics.incorrect, 0);
  const allCorrect = finalRows.reduce((n,r) => n + r.metrics.correct, 0);
  return { date, sessions:items.length, minutes, averageSessionWpm:scoredItems.length ? scoredItems.reduce((n,r) => n + r.metrics.netWpm,0)/scoredItems.length : null, weightedGrossWpm:minutes ? weighted / (minutes*60) : null, historicalAccuracy:events ? correct/events*100 : null, historicalCoverage:rows.length, finalAccuracy:allEntered ? allCorrect/allEntered*100 : null, errorRate:events ? wrong/events*100 : null, correctionsPerMinute:minutes ? scoredItems.reduce((n,r) => n + r.metrics.correctedMistakes,0)/minutes : 0 };
 });
 const wpm = speedRows.map((r) => r.metrics.netWpm);const acc=speedRows.filter((r)=>r.metrics.entered>0).map((r)=>r.metrics.accuracy);
 const long = speedRows.filter((r) => r.durationSeconds >= 600 && ['timed','endurance','exam'].includes(r.type));
 const short = speedRows.filter((r) => r.durationSeconds > 0 && r.durationSeconds <= 300);
 const exams = speedRows.filter((r) => r.type === 'exam');
 const endurance = speedRows.filter((r) => r.type === 'endurance');
 const meanLong = long.length ? long.reduce((n,r) => n+r.metrics.netWpm,0)/long.length : null;
 const variance = long.length > 1 ? long.reduce((n,r) => n + (r.metrics.netWpm - meanLong!)**2,0)/long.length : null;
 const standardDeviation=(values:number[])=>values.length>1?Math.sqrt(values.reduce((n,x)=>n+(x-values.reduce((a,b)=>a+b,0)/values.length)**2,0)/values.length):null;
 const examTrend=[...exams].sort((a,b)=>Date.parse(a.finishedAt)-Date.parse(b.finishedAt)).map((r)=>({date:r.finishedAt,id:r.id,title:r.passageTitle,netWpm:r.metrics.netWpm,accuracy:r.metrics.accuracy,completion:r.metrics.completion,durationSeconds:r.durationSeconds}));
 const enduranceSorted=[...endurance].sort((a,b)=>Date.parse(a.finishedAt)-Date.parse(b.finishedAt));const enduranceTrend=enduranceSorted.map((r,index)=>{const previous=enduranceSorted.slice(Math.max(0,index-2),index+1).map((x)=>x.metrics.netWpm);return{date:r.finishedAt,id:r.id,title:r.passageTitle,netWpm:r.metrics.netWpm,accuracy:r.metrics.accuracy,durationSeconds:r.durationSeconds,rollingThreeSessionStdev:standardDeviation(previous),sampleCount:previous.length};});
 return {
  records:records.length, completed:completed.length, interrupted:records.filter((r) => r.status === 'interrupted').length, empty:records.filter((r) => r.status === 'empty').length, unsupported:records.filter((r) => !['completed','interrupted','empty'].includes(r.status)).length,
  activeSeconds:duration, averageSessionWpm:wpm.length ? wpm.reduce((a,b) => a+b,0)/wpm.length : null,
  weightedGrossWpm:weightedSpeed, weightedNetWpm:weightedNetSpeed, bestWpm:wpm.length ? Math.max(...wpm) : null,
  historicalAccuracy:eventDenominator ? correctEvents/eventDenominator*100 : null, historicalCoverage:applicable.length,
  historicalSessions:completed.filter((r) => r.entryMetricsAvailable).length,
  finalAccuracy:finalAnswerCharacters ? correctChars/finalAnswerCharacters*100 : null, entered:typedChars, entryEvents:applicable.reduce((n,r) => n+r.metrics.entryEvents,0), incorrectEvents,
  correctedMistakes:corrected, remainingMistakes:remaining, errorRate:eventDenominator ? incorrectEvents/eventDenominator*100 : null,
  correctionsPerMinute:duration ? corrected/(duration/60) : null, trend,
  examTrend,enduranceTrend,
  profile:{ sustainableWpm:meanLong, sustainableSamples:long.length, recentBestWpm:short.length ? Math.max(...short.map((r) => r.metrics.netWpm)) : null, shortPeakSamples:short.length, longSessionStdev:variance === null ? null : Math.sqrt(variance), accuracyStdev:standardDeviation(acc),accuracySamples:acc.length,examinationAverageWpm:exams.length ? exams.reduce((n,r) => n+r.metrics.netWpm,0)/exams.length : null, examinationSamples:exams.length, enduranceAverageWpm:endurance.length ? endurance.reduce((n,r) => n+r.metrics.netWpm,0)/endurance.length : null, enduranceSamples:endurance.length },
  scoreProfiles: [...scored.filter((r)=>r.score && r.score.scoreAvailable !== false).reduce((map,r)=>{const key=r.scoringProfileId ?? 'unknown';const group=map.get(key) ?? {id:key,name:r.scoringProfileName ?? 'Saved practice profile',scores:[] as ScoreResult[]};group.scores.push(r.score!);map.set(key,group);return map;},new Map<string,{id:string;name:string;scores:ScoreResult[]}>()).values()].map((group)=>({id:group.id,name:group.name,sessions:group.scores.length,averageScore:group.scores.reduce((n,x)=>n+x.finalScore,0)/group.scores.length,averagePercentage:group.scores.reduce((n,x)=>n+x.scorePercentage,0)/group.scores.length,totalDeductions:group.scores.reduce((n,x)=>n+x.totalDeductions,0)})),
  editingSummary:{availableSessions:completed.filter((r)=>r.editing).length,backspaceActions:completed.reduce((n,r)=>n+(r.editing?.backspaceActions ?? 0),0),deleteActions:completed.reduce((n,r)=>n+(r.editing?.deleteActions ?? 0),0),deletedCharacters:completed.reduce((n,r)=>n+(r.editing?.deletedCharacters ?? 0),0),selectionReplacements:completed.reduce((n,r)=>n+(r.editing?.selectionReplacements ?? 0),0),undoActions:completed.reduce((n,r)=>n+(r.editing?.undoActions ?? 0),0),redoActions:completed.reduce((n,r)=>n+(r.editing?.redoActions ?? 0),0)}, simulatedInterruptionSeconds:completed.reduce((n,r)=>n+(r.interruptionSeconds ?? 0),0)
 };
}
