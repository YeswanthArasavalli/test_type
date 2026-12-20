# Passage inventory and quality review

Generated: 2026-12-20T12:01:25.971Z

## Inventory method

Normalize text to Unicode NFC; convert CRLF/CR to LF; count Unicode code points including spaces and paragraph breaks; standardized word equivalent = normalized character count / 5 (not rounded).

Actual words use the following rule: Count Unicode letter/number tokens; internal apostrophes, periods and hyphens bind compounds or numerals into one token.

## Length distribution

| Group | Count | Observed standardized words (min–max) | Boundary check |
|---|---:|---:|---|
| A | 10 / 10 | 377.8–499.4 | Pass |
| B | 10 / 10 | 602.4–694.8 | Pass |
| C | 6 / 6 | 1021.4–1105.0 | Pass |
| D | 4 / 4 | 1820.4–1938.2 | Pass |

Total library: 80 distinct IDs (50 preserved Phase 1 passages and 30 new synthetic long-form passages).

## Duplication review

- Exact normalized-text duplicates among new passages: 0.
- Near-duplicate pairs among new passages at 0.82 trigram Jaccard similarity: 0.
- Exact duplicate normalized paragraphs within new passages: 0.

- The automated similarity check is a screening aid, not a substitute for content review.

## Human content review

All 30 new passages were reviewed for a coherent subject, chronological or analytical progression, formal but readable English, realistic administrative detail, varied sentence structure, and synthetic provenance. They are not represented as actual court decisions or official records. The reviews rejected repetitive filler and unrelated passage stitching. The inventory JSON records per-passage ID, category, difficulty, character count, actual word count, standardized word equivalent, paragraph count, and estimated duration at 45, 60, and 75 WPM.

## Known limits

The group targets are based on standardized word equivalents; actual word counts are reported separately because English word lengths vary. The automated near-duplicate score can miss semantic similarity and flag legitimate shared procedural vocabulary. Review should be repeated when passages change.
