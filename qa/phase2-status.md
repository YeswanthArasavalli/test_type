# Phase 2 implementation and verification status

Date: 2026-12-20

## Baseline and scope

- The supplied baseline described 50 Phase 1 passages, no new long-form passages, 24 passing unit tests, and 7 browser tests. The workspace began on `main` with the Phase 1 files untracked; pre-change hashes remain in `qa/phase2-baseline.json`.
- Phase 1 workflows and the original passage texts remain in place. Storage remains IndexedDB schema version 2, retaining the version 1 `sessions` store and adding a separate `exams` store. No destructive migration was added.
- No authoritative AP High Court examination instructions were supplied. The module describes its settings as a generic practice simulation and makes no official scoring or recruitment claims.
- No AI service, external database, authentication, PDF/DOCX extraction, paid inference, commit, push, deployment, or Phase 3 work was performed.

## P0: long-form passage library

- Preserved the 50 original Phase 1 passages and added 30 original synthetic passages, IDs `p-51`–`p-80`, in separate batch files.
- Group A: 10 passages, 377.8–499.4 standardized words (required 300–500).
- Group B: 10 passages, 602.4–694.8 (required 600–900).
- Group C: 6 passages, 1,021.4–1,105.0 (required 1,000–1,500).
- Group D: 4 passages, 1,820.4–1,938.2 (required 1,800–2,500).
- Library total: 80. New passages cover proceedings, judgments and orders, submissions, inquiries, correspondence, notices, reports, complex English, and public administration.
- Inventory rules: NFC normalization; CRLF/CR becomes LF; count Unicode code points including whitespace and paragraph breaks; standardized word equivalent is characters divided by five without rounding. Actual word counts are separately reported using Unicode letter/number tokens, binding internal apostrophes, periods, and hyphens.
- `qa/passage-inventory.json` and `.csv` contain each passage’s ID, title, category, difficulty, character count, actual words, standardized words, paragraph count, and estimated durations at 45, 60, and 75 WPM. `qa/passage-quality-report.md` records the distribution and checks.
- Review and automated screening found 0 exact normalized-text duplicates, 0 repeated normalized paragraphs within new passages, and 0 new-passage trigram Jaccard pairs at or above 0.82. All 30 passages received a content review for coherence, progression, readability, sentence variety, synthetic provenance, and lack of filler. Automated similarity is only a screening check and cannot establish semantic originality or grammatical quality by itself.

## P0: passage filtering and suitability

- Exam setup filters by category, difficulty, standardized length band, target WPM, and whether the selected passage has enough estimated capacity for the configured duration.
- Required capacity is target WPM × 5 × minutes; 15 minutes at 60 WPM is 4,500 characters (900 standardized words).
- Each option shows standardized and actual word counts. The selection view shows estimated duration and an undersized warning. The selected passage remains explicit if filters exclude it; it is not silently swapped or repeated. Exam simulation types one coherent passage. Ordinary timed practice retains its continuous unique-passage sequence.

## P0: examination behavior

- Browser checks cover Backspace, Delete, arrows, Home/End, selection replacement, mouse caret, paste, expiry, max-word limit, hidden reference, configuration snapshots, and interruption after reload.
- A custom configuration with permitted editing confirms Backspace, Delete, Home, selection replacement, and max-word enforcement. Enabled Ctrl/Meta+Z/Y use an explicit answer-and-ledger undo/redo stack.
- Exam timing is wall-clock based and non-pausable by default; optional custom pause shifts the start baseline on resume. Expiry finalizes once and the active input is removed with the result screen. Early submission and passage-completion policy remain configurable.
- A reload produces a clearly interrupted record without a resumed answer. Configuration is copied into an immutable in-memory snapshot and persisted with results.
- Browser code cannot enforce operating-system shortcuts, accessibility input, browser navigation, or deliberate external manipulation.

## P1: weakness analysis and targeted drills

- The edit-aware ledger records expected and entered characters, character category, opportunities, incorrect entry events, and correction outcome, without retaining a raw keystroke stream.
- Historical entry errors, corrected mistakes, and remaining mistakes remain separate. A minimum of 12 opportunities is required for a recurring label. Word-level attribution is omitted when spaces or alignment make it ambiguous.
- Unit and browser evidence generated repeated errors in an isolated synthetic passage, corrected a full attempt, detected recurring `e` weakness from 13 opportunities with 12 errors and 1 correction, and generated a deterministic drill containing related words such as “evidence” and “reference.” The UI identifies its supporting evidence. A no-history state is explicitly labeled general.
- The same personalized drill was completed twice in browser testing; the repeated result showed a same-drill comparison with speed, accuracy, error, correction, remaining-error, and completion values.

