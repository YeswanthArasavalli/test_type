# Phase 5I Implementation Report

## Stage 0 — Baseline and reproduction

**Status:** Complete. No application, test, or configuration file was edited during this stage.

### Repository identity

- Repository directory: `F:\Lappy\D Drive\Projects\Typing Trainer`
- Verified remote: `https://github.com/YeswanthArasavalli/typing_trainer.git`
- Starting branch: `phase5h-scoring-integrity`
- Starting HEAD: `b845c64c97d2ddddead4c38d47bb2c2669a78295`
- Expected Phase 5H baseline: `b845c64c97d2ddddead4c38d47bb2c2669a78295` — exact match.
- Starting tracked working tree: clean.
- Starting untracked user material: `qa/phase5i-independent-real-user-audit.md` and `qa/evidence/phase5i-independent-audit/`. Preserved without modification.
- Authorized local branch created after baseline verification: `phase5i-scoring-integrity`.
- No commit, push, pull request, merge, or deployment was performed.

### Audit and evidence reviewed

Read the complete independent audit and its supporting JSON, browser-driving scripts, and screenshots for the TT-01 result, partial-word result, mobile dashboard, empty examination, printed examination, passage library, and isolation checks. The reported results and screenshots agree with the supplied evidence. The evidence uses synthetic data and fresh browser contexts.

### Fresh browser reproduction

Used Playwright Chromium against a local Vite server at `http://127.0.0.1:4180/`. Each scenario used a fresh browser context and synthetic records.

| Finding | Reproduced result | Expected evidence |
|---|---|---|
| D-01 Backspace record | Typed `X`, Backspace, `A`; saved record had `metrics.backspaceActions = 0`, `editing.backspaceActions = 1`, Backspace deduction `1`, and final score `92`. | Saved top-level and nested representations agree with the one observed Backspace, while score remains 92. |
| D-02 partial final word | Reference `The reader’s check includes attachments.`; answer `The reader's check includes attache`. Saved analysis had `words = attachments. → attache (substitution)`, `incompleteWords = []`, one missing `m`, and four unattempted code points. | Explain the attempted text, any typed error, and the unattempted suffix without presenting the whole word as a completed substitution. The scoring treatment for this case needs owner approval. |
| D-03 mobile navigation | At 390 × 844, document width was 390 px, while navigation buttons continued through x=1536. | All navigation choices discoverable and reachable without scanning a wide horizontal strip. |
| Empty manual exam | Submitted a blank synthetic examination. IndexedDB saved one `{status:"completed", answer:"", mode:"exam", netWpm:0, accuracy:0}` record. | Empty attempt is distinguishable from a completed answer-bearing session and is treated consistently in history and aggregates. Product policy needs owner approval. |

No baseline reproduction screenshot was added to the user-provided audit evidence directory. The command output and saved-record values above are the reproduction evidence for Stage 0.

### Architecture and data-flow map

