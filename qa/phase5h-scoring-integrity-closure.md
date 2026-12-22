# Phase 5H — Scoring Integrity Closure

**Branch:** `phase5h-scoring-integrity`
**Baseline:** `5bb731043a632e3005bfe17ec9a9568a387313e6`
**Scope:** TT-01 through TT-04 corrected; TT-05 investigated with deterministic synthetic fixtures. No commit, push, merge, PR, or deployment was made.

## Summary

TT-01 through TT-04 were reproducible and corrected at their event, comparison, analysis, and source-text causes. TT-05's exact original 213-event production fixture was not available. Synthetic fixtures did expose a character/word reconciliation defect, which was corrected and regression-tested. This does not verify the unavailable original 213-event case, so TT-05 remains partially investigated and is not claimed fully closed.

## Root causes and changes

### TT-01 — Deletion event accounting and custom deductions

`applyAnswerEdit` previously relied on a browser `beforeinput` delete event to identify removed text. Some edits (including selection replacement and inferred edits in the regression) supplied the text change without that event, leaving `deletedCharacters` at zero. The custom profile consequently omitted its per-deleted-character deduction.

The ledger now derives removed code points from the old/new answer diff for each edit and records them independently of the `inputType`. Selection replacements also record the removed characters; unchanged text records none. Backspace actions remain a separate event count.

**Exact scoring example:** custom entry-event profile, maximum 100, typing-mistake rate 1, corrected-mistake rate 2, Backspace-action rate 1, deleted-character rate 4. The entered sequence contains one incorrect character that is corrected with one Backspace and one replacement character. Before the fix, the deletion count was 0 and the deductions were `1 + 2 + 1 = 4`, yielding **96/100**. After the fix, the ledger records one deleted character and deductions are `1 + 2 + 1 + 4 = 8`, yielding **92/100**. Browser regression also verifies one corrected mistake, one Backspace action, and one deleted character.

### TT-02 — Previous comparable accuracy attempt

The previous selection path could include the current result and did not consistently constrain comparison records to a prior completed attempt with usable metrics and matching context.

`selectPreviousAccuracyAttempt` now excludes the current ID, future attempts, interrupted attempts, other modes/passages, attempts lacking finite comparison metrics, and snapshot mismatches where both snapshots exist. It chooses the latest earlier comparable record, with stable ID ordering for equal timestamps. Accuracy results use this selected attempt.

The regression confirms that the first attempt has no comparison, and the next completed attempt compares against the first attempt's saved Net WPM while showing a distinct current value. Unit cases cover same timestamps, current/self, future, mode/passage mismatch, interruption, invalid metrics, and changed passage snapshots.

### TT-03 — Partial final word and attempted text

The prior word comparison classified a matching prefix at the answer boundary as a completed word substitution. Manual submission and timer expiry both pass through the same final analysis path, but the analysis did not represent an unfinished last token separately.

`analyzeMistakes` now returns `incompleteWords` for a typed prefix of the expected final token. The partial token is excluded from completed word substitutions and word deductions. A non-prefix wrong token continues to count as a completed word error. Both manual submit and timer expiry show `Incomplete final word: attachments. / a` for the same fixture; neither reports it as a substitution. The punctuation difference elsewhere in the fixture remains visible in character analysis.

### TT-04 — Encoding corruption

The mojibake was embedded in source string literals in `src/App.tsx` and `src/Phase2.tsx`, rather than introduced by runtime rendering. The affected UI strings were replaced with their intended Unicode characters (including `·`, `×`, `−`, `∅`, `→`, and `›`, as well as affected icons and labels). A source scan for `Ã`, `Â`, and `â` in `src` returned no matches. Browser regression checks the corrected symbols and labels and rejects visible mojibake.

### TT-05 — Character/word alignment and metric reconciliation

The original audit's 213-event reference/answer case was unavailable. No expected result was inferred for it.

