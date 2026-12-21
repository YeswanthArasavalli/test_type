# Phase 5R focused quality and release-candidate closure

Date: 2026-12-21  
Branch: `phase5-competitive-enhancements`  
Base commit: `9dd2e5e793220acb855a774458467db8600d11f9`  
Repository: [`YeswanthArasavalli/typing_trainer`](https://github.com/YeswanthArasavalli/typing_trainer) (private; renamed from `Typing-Trainer`)

## Verdict

The local Phase 5 release candidate is implemented and verified by unit, browser, and built-preview checks. No changes were pushed or deployed. This report does not certify the passage set as official or fully human-edited examination copy. Production release is still blocked by the four production-access items listed at the end.

## Passage review

All **270 new synthetic passages** were scanned from their actual rendered text. The automated pass counted sentence-opening and ending phrases, four-word phrases, 20-token grammatical skeletons, paragraph sentence-count shapes, lexical-diversity and long-word rates, punctuation and digits, and estimated pairwise similarity using 64-seed MinHash signatures over five-word shingles. `qa/analyze-passage-structure.mjs` writes the per-passage and aggregate details to `qa/phase5-structural-analysis.json`.

The initial scan found one shared eight-sentence paragraph pattern and an identical two-sentence ending in all 270 passages. The generator was changed to select varied sentence-role sequences, vary topic and evidence framing, expand trigger scenarios from 8 to 16, and select difficulty-specific closure families. Two malformed opening constructions were repaired at their common source: `Following an internal audit identified ...` became `After an internal audit identified ...`, and `Review of ... followed a public response depended ...` became `The ... review began after a public response depended ...`. These source fixes regenerate every affected passage. **270 passages were changed through the shared generator; none was individually hand-redrafted.**

Representative before/after examples:

- Before, the closure repeated across every new passage: `The recorded owner for AP-TR-081-01 must verify the next step before closure. A later check is due under reference AP-TR-081-01.` After, p-081 ends: `The recipient may ask the section superintendent to reconsider if new evidence changes the recorded facts.`
- Before, p-335 could open with `Review of energy meter variance followed a public response depended on figures supplied by three independent sections ...`. After, it opens: `The energy meter variance review began after three sections supplied totals for different reporting periods; the referring officer asked the reviewer to examine the adequacy of the reasons given for accepting or rejecting the request ...`.
- The intermediate General English topic frame now connects a named subject to a service review: `For the water conservation campaign, the team set a weekly review, checked each request against available staff, and revised the notice after residents identified unclear instructions.`

Representative text was inspected by excerpt across all eight subject categories and all three difficulty labels, including p-081, p-139, p-172, p-209, p-260, p-301, p-326, p-335, and p-350. This was not a full line edit of all 270 passages. The measured scan still finds recurring formal phrases: the most frequent four-word phrase appears in 104 passages; the most frequent skeleton appears in 66 passages. The final MinHash scan estimates 114 pairs at or above 25% similarity and zero at or above 50%. These shared administrative expressions and template families remain a visible limitation; no claim of complete human editorial review is made. The material stays labelled synthetic and nonofficial.

Final measured ranges:

| Measure | Minimum | Median | Maximum |
| --- | ---: | ---: | ---: |
| Lexical diversity | 0.327 | 0.496 | 0.724 |
| Tokens at least 10 characters | 5.5% | 9.9% | 13.8% |
| Mean sentence length | 24.0 words | 27.4 words | 31.4 words |
| Punctuation marks per 100 tokens | 7.7 | 12.2 | 16.8 |
| Paragraphs per passage | 1 | 3 | 6 |

The automated text metrics do not establish grammatical correctness, topic coherence, spelling difficulty, or a defensible human difficulty grade. Long-word rate is only a proxy. The final inventory is regenerated in `qa/passage-inventory.csv`, `qa/passage-inventory.json`, and `qa/passage-quality-report.md`.

| Length group | Passage count | Standardized words observed |
| --- | ---: | ---: |
| A | 50 / 50 | 253.0–322.0 |
| B | 80 / 80 | 426.2–569.4 |
| C | 80 / 80 | 668.6–861.8 |
| D | 40 / 40 | 1,070.0–1,296.6 |
| E | 20 / 20 | 1,372.4–1,678.2 |

Inventory remains 350 passages total: 50 original Phase 1, 30 preserved Phase 2, and 270 Phase 5. IDs and the original 80 passage texts remain preserved.

## Scoring worked examples

Each score below was evaluated with `scorePractice`. Character basis charges the submitted character-difference count; word basis charges substituted, transposed, or capitalization word errors. The two bases are mutually exclusive. Omitted and extra words have separate optional penalties and do not enter the substituted-word base, so those errors are not counted twice by the base. Configured correction, Backspace, and deleted-character penalties are additive and the result formula displays their combined deductions. These are practice profiles, not AP High Court rules.

| # | Reference and candidate input | Profile and expected error counts | Expected deductions → actual score |
| ---: | --- | --- | ---: |
| 1 | `cat` → `cat` | No penalty; 0 character / 0 word errors | 0 → 100/100 |
| 2 | `cat` → `cut` | Character basis, 0.25 per error; 1 character error | 0.25 → 99.75/100 |
| 3 | `cat`; enter `c`, `x`, Backspace, `a`, `t` → `cat` | Character basis; 0 final character errors, 1 corrected; add 0.10/correction, 0.05/Backspace, 0.05/deleted char | 0.20 → 99.80/100 |
| 4 | `abc` → `ac` | Character basis, 0.25; one missing `b` | 0.25 → 99.75/100 |
| 5 | `abc`; enter `abc`, press Backspace twice, retype `bc` → `abc` | No base penalty; add 0.05/Backspace and 0.05/deleted char; 2 Backspaces, 2 deleted chars | 0.20 → 99.80/100 |
| 6 | `cat`; enter `c`, `x`, Backspace, `y`, Backspace, `a`, `t` → `cat` | No base penalty; 2 corrected mistakes, 2 Backspaces, 2 deleted chars; add 0.10, 0.05, 0.05 respectively | 0.40 → 99.60/100 |
| 7 | `court` → `cwerd` | Character basis, 0.25; 3 character substitutions, 1 incorrect word (word base inactive) | 0.75 → 99.25/100 |
| 8 | `court` → `cort` | Character basis, 0.25; 1 missing letter, 1 word substitution (word base inactive) | 0.25 → 99.75/100 |
| 9 | `court` → `couurt` | Character basis, 0.25; 1 extra letter, 1 word substitution (word base inactive) | 0.25 → 99.75/100 |
| 10 | `one two three` → `one three` | Word basis, 1 per substituted word; 0 substitutions and 1 omitted word; add 1/omission | 1 → 99/100 |
| 11 | `one two three` → `one extra two three` | Word basis, 1 per substituted word; 0 substitutions and 1 extra word; add 0.50/extra | 0.50 → 99.50/100 |
| 12 | `abc`; replace selected `b` with `x` → `axc` | Character basis, 0.25; 1 character error and 1 recorded selection replacement; no selection penalty configured | 0.25 → 99.75/100 |
| 13 | `abc` → `axc` → undo → redo → undo → `abc` | No penalty; final answer has 0 character / 0 word errors. Undo/redo are recorded, not separately penalized | 0 → 100/100 |
| 14 | `one two three`; timer expires after `one` | Word basis; unattempted suffix is not an omission; 0 counted word errors | 0 → 100/100 |
| 15 | Any reference → empty answer | Score unavailable; 0 attempted characters | Not scored; displayed unavailable (numeric field 0) |
| 16 | `cat`; enter `c`, `x`, Backspace, `a`, `x` → `cax` | Character basis 0.25; 1 remaining error, 1 corrected mistake, 1 Backspace, 1 deleted char; add 0.10, 0.05, 0.05 | 0.45 → 99.55/100 |
| 17 | Five character errors; maximum 50, penalty 2/error, floor 45 | 5 errors; raw 40, floor applies | 10 deducted, floor → 45/50. A configured floor of 60 is clamped to max 50 |
| 18 | Historical session lacks Backspace/action evidence | No inference or recalculation; preserve the stored historical row | No new score; historical score remains unavailable |

`src/scoring.test.ts` covers empty attempts, caps/floors, additive penalties, and mutually exclusive bases. Missing and extra words are separately covered by `src/errorAnalysis.test.ts` and the examples above. Existing WPM and historical accuracy definitions are unchanged; see `qa/metric-semantics.md`.

## Feedback, error analysis, and interruptions

- All ten global feedback controls were disabled, reloaded, and confirmed persisted. The active reference stayed text-readable with no correct, incorrect, current-character, current-word, or completed-text markers; live metrics and timer were absent. The configuration snapshot retained the disabled flags. Final scoring and mistake analysis still completed.
- Blind mode was checked for no reference-position/correctness styling or live metrics. Printed-paper mode exposes a printable reference from setup and hides the reference on screen during active typing.
- Alignment regressions cover substitution, missing and extra characters, transposition, capitalization, punctuation, spaces/newlines, numbers, omitted/extra/repeated words, untouched suffixes, long passages, and short submissions. An alignment-boundary defect that could loop on a short answer was fixed. Corrected event evidence remains distinct from final-answer differences; unavailable historic evidence is not synthesized.
- Interruptions remain off by default. Deterministic tests cover fixed and seeded timing, multiple non-overlapping windows, partial elapsed loss, expiry during an interruption, and preventing a short exam from exceeding its deadline. The examination deadline is independent of simulated input blocking; the browser flow verifies automatic input return and finalization. The finish guard prevents duplicate saves. Accelerated browser time is a deterministic software check, not a physical typing trial.

## Data and bundle review

Compatibility tests use isolated synthetic records. They preserve a three-session legacy history and saved WPM values, leave unavailable event/scoring/editing fields absent, preserve the `ap-typing-settings-v1` settings key, retain IndexedDB database `ap-typing-trainer` schema version 3, and exercise the prior stores, custom passages, versioned backup restore, and duplicate-safe merges. Version-2 settings with 45 WPM prompt for a one-time choice; a saved custom target such as 55 WPM is not silently replaced. No candidate browser data was accessed.

The original ~560 kB JavaScript entry chunk was split using Vite/Rolldown grouping, without changing the advisory threshold. Final raw/gzip output is: entry 245.85/75.93 kB; examination 231.44/74.77 kB; analytics 55.07/14.73 kB; passage library 28.53/10.44 kB; runtime 0.09/0.08 kB. No chunk exceeds the 500 kB warning. The chunks are statically imported, so first-load behavior stays synchronous; the existing same-origin service worker caches fetched assets on use, including split chunks. Preview tests cover exam, result, passage, and offline workflows.

## Verification and evidence

Final verification results:

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed, 14 files and 74 tests.
- `npm run test:e2e` — passed, 19 browser tests against the development server.
- `npm run build` — passed; four application/data chunks are below the 500 kB advisory.
- Local production preview — passed, 10 Playwright tests across offline/history, custom passages, expert typing, migration, blind mode, all-disabled feedback, printed exam, scoring, and results.

Production-preview Playwright checks used `E2E_PREVIEW=1` against the local built artifact. The accelerated ten-minute scenario uses a fake clock; it verifies timer state transitions, not physical or real-duration typing behavior.

Evidence is under `qa/phase5-evidence/`, `qa/phase2-evidence/`, `qa/phase3-evidence/`, and `qa/phase4-evidence/`. It includes the 48 WPM target, all-disabled feedback settings, blind active practice, printed exam setup, configurable scoring and analysis, personalized drills, the expanded library, and expert-passage practice.

## Files changed

- Runtime and compatibility: `src/App.tsx`, `src/Phase2.tsx`, `src/Phase3.tsx`, `src/engine.ts`, `src/exam.ts`, `src/storage.ts`, `src/training.ts`, `src/analytics.ts`, `src/exports.ts`, `src/passages.ts`, and `vite.config.ts`.
- Phase 5 modules: `src/Phase5Settings.tsx`, `src/Phase5Analytics.tsx`, `src/phase5Passages.ts`, `src/scoring.ts`, `src/errorAnalysis.ts`, `src/interruptions.ts`, and `src/timer.ts`, with supporting stylesheets.
- Regression coverage: `src/analytics.test.ts`, `src/data.test.ts`, `src/passageAudit.test.ts`, `src/scoring.test.ts`, `src/errorAnalysis.test.ts`, `src/interruptions.test.ts`, `src/timer.test.ts`, `src/trainingMistakes.test.ts`, and browser specs under `e2e/`.
- QA artifacts: `qa/phase5-focused-closure.md`, `qa/phase5-enhancement.md`, passage inventory and structural reports, and updated evidence images under `qa/*-evidence/`.

## Remaining limitations and release boundary

- Repeated formal phrases and sentence skeletons remain detectable despite lower estimated similarity and more varied paragraph structures. Selected excerpts were reviewed; no full human line edit was performed. The passages are synthetic, and their difficulty grades are not a certified editorial assessment.
- Key-action metrics are inferred from browser input events and can differ with keyboard repeat, assistive technology, or paste/selection input.
- Scoring profiles are practice configurations only; no official examination formula is claimed.
- The owner supplied production URL `https://typing-trainer-blush.vercel.app/`; the owning Vercel account and project are not verified.
- Currently deployed commit is not verified.
- Production storage compatibility is not verified.

## Decisions made without additional owner guidance

- Short exams shorten the number of scheduled interruptions when the configured windows cannot fit without overlap. A window already active at expiry contributes only its elapsed portion to lost-time reporting.
- Character and substituted-word scoring bases stay mutually exclusive; omitted and extra words remain separately configurable add-ons. Additive edit deductions remain opt-in and are shown in the saved formula.
- The passage and feature chunks are synchronous imports. This reduces individual chunk size while retaining initial navigation and existing service-worker caching behavior.
- Passage corrections were applied at generator level and counted as 270 regenerated entries. Representative excerpts were sampled for human inspection; no individual full passage was rewritten or declared editorially approved.

Those four production identity/compatibility checks remain mandatory before Phase 5 production release. This work stayed on the feature branch, did not push, deploy, create a Vercel project, enable live AI, access candidate browser data, or spend money.
