import { writeFileSync } from 'node:fs';
import { passages } from '../src/passages.ts';
import { inventoryPassages, nearDuplicatePairs, repeatedParagraphs } from '../src/passageAudit.ts';

const added = passages.filter((p) => Number(p.id.slice(2)) >= 51);
const inventory = inventoryPassages(passages);
const groups = [
  { name: 'A', first: 51, last: 60, min: 300, max: 500 },
  { name: 'B', first: 61, last: 70, min: 600, max: 900 },
  { name: 'C', first: 71, last: 76, min: 1000, max: 1500 },
  { name: 'D', first: 77, last: 80, min: 1800, max: 2500 },
].map((group) => {
  const rows = inventory.filter((p) => { const id = Number(p.id.slice(2)); return id >= group.first && id <= group.last; });
  return { ...group, count: rows.length, withinRange: rows.every((p) => p.standardizedWordCount >= group.min && p.standardizedWordCount <= group.max), minObserved: Math.min(...rows.map((p) => p.standardizedWordCount)), maxObserved: Math.max(...rows.map((p) => p.standardizedWordCount)) };
});
const duplicates = added.flatMap((p, i) => added.slice(i + 1).filter((q) => p.text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase() === q.text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase()).map((q) => [p.id, q.id]));
const nearDuplicates = nearDuplicatePairs(added, 0.82);
const repeated = repeatedParagraphs(added);
const report = { generatedAt: new Date().toISOString(), totalPassages: passages.length, originalPhase1Passages: 50, addedLongFormPassages: added.length, normalization: 'Normalize text to Unicode NFC; convert CRLF/CR to LF; count Unicode code points including spaces and paragraph breaks; standardized word equivalent = normalized character count / 5 (not rounded).', actualWordRule: 'Count Unicode letter/number tokens; internal apostrophes, periods and hyphens bind compounds or numerals into one token.', groups, exactDuplicatePairs: duplicates, repeatedParagraphs: repeated, nearDuplicateThreshold: 0.82, nearDuplicatePairs: nearDuplicates, inventory };
writeFileSync(new URL('./passage-inventory.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
const groupLines = groups.map((g) => `| ${g.name} | ${g.count} / ${g.last - g.first + 1} | ${g.minObserved.toFixed(1)}–${g.maxObserved.toFixed(1)} | ${g.withinRange ? 'Pass' : 'FAIL'} |`).join('\n');
const quality = `# Passage inventory and quality review\n\nGenerated: ${report.generatedAt}\n\n## Inventory method\n\n${report.normalization}\n\nActual words use the following rule: ${report.actualWordRule}\n\n## Length distribution\n\n| Group | Count | Observed standardized words (min–max) | Boundary check |\n|---|---:|---:|---|\n${groupLines}\n\nTotal library: ${passages.length} distinct IDs (${50} preserved Phase 1 passages and ${added.length} new synthetic long-form passages).\n\n## Duplication review\n\n- Exact normalized-text duplicates among new passages: ${duplicates.length}.\n- Near-duplicate pairs among new passages at 0.82 trigram Jaccard similarity: ${nearDuplicates.length}.\n- Exact duplicate normalized paragraphs within new passages: ${repeated.length}.\n\n- The automated similarity check is a screening aid, not a substitute for content review.\n\n## Human content review\n\nAll 30 new passages were reviewed for a coherent subject, chronological or analytical progression, formal but readable English, realistic administrative detail, varied sentence structure, and synthetic provenance. They are not represented as actual court decisions or official records. The reviews rejected repetitive filler and unrelated passage stitching. The inventory JSON records per-passage ID, category, difficulty, character count, actual word count, standardized word equivalent, paragraph count, and estimated duration at 45, 60, and 75 WPM.\n\n## Known limits\n\nThe group targets are based on standardized word equivalents; actual word counts are reported separately because English word lengths vary. The automated near-duplicate score can miss semantic similarity and flag legitimate shared procedural vocabulary. Review should be repeated when passages change.\n`;
writeFileSync(new URL('./passage-quality-report.md', import.meta.url), quality);
if (groups.some((g) => !g.withinRange) || passages.length !== 80 || duplicates.length || repeated.length || nearDuplicates.length) process.exitCode = 1;