- **Typing and edit events:** `src/Phase2.tsx` handles `keydown`, `beforeinput`, and controlled textarea changes. It separately counts non-repeat Backspace/Delete keydowns in `editActionsRef` and sends observed before/after text edits to `src/engine.ts` for reconciliation.
- **Edit ledger and metrics:** `src/engine.ts` owns entry-event history, correction state, deletion accounting, final character metrics, and `calculateMetrics`. Its `Metrics.backspaceActions` comes from `ledger.editing.backspaceActions`; the examination event counter is not merged into that ledger.
- **Scoring and saved exam:** `src/Phase2.tsx` passes `editActionsRef.current.backspaceActions` directly to `scorePractice`, but saves the separate `calculateMetrics` result under `record.metrics` and the keydown count under `record.editing`. This is the D-01 root cause: two sources describe the same observed action count, and only one is used by scoring.
- **Practice persistence:** `src/App.tsx` uses a separate editing-action ref for score input and the saved nested editing object; metrics originate from the typing engine. `src/storage.ts` validates and persists both record families in IndexedDB without reconciling their similarly named fields.
- **History, analytics, dashboard, and backup:** `src/App.tsx` reads session/exam stores and unifies them via `src/analytics.ts`. History reads top-level metrics and saved status; analytics summaries use nested `editing.backspaceActions`. Dashboard aggregates unified records. `src/storage.ts` builds schema-version-1 backups and merges restore by record ID; no historical recalculation was found.
- **Mistake analysis and scoring:** `src/errorAnalysis.ts` aligns characters and tokens. Its incomplete-word check requires the entered final token to be a strict prefix (`expectedWord.startsWith(typedWord)`). `attache` is not a prefix of `attachments.` because of the entered `e` in place of `m`, so it falls through to a completed substitution even though four following expected code points were not attempted. `src/Phase2.tsx` renders `incompleteWords` if present and separately charges word substitutions/transpositions/capitalization through the current profile. Manual and timer completion call the same `finish` path.
- **Session lifecycle:** `src/Phase2.tsx` owns start, submit, timer expiry, active draft heartbeat, interruption/recovery, ownership lock, and finish-once guard. Normal `finish` currently creates `status: 'completed'` for every answer, including an empty string. Recovery creates interrupted or expired-during-recovery records. `src/storage.ts` persists exams keyed by ID, supporting duplicate suppression.
- **Dashboard and planner:** `src/Phase3.tsx` uses `aggregateAnalytics` and only marks a session completed when status is completed; thus the reproduced empty record is eligible for completed aggregates. Planner completion is separately recorded in `planCompletions`; visible actions call manual `onComplete`. No automatic linked-session completion contract was found.
- **Responsive navigation:** `src/App.tsx` renders a fixed list of navigation buttons. `src/App.css` makes the sidebar sticky and navigation scrollable at widths ≤760 px, but retains a one-row navigation layout with `overflow-y:auto`; the children extend horizontally beyond the viewport. No mobile compact-menu behavior exists.
- **Storage and compatibility:** `src/storage.ts` declares IndexedDB `ap-typing-trainer`, schema version 3, stores `sessions`, `exams`, `customPassages`, and `planCompletions`; settings and active exam drafts use `ap-typing-settings-v1` and `typing-active-exam-v1`. Backup format is `type-ap-backup`, schema version 1, with merge-by-ID restore. Existing records are returned without historical rewrite. Passage IDs/content are supplied by `src/passages.ts` and `src/phase5Passages.ts`; no passage changes are part of Stage 0.
- **Service worker:** `src/App.tsx` registers `/sw.js` with a build query, and `public/sw.js` caches the application shell and same-origin assets while excluding `/api/` requests. Offline cache/update behavior still requires isolated browser verification.

### Defect-to-source map and investigation status

| Scope | Source path(s) | Stage 0 finding |
|---|---|---|
| D-01 canonical Backspace count | `src/Phase2.tsx`, `src/engine.ts`, `src/storage.ts`, `src/analytics.ts`, `src/App.tsx` | Reproduced; independent keydown counter and ledger-derived metrics diverge. Practice uses a similar split. |
| D-02 incomplete final word | `src/errorAnalysis.ts`, `src/Phase2.tsx`, `src/scoring.ts` | Reproduced; prefix-only test rejects a partial token with an internal typo. Word-penalty semantics are not defined for this case. |
| D-03 mobile navigation | `src/App.tsx`, `src/App.css` | Reproduced; one-row nav exceeds viewport inside a horizontally overflowing container. |
| Empty attempts | `src/Phase2.tsx`, `src/storage.ts`, `src/App.tsx`, `src/analytics.ts`, `src/Phase3.tsx` | Reproduced; finish hardcodes completed and downstream completed aggregates accept it. Empty status semantics are unresolved. |
| Session lifecycle/recovery/duplicates/cross-tab | `src/Phase2.tsx`, `src/timer.ts`, `src/storage.ts`, `e2e/phase2.spec.ts`, `e2e/phase5f.spec.ts` | Source path mapped. Existing regressions cover some timer/recovery/ownership paths; comprehensive Phase 5I execution remains pending. |
| Dashboard/history reconciliation | `src/analytics.ts`, `src/Phase3.tsx`, `src/App.tsx`, `src/storage.ts` | Source path mapped. Empty records enter completed totals; other synthetic aggregate reconciliation remains pending. |
| Unicode and word limits | `src/engine.ts`, `src/alignment.ts`, `src/errorAnalysis.ts`, `src/Phase2.tsx`, `src/exam.ts` | Source path mapped; policy and full browser matrix remain pending. |
| Passage library compatibility | `src/passages.ts`, `src/phase5Passages.ts`, `src/passageAudit.ts`, `src/App.tsx` | Existing source has 350 built-in entries per audit. Rendered inventory/filter/selection reconciliation remains pending. No library edits made. |
| Training planner integration | `src/trainingPlan.ts`, `src/Phase3.tsx`, `src/storage.ts`, `src/App.tsx` | Completion is manual and stored separately. Exact linked-session automatic completion is not implemented; owner contract remains open. |
| Backup/historical compatibility | `src/storage.ts`, `src/exports.ts`, `src/App.tsx` | Schema and merge-by-ID behavior mapped. Synthetic round-trip verification remains pending. |