Synthetic investigation found that for reference `one file signed.` and answer `one extra file signed.`, the word alignment identified an inserted token while the character table omitted its separator. Before correction, final metrics could therefore disagree with final character-analysis count. Word-level structural insertion/deletion analysis now reconciles its adjacent separator with the character table, and final metrics derive their counts from the same final analysis. Punctuation-only differences remain character differences but are excluded from word spelling substitutions. Event-ledger history remains separate from final-answer differences.

For this exact insertion fixture, the answer has 22 attempted characters; final analysis records 6 incorrect characters, 16 correct, and **72.7% accuracy**. The regression asserts `entered: 22`, `correct: 16`, `incorrect: 6`, and `accuracy: 72.7`, and asserts character-analysis count equals final `incorrect` across repeated-letter, repeated-space, insertion, punctuation/word-edit, and partial-word fixtures. A separate corrected-entry fixture records one historical incorrect entry and one correction while final differences are zero: historical accuracy **80%**, final accuracy **100%**.

Alignment coverage includes repeated letters and words, repeated spaces, insertion, omission, transposition, multiline input, punctuation, numeric substitutions, and partial prefixes. The unavailable original 213-event result and its expected output remain an explicit limitation; TT-05 is not fully closed against that production report.

## Files changed

- `src/engine.ts` — deletion diff accounting and final aligned metric path.
- `src/errorAnalysis.ts` — incomplete final words and character/word separator reconciliation.
- `src/training.ts` — deterministic previous comparable attempt selection.
- `src/App.tsx`, `src/Phase2.tsx` — final metric integration, partial-word display, previous-attempt selection, and corrected Unicode literals.
- `src/engine.test.ts`, `src/scoring.test.ts`, `src/errorAnalysis.test.ts`, `src/phase2.test.ts`, `src/phase5f.test.ts` — unit regression coverage.
- `e2e/phase2.spec.ts`, `e2e/phase5f.spec.ts` — isolated browser regressions for comparisons, custom deletion scoring, and manual/timer partial-word handling.
- `qa/phase5h-scoring-integrity-closure.md` — this report.

No passage data or passage catalogue files were changed. The existing 350 passages, IDs, and categories are preserved. No application storage keys, IndexedDB stores, or record schemas were changed; the new selector accepts the existing saved metrics and treats the passage snapshot as optional. No historical result is rewritten or migrated.

## Verification

All commands below completed successfully:

| Check | Result |
| --- | ---: |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm test` | 16 test files; 108 tests passed |
| `npm run test:e2e` (development) | 38/38 passed |
| `E2E_PREVIEW=1 npm run test:e2e` (production build preview) | 38/38 passed |
| `npm run build` | Passed |

Focused checks also passed: the custom 92/100 deletion score, previous-attempt comparison, and manual/timer partial-word regressions. Scoring arithmetic regressions cover Standard, Competitive, Extreme, and Custom profiles. The focused alignment timing test passed and reported: 9,691-character complete fixture 1.09 ms; 9,691-character partial fixture 0.38 ms; 11,000-character repeated-character fixture 8.54 ms; 3,400-character repeated-word fixture 9.21 ms. These are single-run local observations, not benchmark guarantees. The existing 120,000-character exact-prefix performance regression also passed in the full unit suite.

## Limitations and release recommendation

- The original TT-05 213-event fixture and its expected output were not available, so its production-specific alignment result cannot be verified.
- Performance timings are environment-dependent single-run observations.
- Existing legacy comparison records without valid saved comparison metrics are excluded from previous-attempt comparisons rather than guessed or modified.

The implementation-stage recommendation above is superseded by the independent local verification below. That review found an additional TT-01 grapheme deletion-count defect and recommended holding release.

## Independent Local Verification — December 2026

### Repository and environment

- **Repository:** `F:\Lappy\D Drive\Projects\Typing Trainer`
- **Branch / HEAD:** `phase5h-scoring-integrity` / `5bb731043a632e3005bfe17ec9a9568a387313e6`
- **Origin:** `https://github.com/YeswanthArasavalli/typing_trainer.git`; branch tracks `origin/main`.
- **Working state at independent review:** expected Phase 5H changes were uncommitted. That review snapshot contained 12 source/test files (284 insertions, 41 deletions) plus this report and four captured preview screenshots. The later authorized correction and its fifth screenshot are recorded below.
- **Documentation branch:** `docs/phase5-owner-closure` remained at `dba0c25e580572ac636d61668a7d693200202ff7`.
- **Environment:** Windows PowerShell 5.1.26100.10248, Node v24.22.1, npm 11.19.1, Playwright 1.66.1, Vite 8.4.4, Chromium through Playwright.
- No branch switch, reset, commit, or GitHub publication occurred. Browser suites used fresh Playwright contexts and synthetic data; no genuine Chrome profile or candidate records were accessed.

