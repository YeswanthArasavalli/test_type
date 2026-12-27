import { describe, expect, it } from 'vitest';
import { curatedPassages } from './index';
import { filterExamPassages, filterPassages, passageTier, passages } from '../passages';

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const opening = (text: string) => text.trim().split(/\s+/).slice(0, 4).join(' ').toLowerCase();
const normalise = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase();

const expectedCuratedCategories = [
  'Legal & Court Drafting',
  'News Articles & Editorials',
  'Government Circulars & Official Notices',
  'Formal Business & Office Correspondence',
  'General Formal English',
];

describe('1,000-passage library', () => {
  it('contains exactly 1,000 passages with four populated length tiers', () => {
    expect(passages).toHaveLength(1000);
    const counts = passages.reduce<Record<string, number>>((acc, passage) => {
      const tier = passageTier(passage);
      acc[tier] = (acc[tier] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ 'Very Short': 44, Short: 600, Medium: 306, Long: 50 });
  });

  it('keeps every passage inside its tier word-count range', () => {
    const failures: string[] = [];
    for (const passage of passages) {
      const count = words(passage.text);
      const tier = passageTier(passage);
      if (tier === 'Very Short' && count > 49) failures.push(`${passage.id} Very Short ${count}`);
      if (tier === 'Short' && (count < 50 || count > 90)) failures.push(`${passage.id} Short ${count}`);
      if (tier === 'Medium' && count < 91) failures.push(`${passage.id} Medium ${count}`);
      if (tier === 'Long' && count < 450) failures.push(`${passage.id} Long ${count}`);
    }
    expect(failures).toEqual([]);
  });

  it('has zero duplicate ids, titles, and passage texts', () => {
    const duplicateIds = passages.map((p) => p.id).filter((id, index, list) => list.indexOf(id) !== index);
    const duplicateTitles = passages
      .map((p) => p.title.trim().toLowerCase())
      .filter((title, index, list) => list.indexOf(title) !== index);
    const duplicateTexts = passages
      .map((p) => normalise(p.text))
      .filter((text, index, list) => list.indexOf(text) !== index);
    expect(duplicateIds).toEqual([]);
    expect(duplicateTitles).toEqual([]);
    expect(duplicateTexts).toEqual([]);
  });

  it('balances 650 curated passages across five categories with distinct openings', () => {
    expect(curatedPassages).toHaveLength(650);
    const byCategory = curatedPassages.reduce<Record<string, number>>((acc, p) => {
      acc[p.category] = (acc[p.category] ?? 0) + 1;
      return acc;
    }, {});
    expect(Object.keys(byCategory).sort()).toEqual([...expectedCuratedCategories].sort());
    for (const category of expectedCuratedCategories) expect(byCategory[category]).toBe(130);
    expect(curatedPassages.filter((p) => p.tier === 'Short')).toHaveLength(600);
    expect(curatedPassages.filter((p) => p.tier === 'Long')).toHaveLength(50);

    const openingCounts = new Map<string, number>();
    for (const passage of curatedPassages) {
      const key = opening(passage.text);
      openingCounts.set(key, (openingCounts.get(key) ?? 0) + 1);
    }
    const repeatedOpenings = [...openingCounts.entries()].filter(([, count]) => count > 1);
    expect(repeatedOpenings).toEqual([]);
  });

  it('uses clean printable ASCII text suitable for typing tests in every curated passage', () => {
    const offenders = curatedPassages
      .filter((p) => !/^[\x20-\x7E\n]+$/.test(p.text) || /\t/.test(p.text) || / {2,}/.test(p.text))
      .map((p) => p.id);
    expect(offenders).toEqual([]);
  });

  it('filters and searches 1,000 passages quickly across tiers and sources', () => {
    const started = performance.now();
    for (const tier of ['Very Short', 'Short', 'Medium', 'Long']) {
      expect(filterPassages('All', 'All', tier, 'All', passages).length).toBeGreaterThan(0);
    }
    expect(filterPassages('All', 'All', 'Long', 'On-Screen', passages)).toHaveLength(50);
    expect(filterExamPassages({ source: 'Hard Copy', durationMinutes: 10 })).toHaveLength(0);
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(250);
  });
});
