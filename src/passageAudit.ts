import type { Passage } from './passages.ts';

export type PassageInventoryRow = { id: string; title: string; category: string; difficulty: Passage['difficulty']; characterCount: number; actualWordCount: number; standardizedWordCount: number; paragraphCount: number; minutesAt45Wpm: number; minutesAt48Wpm: number; minutesAt50Wpm: number; minutesAt55Wpm: number; minutesAt60Wpm: number; minutesAt75Wpm: number; provenance: 'original synthetic practice material' };
const wordPattern = /[\p{L}\p{N}]+(?:[\u2019'.-][\p{L}\p{N}]+)*/gu;
export function standardizedCharacters(text: string) { return Array.from(text.normalize('NFC').replace(/\r\n?/gu, '\n')).length; }
export function standardizedWordCount(text: string) { return standardizedCharacters(text) / 5; }
export function actualWordCount(text: string) { return (text.match(wordPattern) ?? []).length; }
export function inventoryPassages(passages: Passage[]): PassageInventoryRow[] {
 return passages.map((p) => { const chars = standardizedCharacters(p.text); const words = chars / 5; return { id: p.id, title: p.title, category: p.category, difficulty: p.difficulty, characterCount: chars, actualWordCount: actualWordCount(p.text), standardizedWordCount: words, paragraphCount: p.text.trim().split(/\n\s*\n/gu).length, minutesAt45Wpm: Math.round(words / 45 * 10) / 10, minutesAt48Wpm: Math.round(words / 48 * 10) / 10, minutesAt50Wpm: Math.round(words / 50 * 10) / 10, minutesAt55Wpm: Math.round(words / 55 * 10) / 10, minutesAt60Wpm: Math.round(words / 60 * 10) / 10, minutesAt75Wpm: Math.round(words / 75 * 10) / 10, provenance: 'original synthetic practice material' }; });
}
export function nearDuplicatePairs(passages: Passage[], threshold = 0.82) {
 const grams = (text: string) => { const tokens = text.toLowerCase().match(wordPattern) ?? []; return new Set(tokens.slice(0, -2).map((_, i) => tokens.slice(i, i + 3).join(' '))); };
 const sets = passages.map((p) => grams(p.text)); const pairs: Array<{ first: string; second: string; similarity: number }> = [];
 for (let i = 0; i < passages.length; i++) for (let j = i + 1; j < passages.length; j++) { const a = sets[i]!, b = sets[j]!; const intersection = [...a].filter((x) => b.has(x)).length; const union = new Set([...a, ...b]).size; const score = union ? intersection / union : 1; if (score >= threshold) pairs.push({ first: passages[i]!.id, second: passages[j]!.id, similarity: Math.round(score * 1000) / 1000 }); }
 return pairs;
}

export function repeatedParagraphs(passages: Passage[]) {
 const repeated: Array<{ passageId: string; paragraph: string }> = [];
 for (const passage of passages) {
  const seen = new Set<string>();
  for (const paragraph of passage.text.split(/\n\s*\n/gu).map((part) => part.replace(/\s+/gu, ' ').trim().toLowerCase()).filter(Boolean)) {
   if (seen.has(paragraph)) repeated.push({ passageId: passage.id, paragraph });
   seen.add(paragraph);
  }
 }
 return repeated;
}