### Independent source review

Reviewed all changed implementation and test files listed above. TT-01 ASCII deletion, action separation, no-op text deletion, multi-character deletion, and selection replacement logic are covered by the changed unit tests; custom ASCII scoring is covered in the rendered browser. Corrected entry history remains in the ledger while final-answer differences are calculated from final text. Manual and timer completion share final mistake analysis. The current-attempt ID, future and interrupted records, incompatible snapshots, and same-timestamp ordering are filtered in the selector and unit tests. The UI selector requires a same-mode, same-passage completed record with finite metrics.

**Initial TT-01 finding — FAIL / release blocker, root cause corrected below:** the earlier review described `end - start` as a UTF-16 span, but `before` and `after` are created with string spread and therefore use code-point indexes. A simple `😀` is already one code point and was not double-counted by that expression. The actual defect was code-point counting of multi-code-point grapheme clusters: `👍🏽` counted as 2, the family emoji as 7, and decomposed `e` plus combining acute as 2. This defect was not covered by the existing ASCII fixtures. The affected grapheme acceptance cases were stopped pending owner authorization; the later authorized correction is recorded below.

The review found no modifications to passage, storage, backup, or IndexedDB implementation files. The deletion ledger's code-point versus grapheme mismatch is confirmed; it was not a UTF-16 counting bug for the single-code-point `😀` fixture. Existing synthetic cases did not expose a further established character/word mismatch. The original TT-05 production fixture remains unavailable.

### Acceptance evidence

| Area | Status | Evidence |
| --- | --- | --- |
| TT-01 ASCII custom scoring | **PASS** | Rendered synthetic case showed 1 corrected mistake, 1 Backspace action, 1 deleted character, and 92/100. Unit arithmetic: 100 − 1 − 2 − 1 − 4 = 92. |
| TT-01 grapheme deletion count | **FAIL at initial review; corrected below** | Initial source used code-point `end - start`, which overcounted multi-code-point graphemes such as skin-tone and ZWJ emoji. Simple `😀` was already one code point. |
| TT-01 no-op / multi-character / selection logic | **PARTIAL** | No-op, multi-character and selected replacement are covered by unit tests. They were not all exercised in a rendered browser; no-op Backspace action is distinct from removed-character count. |
| TT-02 previous-attempt comparison | **PASS** | In a fresh browser context, three same-passage attempts showed no comparison for attempt 1, attempt 2's Previous Net WPM equalled attempt 1 (`3912.5`), and attempt 3's Previous Net WPM equalled attempt 2 (`116591.4`). Attempt 3 current Net WPM was `3452.6`, not the previous value. Rapid programmatic fills make these WPM values nonrepresentative; the test verifies selection and displayed comparison. Unit tests cover deterministic equal timestamps, self, future, interruption, mode/passage, invalid metrics and changed snapshots. |
| TT-03 partial final word | **PASS** | Rendered manual submission and timer expiry both showed `attachments. / a` as incomplete, with no completed substitution for that token. Unit coverage confirms a fully attempted non-prefix word remains a substitution and punctuation differences remain character-level evidence. |
| TT-04 rendered encoding | **PASS** | Browser assertion saw `✓`, `·`, `−`, `×`, `∅`, `→`, `›`, character and word mistake labels, and no visible mojibake. Search of `src` and built `dist` assets for `Ã`, `Â`, and `â` found no matches. |
| TT-05 synthetic alignment | **PARTIAL** | Synthetic insertion, omission, repeated-letter, repeated-word, repeated-space, transposition, multiline, punctuation, numeric, partial-word, corrected-history and suffix cases are unit-covered. The exact 213-event production fixture and its expected result were not available. |

