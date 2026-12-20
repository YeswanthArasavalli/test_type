import { describe, expect, it } from 'vitest';
import { inventoryPassages, nearDuplicatePairs, repeatedParagraphs, standardizedCharacters, standardizedWordCount } from './passageAudit';
import { filterExamPassages, passages, phase1Passages } from './passages';

describe('long-form passage inventory', () => {
 const added = passages.filter((p) => Number(p.id.slice(2)) >= 51);
 it('preserves the original fifty and provides all thirty new passages in the required length groups', () => {
  expect(phase1Passages).toHaveLength(50); expect(passages).toHaveLength(80); expect(added).toHaveLength(30);
  const ranges = [[51,60,300,500],[61,70,600,900],[71,76,1000,1500],[77,80,1800,2500]] as const;
  for (const [first,last,min,max] of ranges) { const group = added.filter((p) => { const n = Number(p.id.slice(2)); return n >= first && n <= last; }); expect(group).toHaveLength(last-first+1); for (const p of group) expect(standardizedWordCount(p.text)).toBeGreaterThanOrEqual(min); for (const p of group) expect(standardizedWordCount(p.text)).toBeLessThanOrEqual(max); }
 });
 it('has unique IDs and unique normalized text, with no near-duplicate new passages', () => {
  expect(new Set(passages.map((p) => p.id)).size).toBe(passages.length);
  const exact = passages.map((p) => p.text.normalize('NFC').replace(/\s+/gu,' ').trim().toLowerCase()); expect(new Set(exact).size).toBe(passages.length);
  expect(nearDuplicatePairs(added)).toEqual([]);
  expect(repeatedParagraphs(added)).toEqual([]);
 });
 it('reports standardized and actual counts separately with timing estimates', () => {
  const row = inventoryPassages([added[0]!])[0]!;
  expect(row.characterCount).toBe(standardizedCharacters(added[0]!.text)); expect(row.standardizedWordCount).toBe(row.characterCount / 5); expect(row.actualWordCount).toBeGreaterThan(200); expect(row.paragraphCount).toBeGreaterThan(2); expect(row.minutesAt45Wpm).toBeGreaterThan(row.minutesAt75Wpm);
 });
 it('filters by category, difficulty, length, target speed, and examination capacity', () => {
  const result = filterExamPassages({ category:'All', difficulty:'Expert', minStandardizedWords:1800, durationMinutes:15, targetWpm:60, suitableOnly:true });
  expect(result.map((p) => p.id)).toEqual(['p-77','p-78','p-79','p-80']);
  expect(15 * 60 * 5).toBe(4500);
  expect(filterExamPassages({ category:'Procedural Notices', suitableOnly:false }).some((p) => p.id === 'p-63')).toBe(true);
 });
});