## P1: accuracy comparison

- Repeated attempts on the same passage compare previous and current net WPM, historical entry accuracy, final-answer accuracy, incorrect entry events, corrected mistakes, remaining mistakes, and completion with absolute deltas. Accuracy changes are percentage points.
- Results identify complete and incomplete attempts and caution that fewer errors on an incomplete attempt do not prove improvement.

## P1: endurance and intervals

- Ordinary endurance practice supports pause and resume. Paused time is excluded by adjusting the active start baseline; the input is disabled while paused, and resume retains the attempt.
- Interval sampling stops during pauses. Interval boundaries use active time; a partial final interval uses its actual duration. Results include active duration, gross WPM, accuracy, incorrect entries per minute, corrected mistakes, and early-to-late net-speed difference.
- Deterministic-clock browser testing paused for 120 seconds, confirmed the displayed active timer did not advance, resumed, and reached automatic completion without a real long wait. Interval WPM is duration-weighted. Exam default remains non-pausable.

## P1: unified history and storage

- Practice History merges normal and timed sessions from the original sessions store with accuracy, drill, endurance, completed examination, and interrupted examination records from the exams store. Session-type filters expose each type.
- Exam records are not copied into the ordinary sessions store. Interrupted records remain marked interrupted and are not treated as successful exams. Dashboard aggregates still use only normal/timed sessions, preventing double counting.
- A version 1 history fixture remains readable after schema upgrade; the legacy session remained present after an interrupted exam was stored and read.

## P2: mobile interaction

- At a 390-pixel viewport, browser tests exercised exam filters/setup, accuracy results, drill selection and result, endurance pause/resume and results, and filtered history. Printable reference navigation was also checked under print media. The current evidence captures exam setup and a result at mobile size.
- This is targeted mobile interaction evidence, not a claim that virtual keyboards reproduce desktop physical-keyboard examination conditions. Desktop Chrome remains the primary examination environment.

## Verification

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test`: 30 passed across 4 test files.
- `npm run test:e2e`: final suite has 9 passing Chromium tests, including Phase 1 regression, long-passage filtering, exam restrictions and persistence, personalized and repeated drills, accuracy comparison, endurance pause/resume, print layout, and 390-pixel interaction checks.
- `npm run build`: passed.
- The isolated browser journeys use synthetic data. Existing normal and timed practice regression paths pass.

## Evidence

Current Phase 2 screenshots are in `qa/phase2-evidence/`:

- `01-exam-setup.png`
- `02-hidden-examination.png`
- `03-exam-result.png`
- `04-accuracy-weaknesses.png`
- `05-accuracy-comparison.png`
- `06-personalized-drill.png`
- `07-endurance-setup.png`
- `08-endurance-results.png`
- `09-print-reference.png`
- `10-mobile-exam-setup.png`
- `11-mobile-result.png`

The original Phase 1 baseline evidence remains in `qa/evidence/`.

Some overlapping screenshot files from an earlier Phase 2 run remain in this folder (`05-targeted-drill-result.png`, `06-endurance-setup.png`, `07-endurance-results.png`, `08-print-reference.png`). A requested cleanup was rejected by the command review policy; the numbered list above identifies the current evidence and omits those older captures.

## Known limits and unresolved defects

- No unresolved critical defects were found in the verified flows.
- Browser restrictions cannot guarantee enforcement against OS-level or outside-browser input. The browser and keyboard layout may also affect native editing behavior beyond the explicit app-managed undo/redo path.
- Passage duration is an estimate from standardized character capacity and selected WPM, not an official exam rule. The near-duplicate detector cannot detect all semantic overlap.
- IndexedDB snapshots are immutable in the application flow, not tamper-proof against a user editing browser storage.
- Native printing and PDF output depend on browser and OS print facilities.
- No current AP High Court rules or official examination syllabus were provided or asserted.

## Decisions made without owner-specific instruction

- Kept the exam configuration generic and labeled all added passages as synthetic practice material.
- Used deterministic, local weakness-to-phrase mappings for drills and the existing version 2 IndexedDB layout for exam records.
- Used 0.82 trigram Jaccard as a duplicate-screening threshold, supplemented by paragraph checks and human review.

## Closure recommendation

**Recommend Phase 2 for owner acceptance.** All listed mandatory implementation and verification gates are met in this workspace. Phase 3 is not started; readiness is limited to beginning Phase 3 planning after the owner accepts this closure.
