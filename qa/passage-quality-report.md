# Passage inventory and quality review

Generated: 2026-12-20T18:25:25.654Z

## Inventory method

Normalize text to Unicode NFC; convert CRLF/CR to LF; count Unicode code points including spaces and paragraph breaks; standardized word equivalent = normalized character count / 5 (not rounded).

Actual words use the following rule: Count Unicode letter/number tokens; internal apostrophes, periods and hyphens bind compounds or numerals into one token.

## Length distribution

| Group | Count | Observed standardized words (min–max) | Boundary check |
|---|---:|---:|---|
| A | 50 / 50 | 252.2–322.0 | Pass |
| B | 80 / 80 | 425.4–569.4 | Pass |
| C | 80 / 80 | 667.8–861.8 | Pass |
| D | 40 / 40 | 1068.6–1296.6 | Pass |
| E | 20 / 20 | 1371.6–1676.8 | Pass |

Total library: 350 distinct IDs (50 preserved Phase 1 passages, 30 preserved Phase 2 passages, and 270 new synthetic Phase 5 passages).

## Duplication review

- Exact normalized-text duplicates among new Phase 5 passages: 0.
- Near-duplicate pairs among new Phase 5 passages at 0.82 trigram Jaccard similarity: 0.
- Exact duplicate normalized paragraphs within new Phase 5 passages: 0.

The automated similarity check is a screening aid, not a substitute for editorial review. Added passages use synthetic names, references, figures, and scenarios; they are not represented as actual court decisions or official records.

## Inventory fields

The CSV and JSON include every passage ID, title, category, difficulty, character count, actual word count, standardized word equivalent, paragraph count, provenance, and estimated duration at 45, 48, 50, 55, 60, and 75 WPM.

## Known limits

Length targets use standardized word equivalents; actual word counts are reported separately because English word lengths vary. The automated near-duplicate score can miss semantic similarity and flag passages that share necessary procedural vocabulary. Review should be repeated when passages change.