The rendered browser evidence verifies the approved custom case, but does not clear the non-BMP defect. TT-02 snapshot incompatibility and equal-timestamp cases are unit-level rather than independently rendered storage cases. Exact-profile UI selection is covered, while complete rendered scoring matrices for every profile were not independently repeated in this pass.

### Actual application and production preview

- `npm run test:e2e`: first run **37 passed, 1 failed**. The failing hidden-reference body-text assertion passed on an isolated rerun and passed again in the next complete run. That first result is recorded as a transient/flaky failure, not erased.
- `npm run test:e2e` rerun: **38/38 passed**. This exercised normal practice, edits, ASCII deletion scoring, manual/timer partial words, rendered Unicode, two-attempt comparison, restart, history, dashboard, reload/duplicate-finalization protections, responsive layouts, and long-answer result rendering.
- `E2E_PREVIEW=1 npm run test:e2e`: **38/38 passed** against the freshly built production preview. No missing assets or runtime failures appeared in the suite output. The preview bundle contains the incomplete-word result text and the Unicode regression passed there.
- A separate three-attempt probe initially needed harness corrections because “Try again” returns to setup and exact-answer completion can finalize automatically. The corrected synthetic run passed with the values in the TT-02 row above.
- Browser screenshots captured from the production preview are in `qa/phase5h-independent-evidence/`: [practice result](phase5h-independent-evidence/practice-result-preview.png), [two-attempt comparison](phase5h-independent-evidence/accuracy-comparison-preview.png), [three-attempt comparison](phase5h-independent-evidence/three-attempt-comparison-preview.png), [mobile result](phase5h-independent-evidence/mobile-result-preview.png), and [scoring result](phase5h-independent-evidence/scoring-results-preview.png). Pre-existing evidence files were restored after the suites.

### Checks, data, and performance

| Check | Status | Result |
| --- | --- | --- |
| `npm run lint` | **PASS** | Exit 0 |
| `npm run typecheck` | **PASS** | Exit 0 |
| `npm test` | **PASS** | 16 files, 108 tests passed |
| `npm run test:e2e` | **PASS, with transient first-run failure recorded** | Final full rerun 38/38 passed |
| `npm run build` | **PASS** | 51 modules transformed; Vite build completed |
| `E2E_PREVIEW=1 npm run test:e2e` | **PASS** | 38/38 passed |
| Original TT-05 213-event reproduction | **NOT EXECUTED** | Original reference, answer, and expected output unavailable |

The focused alignment measurements recorded earlier in this report remain the available timing sample: 9,691-character complete fixture 1.09 ms; 9,691-character partial fixture 0.38 ms; 11,000-character repeated-character fixture 8.54 ms; 3,400-character repeated-word fixture 9.21 ms. The 120,000-character exact-prefix unit regression passed. These are single-run local observations; a full 120,000-character browser completion was not executed.

All 350 passage records and their IDs/categories remain unchanged: no passage source file appears in the diff, and the passage inventory tests passed. `src/storage.ts` remains unchanged at IndexedDB version 3. Existing local storage keys and backup code are unchanged. The Playwright suite verified history persistence and read-back in isolated stores; no historical result was migrated or rewritten. Git changes contain no candidate or application data.

### Readiness recommendation

**Historical recommendation before the authorized correction: NOT READY.** The independent review found a TT-01 grapheme-counting defect. Its first-run hidden-reference assertion was transiently unstable and remains in the record. TT-05 is only partially verified because the audit's original fixture is unavailable. See the correction verification below for current status.

## Authorized TT-01 Unicode Deletion Correction — December 2026

### Change

`applyAnswerEdit` now counts grapheme clusters in the removed text with a cached `Intl.Segmenter` configured for `granularity: 'grapheme'`. It does not normalize or rewrite the answer. The existing event-ledger alignment path remains in place. For accounting, explicit browser selection ranges are sliced from the original string using their DOM UTF-16 offsets; other edits use the actual old/new text difference. This keeps selection deletion and replacement counts accurate without changing the ledger's alignment positions. Backspace action counts remain independent from deleted grapheme counts, and unchanged text records zero deleted characters.

