import { describe, expect, it } from 'vitest';
import { alignLiveReference } from './alignment';

function stateMap(expected: string, typed: string) {
  const alignment = alignLiveReference(expected, typed);
  return { alignment, states: Object.fromEntries(alignment.states) };
}

describe('alignLiveReference', () => {
  it('isolates a skipped space and places the cursor after the typed prefix', () => {
    const expected = 'A clear message';
    const { alignment, states } = stateMap(expected, 'Aclear');
    expect(states).toMatchObject({ 0: 'correct', 1: 'missing', 2: 'correct', 3: 'correct', 4: 'correct', 5: 'correct', 6: 'correct' });
    expect(alignment.stateAt(7)).toBe('untyped');
    expect(alignment.cursor).toBe(7);
    expect(alignment.extras.size).toBe(0);
  });

  it('isolates an extra space without marking the following text wrong', () => {
    const { alignment, states } = stateMap('A clear message', 'A  cle');
    expect(states).toMatchObject({ 0: 'correct', 1: 'correct', 2: 'correct', 3: 'correct', 4: 'correct' });
    expect(alignment.extrasAt(2)).toEqual([' ']);
    expect(alignment.cursor).toBe(5);
  });

  it('isolates an omitted character', () => {
    const { alignment, states } = stateMap('A clear message', 'A cler');
    expect(states).toMatchObject({ 0: 'correct', 1: 'correct', 2: 'correct', 3: 'correct', 4: 'correct', 5: 'missing', 6: 'correct' });
    expect(alignment.cursor).toBe(7);
  });

  it('isolates an inserted character', () => {
    const { alignment, states } = stateMap('A clear message', 'A cllear');
    expect(states).toMatchObject({ 0: 'correct', 1: 'correct', 2: 'correct', 3: 'correct', 4: 'correct', 5: 'correct', 6: 'correct' });
    expect(alignment.extrasAt(4)).toEqual(['l']);
    expect(alignment.cursor).toBe(7);
  });

  it('isolates a skipped word and re-aligns the rest as correct', () => {
    const expected = 'A clear message respects the record.';
    const { alignment, states } = stateMap(expected, 'A message respects the record.');
    expect(states).toMatchObject({ 0: 'correct', 1: 'correct', 2: 'missing', 3: 'missing', 4: 'missing', 5: 'missing', 6: 'missing', 7: 'missing' });
    for (let index = 8; index < expected.length; index++) expect(states[index]).toBe('correct');
    expect(alignment.extras.size).toBe(0);
    expect(alignment.cursor).toBe(expected.length);
  });

  it('isolates an extra repeated word and re-aligns the following word', () => {
    const expected = 'A clear message respects the record.';
    const { alignment, states } = stateMap(expected, 'A clear clear message respects the record.');
    for (let index = 0; index < expected.length; index++) expect(states[index]).toBe('correct');
    expect(alignment.extrasAt(8)).toEqual(['c', 'l', 'e', 'a', 'r', ' ']);
    expect(alignment.cursor).toBe(expected.length);
  });

  it('isolates a substituted character without shifting neighbours', () => {
    const expected = 'A clear message';
    const { alignment, states } = stateMap(expected, 'A clxar message');
    for (let index = 0; index < expected.length; index++) expect(states[index]).toBe(index === 4 ? 'wrong' : 'correct');
    expect(alignment.cursor).toBe(expected.length);
  });

  it('isolates transposed letters without shifting later characters', () => {
    const expected = 'A clear message';
    const { alignment, states } = stateMap(expected, 'A claer message');
    for (let index = 0; index < expected.length; index++) {
      expect(states[index]).toBe(index === 4 || index === 5 ? 'wrong' : 'correct');
    }
    expect(alignment.cursor).toBe(expected.length);
  });

  it('isolates case and punctuation mistakes', () => {
    const capitalization = stateMap('A clear message', 'a clear message');
    expect(capitalization.states).toMatchObject({ 0: 'wrong', 1: 'correct' });
    for (let index = 1; index < 'A clear message'.length; index++) expect(capitalization.states[index]).toBe('correct');

    const punctuationExpected = 'A clear, message';
    const omitted = stateMap(punctuationExpected, 'A clear message');
    for (let index = 0; index < punctuationExpected.length; index++) expect(omitted.states[index]).toBe(index === 7 ? 'missing' : 'correct');

    const extra = stateMap('A clear message', 'A clear, message');
    for (let index = 0; index < 'A clear message'.length; index++) expect(extra.states[index]).toBe('correct');
    expect(extra.alignment.extrasAt(7)).toEqual([',']);

    const substituted = stateMap('A clear, message', 'A clear; message');
    for (let index = 0; index < 'A clear, message'.length; index++) expect(substituted.states[index]).toBe(index === 7 ? 'wrong' : 'correct');
  });

  it('limits highlighting to the requested view window', () => {
    const expected = 'A clear message';
    const alignment = alignLiveReference(expected, 'Aclear message', 2, 5);
    expect([...alignment.states.keys()]).toEqual([2, 3, 4, 5, 6]);
    expect(alignment.stateAt(2)).toBe('correct');
    expect(alignment.stateAt(7)).toBe('untyped');
  });

  it('remains bounded and accurate on a long endurance answer', () => {
    const expected = 'The record was checked carefully. '.repeat(30000);
    const typed = `${expected.slice(0, 60000)}`.replace('record', 'recrd');
    const started = performance.now();
    const alignment = alignLiveReference(expected, typed, 59000, 2000);
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(250);
    expect(alignment.stateAt(59000)).toBe('correct');
    expect(alignment.stateAt(59000 + 'The record'.indexOf('e'))).toMatch(/correct|missing/);
    expect(alignment.cursor).toBeGreaterThan(59500);
    expect(alignment.cursor).toBeLessThan(60500);
    expect(alignment.states.size).toBeLessThanOrEqual(2001);
  });
});
