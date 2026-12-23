import type { aggregateAnalytics } from './analytics';
export type PlanActivity = { id: string; title: string; kind: 'warm-up' | 'accuracy' | 'drill' | 'passage' | 'timed' | 'endurance' | 'exam' | 'review'; minutes: number; reason: string; target?: string };
type Summary = ReturnType<typeof aggregateAnalytics>;
export function buildDailyPlan(input: { date: string; availableMinutes: number; targetWpm: number; targetAccuracy: number; difficulty: string; examDate?: string; examDuration: number; summary: Summary; recurringWeaknesses: Array<{ kind: string; label: string; rate: number; opportunities: number }> }) {
 const budget = Math.max(10, Math.min(240, Math.round(input.availableMinutes)));
 const enough = input.summary.completed >= 3;
 const items: Array<Omit<PlanActivity,'id'>> = [];
 const article = /^[aeiou]/i.test(input.difficulty.trim()) ? 'an' : 'a';
 const add = (title: string, kind: PlanActivity['kind'], minutes: number, reason: string, target?: string) => { if (minutes > 0) items.push({title,kind,minutes,reason,...(target ? {target} : {})}); };
 const warm = Math.max(3, Math.round(budget * .12));
 add('Controlled warm-up', 'warm-up', warm, 'Build a steady rhythm before timed work.');
 if (!enough) {
  add('Baseline accuracy assessment', 'accuracy', Math.max(4,Math.round(budget*.36)), 'History is limited; record a clean baseline before increasing speed.');
  add('Advanced passage assessment', 'passage', Math.max(3,Math.round(budget*.34)), `Use ${article} ${input.difficulty} passage to establish sustained accuracy and speed.`);
  add('Review entry and final-answer errors', 'review', Math.max(2,budget-warm-items.reduce((n,x)=>n+x.minutes,0)), 'A short review identifies where the next plan should focus.');
 } else {
  const lowAccuracy = input.summary.finalAccuracy !== null && input.summary.finalAccuracy < input.targetAccuracy;
  const hasRecurring = input.recurringWeaknesses.length > 0;
  const poorEndurance = input.summary.profile.shortPeakSamples >= 2 && input.summary.profile.sustainableWpm !== null && input.summary.profile.recentBestWpm !== null && input.summary.profile.sustainableWpm < input.summary.profile.recentBestWpm * .85;
  const gapSpeed = input.summary.averageSessionWpm !== null && input.summary.averageSessionWpm < input.targetWpm;
  if (lowAccuracy) add('Accuracy practice', 'accuracy', Math.max(5,Math.round(budget*.28)), `Recent final-answer accuracy (${input.summary.finalAccuracy!.toFixed(1)}%) is below your ${input.targetAccuracy}% target.`, 'accuracy');
  if (hasRecurring) add(`Targeted ${input.recurringWeaknesses[0]!.kind} drill`, 'drill', Math.max(3,Math.round(budget*.18)), `Recurring ${input.recurringWeaknesses[0]!.label} errors appear in ${input.recurringWeaknesses[0]!.opportunities} opportunities at ${input.recurringWeaknesses[0]!.rate.toFixed(1)}%.`, input.recurringWeaknesses[0]!.label);
  if (poorEndurance) add('Sustained endurance block', 'endurance', Math.max(5,Math.round(budget*.28)), 'Recent short-session speed is higher than your measured long-session speed; practise steady pacing.');
  else if (gapSpeed && !lowAccuracy) add('Timed speed practice', 'timed', Math.max(5,Math.round(budget*.28)), `Average recent speed is below your ${input.targetWpm} WPM target while accuracy is at target.`);
  else if (!lowAccuracy && !hasRecurring) add('Advanced passage practice', 'passage', Math.max(5,Math.round(budget*.28)), `Maintain precision with ${article} ${input.difficulty} passage and varied formal text.`);
  if (input.examDate) {
   const days = Math.ceil((Date.parse(`${input.examDate}T23:59:59`) - Date.now()) / 86_400_000);
   if (days >= 0 && days <= 30 && budget >= 30) add(`${input.examDuration}-minute examination simulation`, 'exam', Math.min(input.examDuration,Math.max(5,Math.floor(budget*.25))), 'Your configured examination date is within 30 days; rehearse the selected duration under restricted conditions.');
  }
  const used = items.reduce((n,x) => n+x.minutes,0);
  if (used < budget) add('Review mistakes and corrections', 'review', budget-used, 'Use the remaining practice time to review corrected and remaining mistakes.');
 }
 let remaining = budget;
 const adjusted: typeof items = [];
 for (const item of items) { if (remaining <= 0) break; const minutes = Math.min(item.minutes,remaining); adjusted.push({...item,minutes}); remaining -= minutes; }
 if (remaining && adjusted.length) adjusted[adjusted.length-1]!.minutes += remaining;
 return { date:input.date, personalized:enough, budgetMinutes:budget, reason:enough ? 'Based on your saved practice evidence and current targets.' : 'Baseline plan: at least three completed sessions are needed before recommendations use performance history.', activities:adjusted.map((x,i) => ({...x,id:`${input.date}-${x.kind}-${i+1}`})) };
}