No fallback is used: the application targets ES2023 browser runtimes, and a code-point fallback would silently miscount combining sequences and joined emoji. The native segmenter ran in Node v24.22.1 and the Playwright Chromium runtime. No dependency was added.

### Unicode and scoring evidence

Unit tests verify removed counts of `A` = 1, `😀` = 1, `AB` = 2, precomposed `é` = 1, decomposed `e` plus combining acute = 1, `👨‍👩‍👧‍👦` = 1, `👍🏽` = 1, `🇺🇸` = 1, and `A😀B👍🏽🇺🇸` = 5. They also cover two successive Backspaces, a no-op Backspace (0 deleted graphemes while action count increases), middle deletion, selection deletion, selection replacement, and historical correction of an incorrect extra emoji.

Actual isolated Playwright contexts verify the ASCII custom-scoring case remains **92/100** and the corrected `A😀` deletion is **92/100**, with one corrected mistake, one Backspace action, and one deleted character. A browser selection test removes every listed fixture and confirms the expected grapheme total; it also verifies a family-emoji selection replacement and subsequent selection deletion. Its aggregate result showed **16 deleted graphemes**, **10 Backspace actions**, one selection replacement, and **84/100** with the test profile's one-point deletion rate. An initial browser assertion expected one Backspace to clear a decomposed character; Chromium removed the combining mark first. The final fixture selects the entire grapheme and deletes it in one event, matching the specified removed-text count.

### Reverification

| Check | Result |
| --- | ---: |
| Focused engine and scoring unit tests | 2 files; 40/40 passed |
| Focused TT-01 browser regressions | 3/3 passed |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm test` | 16 files; 120/120 passed |
| `npm run test:e2e` | 40/40 passed |
| `npm run build` | Passed; 51 modules transformed |
| `E2E_PREVIEW=1 npm run test:e2e` | 40/40 passed |
| 120,000-character exact-prefix performance regression | Passed as part of `npm test` |

The source, unit tests, and browser regression were the only application-related files changed for this authorized correction; no passage, storage, backup, or historical-result files were modified. The initial independent-review fail status for TT-01 is superseded by these passing correction results. TT-05 remains partial until its original 213-event fixture and expected output are supplied. **Current recommendation: TT-01 is corrected and verified; retain the existing TT-05 limitation and do not claim complete TT-05 closure.**

## Phase 5H Supplementary Independent Local Acceptance Audit — 22 December 2026

### Scope and outcome

This supplementary pass preserved the initial working tree and ran the named local checks. It did **not** complete the requested candidate acceptance audit. Overall verdict: **INSUFFICIENT EVIDENCE**; no readiness score is assigned. This is not production acceptance.

Initial Git baseline: branch `phase5h-scoring-integrity`, HEAD `5bb731043a632e3005bfe17ec9a9568a387313e6`, origin `https://github.com/YeswanthArasavalli/typing_trainer.git`. Existing uncommitted Phase 5H changes were present in 11 tracked source/test files, along with pre-existing untracked QA evidence and this closure report. No application files, tests, configuration, passage content, storage, or records were intentionally edited. The requested `qa/phase5h-supplementary-evidence/` folder was not populated because browser runs did not complete.

Source inspection found IndexedDB database `ap-typing-trainer`, schema version 3, stores `sessions`, `exams`, `customPassages`, and `planCompletions`; settings key `ap-typing-settings-v1`; active exam key `typing-active-exam-v1`. This is not an executed migration or compatibility test. The existing inventory JSON reports 350 passages (50 Phase 1, 30 Phase 2, 270 Phase 5), but rendered inventory/filter coverage was not independently completed.

### Findings