### Stage 0 conclusion

All four reported behavioral concerns reproduced locally. D-01, D-02, D-03, and empty-attempt root causes are identified above. No unrelated defect is inferred from source inspection alone. D-01 can be corrected without changing scoring policy. D-02 scoring and empty-attempt classification require owner policy decisions before changing persisted semantics. Remaining workflows are not yet accepted or marked passed.

## Stage 1 — D-01 canonical Backspace metrics

**Status:** Implemented and verified locally.

### Root cause and correction

`Phase2` used a keydown ref for the scoring deduction and nested `editing.backspaceActions`, while `calculateMetrics` read a separate content-edit ledger count for `metrics.backspaceActions`. Practice had the same split. The finalization path now writes the observed action count into the final ledger once, then derives the saved metric, nested summary, and score input from that canonical final ledger. Deleted-character accounting remains independent of action count. Historical records are not read-modify-written.

### Before and after

- Before: TT-01 answer `A`; `metrics.backspaceActions = 0`, `editing.backspaceActions = 1`, Backspace deduction `1`, score `92`.
- After: the same TT-01 keyboard workflow still scores `92`; the new persistence regression asserts both saved fields equal `1`.
- Practice finalization applies the same canonical ledger path and has a persistence regression asserting top-level and nested counts both equal `1`.

The scoring formula and its definitions were not changed. No storage schema or passage data was changed.

### Verification

| Check | Result |
|---|---|
| `npm test -- src/engine.test.ts` | PASS — 1 file, 27 tests |
| `npm run test:e2e -- e2e/phase5f.spec.ts --grep "custom scoring charges a Backspace deletion exactly once"` | PASS — browser UI, 92/100, IndexedDB fields `{metrics:1, editing:1}` |
| `npm run test:e2e -- e2e/phase5f.spec.ts --grep "saved practice metrics and edit summary share the observed Backspace count"` | PASS — browser UI and IndexedDB fields `{metrics:1, editing:1}` |
| `npm run typecheck` | PASS after correcting the optional metrics type at the score call site |

These focused checks verify normal deletion in exam and practice. Browser regressions also verify no-op Backspace with an empty input, repeated and middle-text deletion, selected-text deletion, replacement, Unicode graphemes, sequential/corrected whitespace, invalid-symbol accounting, repeat handling, recovery, and cross-tab ownership. A no-op keydown increments the action count while deleted graphemes remain a separate ledger field.

## Stage 2 — D-02 incomplete final word

**Status:** Implemented and verified locally with the approved policy: an unfinished final word is labeled incomplete, its typed text and unattempted suffix are displayed separately, and it receives no completed-word substitution penalty. Existing character and entry-event scoring remains active.

