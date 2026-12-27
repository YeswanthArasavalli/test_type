import { describe, expect, it } from 'vitest';
import { buildContinuousPassage, passages } from './passages';
import { alignedReferenceCursor } from './alignment';

describe('timed continuation library coverage', () => {
  it('uses aligned reference progress across a substitution, omission, or inserted character', () => {
    expect(alignedReferenceCursor('first\n\nsecond', 'first\n\nsecond'.slice(0, 9))).toBe(9);
    expect(alignedReferenceCursor('first\n\nsecond', 'first\n\nseond')).toBe('first\n\nsecond'.length);
    expect(alignedReferenceCursor('first\n\nsecond', 'first\n\nseXond')).toBe('first\n\nsecond'.length);
  });

  it('starts with every built-in passage and supplies unique preferred then fallback material for every duration', () => {
    expect(passages).toHaveLength(1000);
    expect(new Set(passages.map((passage) => passage.category)).size).toBe(13);
    expect(new Set(passages.map((passage) => passage.difficulty))).toEqual(new Set(['Intermediate', 'Advanced', 'Expert']));
    for (const start of passages) {
      const run = buildContinuousPassage(start, passages);
      expect(run.passageIds[0]).toBe(start.id);
      expect(run.passageIds).toHaveLength(1000);
      expect(new Set(run.passageIds).size).toBe(1000);
      expect(run.passageIds[1]).not.toBe(start.id);
      const preferredCount = passages.filter((passage) => passage.id !== start.id && passage.category === start.category && passage.difficulty === start.difficulty).length;
      expect(run.passageIds.slice(1, preferredCount + 1).every((id) => {
        const passage = passages.find((item) => item.id === id)!;
        return passage.category === start.category && passage.difficulty === start.difficulty;
      })).toBe(true);
      expect(run.text.length).toBeGreaterThan(start.text.length);
    }
  }, 120_000);
});