| Area | Status | Evidence / limitation |
|---|---|---|
| Repository identity and baseline | PASS | Branch, HEAD, remote, and initial working tree captured. |
| Passage inventory/content | PARTIAL | Existing inventory and quality reports inspected; rendered all-category/difficulty/search verification not performed. |
| Highlight controls | PARTIAL | Source defines individual feedback settings; Settings UI and mode-specific persistence were not exercised in this pass. |
| Typing/session/planner/scoring/Unicode/responsive journeys | PARTIAL | Playwright development run reached the first four cases, then was interrupted. Existing evidence in earlier report sections is prior-run evidence. |
| Storage/offline/backup compatibility | NOT EXECUTED | Keys/schema inspected only; synthetic browser persistence/offline/backup checks not completed. |
| `attachments.` → `attache` | PENDING REPRODUCTION | Exact source/reference text and expected outcome were not supplied; no algorithmic conclusion was inferred. |

### Checks

| Command | Result |
|---|---|
| `npm run lint` | PASS, exit 0 |
| `npm run typecheck` | PASS, exit 0 |
| `npm test` | NOT EXECUTED TO COMPLETION; interrupted while Vitest was starting |
| `npm run build` | PASS, exit 0; 51 modules transformed |
| `npm run test:e2e` | NOT EXECUTED TO COMPLETION |
| `E2E_PREVIEW=1 npm run test:e2e` | NOT EXECUTED TO COMPLETION |

The two Playwright commands were launched simultaneously despite both using port 4173 per `playwright.config.ts`. Initial tests reported failures while the servers competed for that port. Later cases passed, but both runs were interrupted; neither is a valid suite result. Run them sequentially before relying on them. No screenshots from these incomplete runs are accepted as audit evidence.

| ID | Finding | Expected | Actual | Severity | Status | Evidence | Required action |
|---|---|---|---|---|---|---|---|
| AUD-01 | E2E audit runs conflicted | Sequential isolated development and preview runs | Shared port 4173; runs interrupted | High | NOT EXECUTED | Playwright logs/config | Rerun sequentially and capture synthetic evidence |
| AUD-02 | Rendered passage coverage incomplete | Verify 350 records, unique IDs, filters, selected text, and representative content | Existing inventory report/source only | Medium | PARTIAL | `qa/passage-inventory.json`; `src/passages.ts` | Complete rendered checks |
| AUD-03 | Storage/offline compatibility unverified | Synthetic persistence, interruption, duplicate, backup and offline checks | Source schema inspection only | Medium | NOT EXECUTED | `src/storage.ts` | Execute isolated browser checks |
| AUD-04 | `attachments.` observation lacks fixture | Compare exact reference, answer, and expected classification | Source text and expected result unavailable | Medium | PENDING REPRODUCTION | Audit request | Provide fixture, then reproduce |

### Recommendation

**Insufficient evidence.** Existing Phase 5H closure evidence remains scoped to the checks already documented, but this supplementary pass did not finish the requested acceptance audit. No fixes, commits, pushes, PRs, merges, or deployment were made.

## Continuation and completion — 22 December 2026

This section supersedes the prior supplementary audit's conclusion that the required commands and screenshots were incomplete. The earlier interrupted runs remain recorded above as historical execution failures; results below are from fresh, strictly sequential runs.

### Baseline and execution

Before testing, branch was `phase5h-scoring-integrity`, HEAD was `5bb731043a632e3005bfe17ec9a9568a387313e6`, and origin was `https://github.com/YeswanthArasavalli/typing_trainer.git`. Existing Phase 5H changes were preserved. Port 4173 was confirmed free before each Playwright suite. The suite config ran one worker and isolated contexts. The development suite fully exited before the build began; the preview suite fully exited before any other browser checks. No source, test, or configuration files were changed by this continuation.

| Command | Exit | Result |
|---|---:|---|
| `npm test` | 0 | 16 files passed; 120 tests passed |
| `npm run test:e2e` | 0 | 40/40 passed; development server; 2.4 minutes |
| `npm run build` | 0 | 51 modules transformed; production build succeeded |
| `$env:E2E_PREVIEW='1'; npm run test:e2e` | 0 | 40/40 passed against production preview; 1.4 minutes |
| `npm run lint` | not rerun | No source or test files changed since the previous audit, where it exited 0 |
| `npm run typecheck` | not rerun | No source or test files changed since the previous audit, where it exited 0 |

