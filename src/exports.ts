import type { AnalyticsRecord } from './analytics';

export function escapeCsv(value: unknown) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[\s]*[=+\-@]/u.test(text)) text = `'${text}`;
  return /[",\r\n]/u.test(text) ? `"${text.replace(/"/gu, '""')}"` : text;
}

export function historyCsv(records: AnalyticsRecord[]) {
  const headers = ['ID','Completed at','Passage','Category','Difficulty','Session type','Status','Active duration seconds','Gross WPM','Net WPM','Historical entry accuracy (%)','Final-answer accuracy (%)','Entry events','Incorrect entry events','Corrected mistakes','Remaining mistakes','Completion (%)'];
  const rows = records.map((r) => [r.id,r.finishedAt,r.passageTitle,r.category,r.difficulty,r.type,r.status,r.durationSeconds,r.metrics.grossWpm,r.metrics.netWpm,r.entryMetricsAvailable && r.metrics.entryEvents > 0 ? r.metrics.historicalAccuracy : '',r.metrics.entered > 0 ? r.metrics.accuracy : '',r.entryMetricsAvailable ? r.metrics.entryEvents : '',r.entryMetricsAvailable ? r.metrics.incorrectEntryEvents : '',r.metrics.correctedMistakes,r.metrics.uncorrectedMistakes,r.metrics.completion]);
  return [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n') + '\r\n';
}

export function summaryCsv(summary: { completed:number; interrupted:number; activeSeconds:number; averageSessionWpm:number|null; weightedGrossWpm:number|null; historicalAccuracy:number|null; finalAccuracy:number|null; historicalCoverage:number }) {
  return [
    ['Measure','Value','Definition'],
    ['Completed sessions',summary.completed,'Completed only; excludes interrupted'],
    ['Interrupted examinations',summary.interrupted,'Shown separately; not counted as completed'],
    ['Active seconds',summary.activeSeconds,'Sum of completed active durations'],
    ['Session-average net WPM',summary.averageSessionWpm ?? '','Arithmetic mean across completed sessions'],
    ['Duration-weighted gross WPM',summary.weightedGrossWpm ?? '','Sum of gross WPM times active seconds divided by total active seconds'],
    ['Historical entry accuracy (%)',summary.historicalAccuracy ?? '',`Total correct entry events divided by observed entry events; coverage ${summary.historicalCoverage}`],
    ['Final-answer accuracy (%)',summary.finalAccuracy ?? '','Total correct current characters divided by total current answer characters'],
  ].map((row) => row.map(escapeCsv).join(',')).join('\r\n') + '\r\n';
}
