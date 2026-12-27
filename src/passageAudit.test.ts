import { describe, expect, it } from 'vitest';
import { inventoryPassages, nearDuplicatePairs, repeatedParagraphs, standardizedCharacters, standardizedWordCount } from './passageAudit';
import { buildContinuousPassage, filterExamPassages, keyboardFriendlyPracticeText, passages, phase1Passages } from './passages';

const added = passages.filter((p) => Number(p.id.slice(2)) >= 51);
const phase5 = passages.filter((p) => Number(p.id.slice(2)) >= 81);
const bins = [[81, 130, 250, 399], [131, 210, 400, 599], [211, 290, 600, 899], [291, 330, 900, 1299], [331, 350, 1300, 2000]] as const;

describe('long-form passage inventory', () => {
 it('preserves Phase 1 passages and the approved Phase 5 length distribution within the 1,000-passage library', () => {
  expect(phase1Passages).toHaveLength(50);
  expect(passages).toHaveLength(1000);
  expect(added).toHaveLength(300);
  expect(phase5).toHaveLength(270);
  const inventory = inventoryPassages(phase5);
  for (const [first, last, min, max] of bins) {
   const group = inventory.filter((p) => { const id = Number(p.id.slice(2)); return id >= first && id <= last; });
   expect(group).toHaveLength(last - first + 1);
   for (const p of group) expect(p.standardizedWordCount, `${p.id} standardized length`).toBeGreaterThanOrEqual(min);
   for (const p of group) expect(p.standardizedWordCount, `${p.id} standardized length`).toBeLessThanOrEqual(max);
  }
 });
 it('balances Phase 5 category and difficulty counts and preserves provenance', () => {
  const categoryCounts = phase5.reduce<Record<string, number>>((counts, p) => { counts[p.category] = (counts[p.category] ?? 0) + 1; return counts; }, {});
  expect(categoryCounts).toEqual({
   'General English': 27, 'Legal English': 53, 'Court Proceedings': 45, 'Judgments and Orders': 49,
   'Government Administration': 27, 'Official Correspondence': 24, 'Statutory and Constitutional': 25, 'Technical and Financial': 20,
  });
  expect(phase5.filter((p) => p.difficulty === 'Intermediate')).toHaveLength(59);
  expect(phase5.filter((p) => p.difficulty === 'Advanced')).toHaveLength(104);
  expect(phase5.filter((p) => p.difficulty === 'Expert')).toHaveLength(107);
  expect(phase5.every((p) => p.provenance === 'original synthetic practice material')).toBe(true);
  expect(phase5.every((p) => p.title.split(':')[0]!.split(' ').filter((word) => !['review', 'record'].includes(word)).every((word) => p.text.includes(word)))).toBe(true);
 });
 it('has unique IDs and text, no repeated paragraphs, and no near-duplicate new passages', () => {
  expect(new Set(passages.map((p) => p.id)).size).toBe(passages.length);
  const exact = passages.map((p) => p.text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase());
  expect(new Set(exact).size).toBe(passages.length);
  expect(nearDuplicatePairs(phase5)).toEqual([]);
  expect(repeatedParagraphs(phase5)).toEqual([]);
 }, 60_000);
 it('reports actual and standardized counts with target-speed timing estimates', () => {
  const row = inventoryPassages([phase5[0]!])[0]!;
  expect(row.characterCount).toBe(standardizedCharacters(phase5[0]!.text));
  expect(row.standardizedWordCount).toBe(row.characterCount / 5);
  expect(row.actualWordCount).toBeGreaterThan(150);
  expect(row.paragraphCount).toBeGreaterThan(0);
  expect(row.minutesAt45Wpm).toBeGreaterThan(row.minutesAt48Wpm);
  expect(row.minutesAt48Wpm).toBeGreaterThan(row.minutesAt50Wpm);
  expect(row.minutesAt50Wpm).toBeGreaterThan(row.minutesAt55Wpm);
  expect(row.minutesAt55Wpm).toBeGreaterThan(row.minutesAt60Wpm);
  expect(row.minutesAt60Wpm).toBeGreaterThan(row.minutesAt75Wpm);
 });
 it('filters by category, difficulty, length, target speed, and examination capacity', () => {
  const result = filterExamPassages({ category:'All', difficulty:'Expert', minStandardizedWords:1800, durationMinutes:15, targetWpm:60, suitableOnly:true });
  expect(result.length).toBeGreaterThan(0);
  expect(result.every((p) => p.difficulty === 'Expert' && standardizedWordCount(p.text) >= 1800)).toBe(true);
  expect(15 * 60 * 5).toBe(4500);
  expect(filterExamPassages({ category:'Court Proceedings', suitableOnly:false }).some((p) => p.id === 'p-63')).toBe(true);
 });
 it('builds a unique continuous set from the complete filtered pool, starting with the selected added passage', () => {
  const start = passages.find((p) => Number(p.id.slice(2)) >= 81 && p.difficulty === 'Expert')!;
  const filtered = passages.filter((p) => p.difficulty === 'Expert' && p.category === start.category);
  const run = buildContinuousPassage(start, [start, ...filtered.filter((p) => p.id !== start.id)]);
  expect(run.passageIds[0]).toBe(start.id);
  expect(run.passageIds).toHaveLength(filtered.length);
  expect(new Set(run.passageIds).size).toBe(filtered.length);
  expect(run.text.startsWith(start.text)).toBe(true);
  expect(run.text).toContain(filtered[1]!.text);
  expect(run.text).not.toContain(phase1Passages.find((p) => !filtered.some((x) => x.id === p.id))!.text);
 });
 it('maps curly quotes and apostrophes to standard keyboard punctuation for practice', () => {
  expect(keyboardFriendlyPracticeText('The candidate’s “record”')).toBe('The candidate\'s "record"');
 });
});