### Newly completed browser verification

Fresh isolated browser runs passed the existing application suite assertions for dashboard/practice/result/history persistence; settings and narrow viewport; timed pause/resume/manual finish; examination restrictions, result snapshots and reload; custom passage and study-plan completion; mocked AI preview; offline reload with saved custom passage/history/backup export; mobile analytics and passage management; keyboard input and responsive exam layout; saved historical snapshots; examination interruption and recovery; all-feedback-off behavior; scoring profiles; ASCII deletion accounting; emoji and Unicode grapheme deletion including combining and multi-code-point fixtures; manual and timer partial-word classification; rendered Unicode symbols and missing markers; multi-page storage ownership and duplicate prevention; saved examination history; long-answer integrity; endurance recovery; inserted/repeated whitespace alignment; and hidden printed-reference behavior.

No confirmed product defect was produced by these completed assertions. The development and preview suites are test-suite evidence, not a complete human editorial audit or proof of every interaction listed in the original request.

The built-in evidence test captured new preview-run screenshots. Copies made directly from those current-run files are in `qa/phase5h-supplementary-evidence/`:

- `preview-01-dashboard.png`
- `preview-02-expert-passage-preview.png`
- `preview-03-active-typing.png`
- `preview-04-completed-result.png`
- `preview-05-practice-history.png`

### Acceptance matrix and remaining limits

| Area | Status | Result / boundary |
|---|---|---|
| Inventory count and source composition | PARTIAL | Existing inventory report records 350 total: 50 original Phase 1, 30 preserved Phase 2, 270 added Phase 5. Browser suite exercises passage filtering and preview, but does not independently enumerate all 350 rendered records, assert unique IDs in-browser, or report actual rendered category/difficulty counts. |
| Search, filters, selection, long passages | PARTIAL | Existing suite verifies category/difficulty filtering, passage preview/start and exact long-answer prefix integrity. Full search coverage and every category/difficulty combination were not tested. |
| Highlight/cursor behavior | PARTIAL | Suite verifies editable input, feedback controls, all-feedback-off behavior, Unicode scoring, keyboard and selection-related regressions. It does not establish every character state, middle-of-text selection replacement, or long-passage scroll synchronization in every mode. |
| Session lifecycle | PASS for covered cases | Timed manual finish, timer expiry, examination interruption/reload, endurance recovery and duplicate prevention passed. No real-duration boundary or browser-close trial was performed; synthetic/accelerated coverage is not a full-duration endurance claim. |
| Study planner | PARTIAL | Synthetic custom passage/plan completion flow passed. The suite does not establish every requested linked practice/exam task association, interrupted/incomplete-task rule, and manual completion combination. |
| Unicode and scoring | PASS for covered regressions | Rendered symbols/missing markers, 92/100 custom ASCII deletion case, emoji grapheme deletion, combining/multi-code-point fixture, Backspace accounting, partial final words, prior attempt and synthetic alignment browser cases passed. Unit suite also passed 120/120. |
| Persistence/backup/offline | PASS for covered synthetic cases | Settings/history reload, active examination recovery, duplicate prevention, offline reload, backup export and merge round-trip passed in isolated synthetic contexts. No genuine data was accessed. |
| TT-05 original 213-event fixture | NOT EXECUTED | Original reference/answer and expected output unavailable; prior limitation stands. |
| `attachments.` → `attache` production observation | PENDING REPRODUCTION | Exact source and answer remain unavailable. No classification or algorithm change inferred. |
| Other screens/content editorial quality | PARTIAL | Automated suite covers several major routes and Unicode result UI; it is not an exhaustive visual inspection of all 17 named screens or a full passage-by-passage editorial review. |

### Final recommendation

**Ready with documented limitations** for owner acceptance of the tested local Phase 5H regressions, with the explicit limits above. This is not production acceptance. No fixes, commits, pushes, PRs, merges, or deployments were made. Stop here for owner review.
