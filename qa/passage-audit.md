# Passage audit

This file is the historical Phase 1 audit for the original 50 passages. The current 80-passage inventory and Phase 2 long-form quality report are in `passage-inventory.json`, `passage-inventory.csv`, and `passage-quality-report.md`.

Generated from the current passage source on 2026-12-20T10:28:20.802Z. Inventory counts include passage text and its internal line breaks; whitespace-separated word count treats punctuation-attached terms and reference numbers as one token. Standard words use characters ÷ 5. Durations assume continuous typing at the named WPM and are estimates, not test scores.

- Passages: 50
- Categories: {"General English":10,"Legal English":10,"Court Proceedings":10,"Judgments & Orders":10,"Government Administration":10}
- Difficulty: {"Intermediate":11,"Advanced":32,"Expert":7}
- Character length: min 206, max 2143, mean 446.7, median 267.0
- Combined timed sequence: 22434 characters; 99.7 minutes at 45 WPM, 74.8 minutes at 60 WPM, 59.8 minutes at 75 WPM. The sequence contains every passage once.
- Maximum pairwise word-bigram Jaccard similarity: 6.8% (p-25 Registry Scrutiny; p-36 Certified Copy); no near-duplicate candidate exceeded the 25% review threshold.

## Difficulty assessment

Intermediate passages use familiar vocabulary, direct sentence structures, and limited numeric or procedural detail. Advanced passages add formal registers, longer clauses, dates, reference identifiers, or domain terminology. Expert passages concentrate dense terminology, multi-clause analysis, procedural precision, punctuation, and multi-paragraph legal or administrative material. Shorter technical drills remain labelled Advanced when their vocabulary and sentence structure did not justify Expert. Ten former Expert labels were retagged Advanced after review. The revised distribution is 11 Intermediate, 32 Advanced, and 7 Expert.

## Content review

All 50 passage IDs and titles are distinct. An exact-text comparison found 50 distinct texts. Legal, court, judgment, and administrative writing shares expected terms such as “court”, “order”, and “record”; scenarios, figures, instructions, and sentence structures are otherwise distinct. Dates, docket references, amounts, punctuation, capitalization, and paragraph breaks appear in the source inventory. The expanded Expert passages add substantive explanations about decision reasons, statutory construction, digital evidence handling, procurement evaluation, and inspection follow-up rather than repeated filler.

## Sustained practice

No individual passage fills 10 minutes at the inventory speeds; the longest is 2143 characters. Timed practice starts with the selected passage and continues through the remaining 49 unique passages in a fixed order. The full set exceeds the 11,250 characters required for 30 minutes at 75 WPM. Timer expiry and full-set completion are separate result reasons. Single untimed practice ends when its selected passage is completed.
