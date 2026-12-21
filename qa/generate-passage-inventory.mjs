import { writeFileSync } from 'node:fs';
import { passages } from '../src/passages.ts';
import { inventoryPassages, nearDuplicatePairs, repeatedParagraphs } from '../src/passageAudit.ts';

const phase1 = passages.filter((p) => Number(p.id.slice(2)) <= 50);
const phase2 = passages.filter((p) => Number(p.id.slice(2)) >= 51 && Number(p.id.slice(2)) <= 80);
const phase5 = passages.filter((p) => Number(p.id.slice(2)) >= 81);
const inventory = inventoryPassages(passages);
const groups = [
  { name: 'A', first: 81, last: 130, min: 250, max: 399 },
  { name: 'B', first: 131, last: 210, min: 400, max: 599 },
  { name: 'C', first: 211, last: 290, min: 600, max: 899 },
  { name: 'D', first: 291, last: 330, min: 900, max: 1299 },
  { name: 'E', first: 331, last: 350, min: 1300, max: 2000 },
].map((group) => {
  const rows = inventory.filter((p) => { const id = Number(p.id.slice(2)); return id >= group.first && id <= group.last; });
  return { ...group, count: rows.length, withinRange: rows.every((p) => p.standardizedWordCount >= group.min && p.standardizedWordCount <= group.max), minObserved: Math.min(...rows.map((p) => p.standardizedWordCount)), maxObserved: Math.max(...rows.map((p) => p.standardizedWordCount)) };
});
const duplicates = phase5.flatMap((p, i) => phase5.slice(i + 1).filter((q) => p.text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase() === q.text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase()).map((q) => [p.id, q.id]));
const nearDuplicates = nearDuplicatePairs(phase5, 0.82);
const repeated = repeatedParagraphs(phase5);
const report = { generatedAt: new Date().toISOString(), totalPassages: passages.length, originalPhase1Passages: phase1.length, preservedPhase2LongFormPassages: phase2.length, addedPhase5Passages: phase5.length, normalization: 'Normalize text to Unicode NFC; convert CRLF/CR to LF; count Unicode code points including spaces and paragraph breaks; standardized word equivalent = normalized character count / 5 (not rounded).', actualWordRule: 'Count Unicode letter/number tokens; internal apostrophes, periods and hyphens bind compounds or numerals into one token.', groups, exactDuplicatePairs: duplicates, repeatedParagraphs: repeated, nearDuplicateThreshold: 0.82, nearDuplicatePairs: nearDuplicates, inventory };
writeFileSync(new URL('./passage-inventory.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
const csvCell = (value) => `"${String(value).replaceAll('"', '""')}"`;
const csvHeaders = Object.keys(inventory[0] ?? {});
const csv = [csvHeaders.join(','), ...inventory.map((row) => csvHeaders.map((key) => csvCell(row[key])).join(','))].join('\n') + '\n';
writeFileSync(new URL('./passage-inventory.csv', import.meta.url), csv);
const groupLines = groups.map((g) => `| ${g.name} | ${g.count} / ${g.last - g.first + 1} | ${g.minObserved.toFixed(1)}–${g.maxObserved.toFixed(1)} | ${g.withinRange ? 'Pass' : 'FAIL'} |`).join('\n');
const quality = `# Passage inventory and quality review\n\nGenerated: ${report.generatedAt}\n\n## Inventory method\n\n${report.normalization}\n\nActual words use the following rule: ${report.actualWordRule}\n\n## Length distribution\n\n| Group | Count | Observed standardized words (min–max) | Boundary check |\n|---|---:|---:|---|\n${groupLines}\n\nTotal library: ${passages.length} distinct IDs (${phase1.length} preserved Phase 1 passages, ${phase2.length} preserved Phase 2 passages, and ${phase5.length} new synthetic Phase 5 passages).\n\n## Duplication review\n\n- Exact normalized-text duplicates among new Phase 5 passages: ${duplicates.length}.\n- Near-duplicate pairs among new Phase 5 passages at 0.82 trigram Jaccard similarity: ${nearDuplicates.length}.\n- Exact duplicate normalized paragraphs within new Phase 5 passages: ${repeated.length}.\n\nThe automated similarity check is a screening aid, not a substitute for editorial review. Added passages use synthetic names, references, figures, and scenarios; they are not represented as actual court decisions or official records.\n\n## Inventory fields\n\nThe CSV and JSON include every passage ID, title, category, difficulty, character count, actual word count, standardized word equivalent, paragraph count, provenance, and estimated duration at 45, 48, 50, 55, 60, and 75 WPM.\n\n## Known limits\n\nLength targets use standardized word equivalents; actual word counts are reported separately because English word lengths vary. The automated near-duplicate score can miss semantic similarity and flag passages that share necessary procedural vocabulary. Review should be repeated when passages change.\n`;
writeFileSync(new URL('./passage-quality-report.md', import.meta.url), quality);
if (groups.some((g) => !g.withinRange) || passages.length !== 350 || duplicates.length || repeated.length || nearDuplicates.length) process.exitCode = 1;
