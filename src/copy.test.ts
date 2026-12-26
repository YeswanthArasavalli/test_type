import { describe, expect, it } from 'vitest';
import { accuracyVariationNote, completedSessionsLabel, durationLabel, eventDataNote, evidenceSessionsNote, interruptedAndEmptyNote, plural } from './copy';

describe('user-facing copy helpers', () => {
  it('pluralizes counted nouns without producing forms like "1 minutes"', () => {
    expect(plural(0, 'minute')).toBe('0 minutes');
    expect(plural(1, 'minute')).toBe('1 minute');
    expect(plural(2, 'minute')).toBe('2 minutes');
    expect(plural(1, 'completed session')).toBe('1 completed session');
    expect(plural(3, 'completed session')).toBe('3 completed sessions');
  });
  it('formats duration options and dashboard notes with correct grammar and separators', () => {
    expect(durationLabel(1)).toBe('1 minute');
    expect(durationLabel(5)).toBe('5 minutes');
    expect(completedSessionsLabel(1)).toBe('1 completed session');
    expect(interruptedAndEmptyNote(1, 1)).toBe('1 interrupted session; 1 empty attempt excluded');
    expect(interruptedAndEmptyNote(0, 2)).toBe('0 interrupted sessions; 2 empty attempts excluded');
    expect(evidenceSessionsNote(1)).toBe('1 session with entry-event evidence');
    expect(eventDataNote(2)).toBe('2 sessions with event data');
    expect(accuracyVariationNote(3.25, 1)).toBe('Standard deviation 3.3 percentage points · 1 session');
    expect(accuracyVariationNote(0, 2)).not.toContain('?');
  });
});
