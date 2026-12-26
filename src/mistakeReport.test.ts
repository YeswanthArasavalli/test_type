import { describe, expect, it } from 'vitest';
import { describeMistake, formatMistakeValue } from './mistakeReport';

describe('mistake report explanations', () => {
  it('turns raw character and word taxonomy into plain-language labels and guidance', () => {
    expect(describeMistake('substitution', 'character')).toMatchObject({ label: 'Wrong character' });
    expect(describeMistake('substitution', 'character').explanation).toMatch(/passage character/i);
    expect(describeMistake('transposition', 'character').label).toBe('Swapped letters');
    expect(describeMistake('missing', 'character').label).toBe('Missing character');
    expect(describeMistake('extra', 'character').label).toBe('Extra character');
    expect(describeMistake('capitalization', 'character').label).toBe('Capitalization differs');
    expect(describeMistake('substitution', 'word').label).toBe('Wrong word');
    expect(describeMistake('transposition', 'word').label).toBe('Swapped words');
    expect(describeMistake('missing', 'word').label).toBe('Missing word');
    expect(describeMistake('extra', 'word').label).toBe('Extra word');
    expect(describeMistake('incomplete', 'word').label).toBe('Word unfinished');
    for (const type of ['substitution', 'transposition', 'missing', 'extra', 'capitalization', 'space', 'punctuation', 'number']) {
      const result = describeMistake(type, 'character');
      expect(result.label).not.toBe(type);
      expect(result.explanation.length).toBeGreaterThan(10);
    }
    expect(describeMistake('unknown-new-type', 'word').label).toBe('Other difference');
  });
  it('marks blank values with clear text rather than the empty-set symbol', () => {
    expect(formatMistakeValue('', 'typed', 'character')).toEqual({ text: 'Nothing typed', empty: true });
    expect(formatMistakeValue(undefined, 'expected', 'word')).toEqual({ text: 'No word expected', empty: true });
    expect(formatMistakeValue(' ', 'expected', 'character')).toEqual({ text: 'Space', empty: false });
    expect(formatMistakeValue('\n', 'expected', 'character')).toEqual({ text: 'Line break', empty: false });
    expect(formatMistakeValue('a', 'typed', 'character')).toEqual({ text: 'a', empty: false });
  });
});