The analyzer now checks whether the final typed token contains any attempted code points beyond its aligned position in the expected final token. This includes a typo inside the typed portion: `attachments.` / `attache` is reported as expected word `attachments.`, typed `attache`, and unattempted suffix `nts.`. If the user enters a delimiter after the token, it remains a completed substitution and keeps normal word scoring. The result screen uses the same analysis for manual submission and timer expiry.

| Check | Result |
|---|---|
| `npm test -- src/errorAnalysis.test.ts` | PASS — 15 tests, including the exact typo-plus-unattempted-suffix case, one/two/half/almost-complete prefixes, and completed mistyped words followed by a space or later word |
| Playwright D-02 manual and timer scenarios | PASS — visible `typed attache / not typed nts.`, no substitution row, 100/100 under a custom five-mark word penalty |

## Stage 3 — empty attempts and completed totals

**Status:** Implemented and verified locally with the approved policy: a blank manual submission or expiry before any entry event saves `status: "empty"`. Empty attempts remain visible in history and analytics record counts, show unavailable WPM/accuracy, and are excluded from completed totals, completed-performance averages, best WPM, final-accuracy comparisons, and weakness signals.

Expired recovery uses the same classification: no entry events is empty; an answer with entry events remains completed. Interrupted attempts remain separately classified. At initial implementation, IndexedDB remained at version 3 and backup schema 1. The compatibility closure below supersedes this: IndexedDB is now version 4 and new exports use backup schema 2 with a Phase 5I minimum reader version. Schema-1 Phase 5H backups remain importable.

| Check | Result |
|---|---|
| `npm test -- src/analytics.test.ts` | PASS — 7 tests; empty visible as a record, excluded from completed performance, filterable by status |
| Playwright empty manual + timer test | PASS — two separate empty records, zero completed records, visible History status and N/A metrics |
| Playwright empty backup merge test | PASS — exported backup status remains `empty` after isolated-context merge restore |

## Stage 4 — lifecycle, history, analytics, and compatibility

**Status:** Verified through the full unit and browser suites. Existing records are not recalculated or migrated. Browser coverage passed active timer expiry, early/manual completion, interruption, reload recovery without duplicate terminal records, cross-tab owner lock, endurance pause/resume/recovery, result snapshots, filtered history, summary analytics, CSV and backup export, and offline reload with a saved passage. The offline test exercises the registered service worker and cached app shell in a fresh context.

The training planner currently records completion through its explicit **Mark complete** action in the separate `planCompletions` store. No product contract or existing linked-session behavior connects exam/practice completion to a plan item automatically. The audit therefore verifies existing manual completion, dismiss/restore behavior, and persistence; it does not invent automatic completion semantics.

Passage compatibility remains intact: the source inventory test asserts 350 unique built-in passages and their approved length distribution; existing passage/filter tests and the full browser suite passed. No built-in passage content or IDs were changed.

## Stage 5 — D-03 responsive navigation

**Status:** Implemented and verified locally. At widths up to 760 px, the full sidebar navigation is replaced by an accessible Menu toggle; opening it shows a bounded two-column set of wrapped choices. `aria-expanded`, `aria-controls`, current-page state, Escape, and menu close after selection are covered. The document minimum width is now 320 px.

The Playwright navigation regression checked viewport geometry and navigation interaction at 320×700, 360×800, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1366×768, and 1920×1080. A screenshot was saved for each viewport under `qa/evidence/phase5i-mobile-navigation/`. The 320 px case checks keyboard Enter and Escape; the 390 px case checks navigation selection and close behavior.

## Stage 6 — passage, Unicode, and scoring regressions

**Status:** Verified. Existing source and browser tests passed the 350-passage inventory and filters, exact long-answer rendering, Unicode punctuation and arrows, combining/grapheme Backspace fixtures, word limits, scoring-profile behavior, and persisted edit-event categories. D-01 exam and practice regressions verify the canonical metric, nested edit summary, and score all use the observed Backspace action count.

## Stage 7 — full acceptance run

Commands run sequentially where browser state or the preview server is shared:

