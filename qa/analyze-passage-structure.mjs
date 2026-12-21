import { writeFileSync } from 'node:fs';
import { passages } from '../src/passages.ts';

const rows = passages.filter((p) => Number(p.id.slice(2)) >= 81);
const tokenPattern = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
const tokenize = (text) => (text.toLocaleLowerCase().match(tokenPattern) ?? []);
const countRows = (map, value, id) => {
  const row = map.get(value) ?? { passages: new Set(), count: 0 };
  row.passages.add(id); row.count++; map.set(value, row);
};
const openings = new Map(), endings = new Map(), skeletons = new Map(), phrases = new Map(), paragraphShapes = new Map();
const functionWords = new Set('a an and are as at be been being but by can could did do does for from had has have if in into is it its may might must of on or our shall should that the their them then there these they this those to was were when where which while who will with within without would'.split(' '));
const featureRows = [];
for (const passage of rows) {
  const tokens = tokenize(passage.text);
  countRows(openings, tokens.slice(0, 5).join(' '), passage.id);
  countRows(endings, tokens.slice(-5).join(' '), passage.id);
  for (let n = 0; n + 3 < tokens.length; n++) countRows(phrases, tokens.slice(n, n + 4).join(' '), passage.id);
  const paragraphs = passage.text.split(/\n\s*\n/u);
  const paragraphSentences = paragraphs.map((text) => (text.match(/[.!?](?=\s|$)/gu) ?? []).length || 1);
  const paragraphShape = `${paragraphs.length}p:${paragraphSentences.join(',')}`;
  countRows(paragraphShapes, paragraphShape, passage.id);
  const sentences = passage.text.split(/(?<=[.!?])\s+(?=[A-Z0-9])/u).filter(Boolean);
  for (const sentence of sentences) {
    const st = tokenize(sentence);
    const skeleton = st.slice(0, 20).map((word) => functionWords.has(word) ? word : 'W').join(' ');
    countRows(skeletons, skeleton, passage.id);
  }
  const vocabulary = new Set(tokens);
  const punctuation = [...passage.text].filter((x) => /[.,;:!?()\[\]{}'"-]/u.test(x));
  featureRows.push({
    id: passage.id, category: passage.category, difficulty: passage.difficulty, title: passage.title,
    words: tokens.length, vocabulary: vocabulary.size, lexicalDiversity: vocabulary.size / tokens.length,
    longWordRate: tokens.filter((x) => x.length >= 10).length / Math.max(1, tokens.length),
    sentenceCount: sentences.length, meanSentenceWords: tokens.length / Math.max(1, sentences.length),
    punctuationPer100Words: punctuation.length / Math.max(1, tokens.length) * 100,
    semicolonCount: (passage.text.match(/;/gu) ?? []).length,
    digitCount: (passage.text.match(/\d/gu) ?? []).length,
    paragraphCount: paragraphs.length, paragraphShape,
  });
}
const topRepeated = (map, minimumPassages = 10) => [...map.entries()].map(([phrase, row]) => ({ phrase, passages: row.passages.size, occurrences: row.count })).filter((x) => x.passages >= minimumPassages).sort((a, b) => b.passages - a.passages || b.occurrences - a.occurrences).slice(0, 30);
function hash(text, seed) {
  let value = (2166136261 ^ seed) >>> 0;
  for (const char of text) { value ^= char.codePointAt(0); value = Math.imul(value, 16777619) >>> 0; }
  return value;
}
const signatures = rows.map((passage) => {
  const tokens = tokenize(passage.text); const shingles = new Set();
  for (let i = 0; i + 4 < tokens.length; i++) shingles.add(tokens.slice(i, i + 5).join(' '));
  return Array.from({ length: 64 }, (_, seed) => Math.min(...[...shingles].map((x) => hash(x, seed + 1))));
});
const pairs = [];
for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
  let matches = 0; for (let k = 0; k < 64; k++) if (signatures[i][k] === signatures[j][k]) matches++;
  const similarity = matches / 64;
  if (similarity >= 0.25) pairs.push({ a: rows[i].id, b: rows[j].id, categoryA: rows[i].category, difficultyA: rows[i].difficulty, categoryB: rows[j].category, difficultyB: rows[j].difficulty, minHash5gramSimilarity: similarity });
}
pairs.sort((a, b) => b.minHash5gramSimilarity - a.minHash5gramSimilarity);
const summary = {
  passageCount: rows.length,
  sentenceOpenings: topRepeated(openings, 5), sentenceEndings: topRepeated(endings, 5),
  repeatedSentenceSkeletons: topRepeated(skeletons, 10), repeatedFourWordPhrases: topRepeated(phrases, 20),
  paragraphShapes: topRepeated(paragraphShapes, 5),
  minHashFiveWordShinglePairs: pairs.slice(0, 100),
  pairThresholdCounts: { gte25: pairs.length, gte50: pairs.filter((x) => x.minHash5gramSimilarity >= 0.5).length, gte70: pairs.filter((x) => x.minHash5gramSimilarity >= 0.7).length },
  metricSummary: Object.fromEntries(['lexicalDiversity', 'longWordRate', 'meanSentenceWords', 'punctuationPer100Words', 'semicolonCount', 'digitCount', 'paragraphCount'].map((key) => {
    const values = featureRows.map((x) => x[key]).sort((a, b) => a - b);
    return [key, { min: values[0], median: values[Math.floor(values.length / 2)], max: values.at(-1) }];
  })),
  byDifficulty: Object.fromEntries(['Intermediate', 'Advanced', 'Expert'].map((difficulty) => [difficulty, featureRows.filter((x) => x.difficulty === difficulty)])),
  byPassage: featureRows,
};
writeFileSync(new URL('./phase5-structural-analysis.json', import.meta.url), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify({ passageCount: summary.passageCount, pairThresholdCounts: summary.pairThresholdCounts, metrics: summary.metricSummary, openings: summary.sentenceOpenings.slice(0, 5), endings: summary.sentenceEndings.slice(0, 5), skeletons: summary.repeatedSentenceSkeletons.slice(0, 5), phrases: summary.repeatedFourWordPhrases.slice(0, 10), shapes: summary.paragraphShapes.slice(0, 10) }, null, 2));
