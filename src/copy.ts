export function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function durationLabel(minutes: number) {
  return plural(minutes, 'minute');
}

export function completedSessionsLabel(count: number) {
  return plural(count, 'completed session');
}

export function interruptedAndEmptyNote(interrupted: number, empty: number) {
  return `${plural(interrupted, 'interrupted session')}; ${plural(empty, 'empty attempt')} excluded`;
}

export function evidenceSessionsNote(count: number) {
  return `${plural(count, 'session')} with entry-event evidence`;
}

export function eventDataNote(count: number) {
  return `${plural(count, 'session')} with event data`;
}

export function accuracyVariationNote(stdev: number, samples: number) {
  return `Standard deviation ${stdev.toFixed(1)} percentage points · ${plural(samples, 'session')}`;
}