| Command | Result |
|---|---|
| `npm test` | PASS — 16 files, 129 tests |
| `npm run lint` | PASS — `oxlint src` |
| `npm run typecheck` | PASS — `tsc -b --pretty false` |
| `npm run test:e2e` | PASS — 47 tests against Vite development server, one worker |
| `npm run build` | PASS — production bundle built successfully |
| `$env:E2E_PREVIEW='1'; npm run test:e2e` | PASS — 47 tests against Vite production preview, one worker |

Focused unit and browser runs for D-01, D-02, empty attempts, backup restore, and responsive navigation also passed during implementation. The full browser suites used Playwright isolated test contexts and synthetic local records; no user data was imported or inspected.

## Stage 8 — local closeout

No passage edits, deployment, commit, push, PR, or merge occurred. The later compatibility closure intentionally bumps IndexedDB and backup schema versions as documented below. The supplied audit and original evidence remain unchanged. New navigation screenshots are review evidence. `dist`, Playwright output, and other ignored generated artifacts remain local.

## Final Git status

Current branch is `phase5i-scoring-integrity` at `b845c64c97d2ddddead4c38d47bb2c2669a78295`; no commit was created. Tracked implementation and regression changes include the Phase 5I engine, scoring, history, storage, analytics, and UI files, plus `e2e/app.spec.ts`, `e2e/phase2.spec.ts`, `e2e/phase3.spec.ts`, and `e2e/phase5f.spec.ts`. Untracked review material includes `qa/phase5i-implementation-report.md`, `qa/phase5i-compatibility-investigation.md`, `qa/phase5i-compatibility-closure.md`, `qa/phase5i-independent-real-user-audit.md`, and the existing synthetic audit/mobile evidence directories. No commit, push, pull request, merge, or deployment was performed.

## Stage 9 — compatibility closure

**Status:** Implemented locally and verified. This section supersedes the earlier Stage 3 storage-version statement and the initial Stage 7 test counts.

- IndexedDB is version 4. Its upgrade creates only missing stores and does not rewrite, clear, or delete existing v3 stores or records. Phase 5H v3 data remains readable in Phase 5I. Once opened by Phase 5I, rollback to the Phase 5H v3 application is unsupported; use a compatible Phase 5I-or-newer build and a backup.
- New backup exports use schema version 2 and `minimumAppVersion: "Phase 5I"`. Phase 5I continues to accept Phase 5H schema-1 backups, infers their minimum version as Phase 5H, and shows a compatibility note. Schema 2 with a missing, unknown, or unsupported minimum version is rejected before settings or records are changed. Unsupported schema versions are likewise rejected before mutation.
- Newer readers preserve any structurally valid non-empty status string. History shows unknown statuses as unsupported with unavailable performance values; analytics excludes them from completed/interrupted aggregates and exposes an unsupported-status filter/count. Empty, completed, and interrupted remain distinct.
- Added verification covers v3-to-v4 historical record preservation, Phase 5H backup import, Phase 5I schema-2 export/restore, empty-attempt restoration, and incompatible version rejection preserving existing records/settings. The missing `16-practice-result.png` reference is documented as unavailable in the audit index; no evidence file was created or renamed.

### Final sequential verification

All commands ran in order. Browser runs and the production build ran from a temporary isolated copy; the existing local development server at `http://127.0.0.1:4173/` served the development E2E suite. QA evidence in the repository was preserved.

| Command | Result | Exit code |
|---|---|---:|
| `npm run lint` | PASS — oxlint completed without findings | 0 |
| `npm run typecheck` | PASS — TypeScript project build | 0 |
| `npm test` | PASS — 16 files, 129 tests | 0 |
| `npm run test:e2e` | PASS — 47 development E2E tests, one worker | 0 |
| `npm run build` | PASS — production bundle built | 0 |
| `$env:E2E_PREVIEW='1'; npm run test:e2e` | PASS — 47 production-preview E2E tests, one worker | 0 |
| `git diff --check` | PASS — no whitespace errors | 0 |

No genuine candidate data, production records, production settings, or production files were accessed or changed. No commit, push, PR, merge, or deployment was performed. Local implementation is ready for owner review.