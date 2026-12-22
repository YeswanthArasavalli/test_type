# Phase 5I — Independent Real-User Functional Audit

**Audit date:** 2026-12-22 (Asia/Kolkata)<br>
**Audit target:** Local development application, with read-only production comparison<br>
**Implementation changes:** None. Only this report and synthetic QA evidence were added.

## A. Executive summary

**Verdict: NOT ACCEPTED**<br>
**Readiness: 5/10**<br>
**Scenarios:** 26 listed — 8 passed, 2 failed, 4 partial, 12 not tested.<br>
**Confirmed defects:** 3 (0 Critical, 0 High, 3 Medium).<br>
**Release recommendation:** Hold acceptance until the saved edit-action ledger agrees across record fields and partial-word analysis has a defined, verified scoring treatment. Mobile navigation also needs a usable small-screen path.

The central TT-01 scoring example passed in the UI and saved record: typing `X`, Backspace, then `A` under the specified custom entry-event profile produced 92/100. The saved record still contradicts itself: its top-level `metrics.backspaceActions` is 0, while `editing.backspaceActions` is 1 and the score deducts 1 mark for Backspace. The mismatch reproduced in practice and examination workflows.

A manually submitted partial word was shown as a full word substitution (`attachments. → attache`) while character analysis showed one missing character. The rest of the untyped passage suffix was not separately explained. Mobile navigation at 390 px requires horizontal scrolling to reach later navigation controls.

Coverage is deliberately bounded. Timed expiry, recovery, endurance, accuracy interruption classification, backup restore, word limits, and several other required workflows remain untested. They are not treated as passing.

## B. Environment and release identity

| Item | Observed |
|---|---|
| Repository | `F:\Lappy\D Drive\Projects\Typing Trainer` |
| Branch | `phase5h-scoring-integrity` |
| HEAD | `b845c64c97d2ddddead4c38d47bb2c2669a78295` |
| Initial working tree | Clean; branch was ahead of `origin/main` by one commit |
| Local URL | `http://127.0.0.1:5173/` |
| Package version | `0.0.0` (`package.json`) |
| Local dev server | Vite 8.4.4; a stale Vite lock referenced PID 20608 with no listener. Started a separate server using `--bypass-lock`; did not stop the existing process. |
| Browser | Playwright Chromium 161.0.8219.4, headless, fresh contexts |
| Desktop viewport | 1440 × 1000 |
| Mobile viewport | 390 × 844, mobile emulation and touch enabled |
| Application version/build identity | No commit/build identifier exposed in the UI. Local source HEAD is known; runtime UI does not prove the deployed artifact was built from it. |
| Production | `https://typing-trainer-blush.vercel.app/` returned HTTP 200. Fresh-context title and empty dashboard matched local. No production records were created. Exact production source commit/deployment metadata could not be established. |

**Isolation evidence:** Two new Chromium contexts began with empty Local Storage and the same origin database declaration (`ap-typing-trainer`, version 3). A synthetic passage was saved through the UI in context A; its `customPassages` store count became 1 while context B remained 0, and B’s visible search did not show the sentinel. The initial database exposed `customPassages`, `exams`, `planCompletions`, and `sessions`. No genuine candidate profile or data was used.

Evidence: [initial dashboard](evidence/phase5i-independent-audit/01-dashboard-initial.png), [context A](evidence/phase5i-independent-audit/37-isolation-context-a.png), [context B](evidence/phase5i-independent-audit/38-isolation-context-b.png), [production dashboard](evidence/phase5i-independent-audit/33-production-read-only-dashboard.png).

## C. Functional acceptance matrix

| # | Module / scenario | Status | Fresh evidence and outcome |
|---:|---|---|---|
| 1 | Fresh browser context and synthetic storage separation | PASS | Context A mutation was not visible in B; see isolation screenshots above. |
| 2 | Empty dashboard baseline | PASS | Correctly showed zero sessions, no WPM/accuracy aggregates, and insufficient historical entry data. |
| 3 | Passage inventory count and category controls | PASS | Rendered library had 350 Preview controls. Visible category list: General English, Legal English, Court Proceedings, Judgments and Orders, Government Administration, Official Correspondence, Statutory and Constitutional, Technical and Financial. |
| 4 | Combined passage filters | PASS | Legal English + Expert + Long returned 4 rendered passage previews. |
| 5 | Custom passage save and preview | PASS | A synthetic passage saved in context A appeared in its UI search and preview; saved text displayed intact. |
| 6 | Real typing and live counters | PASS | A 43-character keyboard entry updated current characters and event/correct/incorrect counters. The screen distinguished historical from final-answer accuracy. |
| 7 | Corrected mistake and saved practice result | PARTIAL | A full 206-character passage with one wrong key, one Backspace, and a correct replacement completed and saved. Final answer was exact; historical accuracy was 99.5%; corrected mistakes 1. Storage action-count mismatch remains (D-01). |
| 8 | TT-01 scoring calculation | PARTIAL | Custom entry-event profile produced the independently expected 92/100. Score fields reconciled, but top-level action count did not (D-01). |
| 9 | Partial-word analysis | FAIL | Synthetic `The reader’s check includes attachments.` submitted as `The reader’s check includes attache`; result showed a word substitution and only one missing-character row (D-02). |
| 10 | Printed Paper Examination reference hiding | PASS | During active printed mode, the reference phrase was absent from `innerText`, `textContent`, and rendered DOM HTML; no reference node was present in the tested page DOM. |
| 11 | Empty early examination submission and history status | PARTIAL | With no keys typed, Submit saved one exam record and Practice History labelled it “Examination · Completed”, 0 WPM, 0% accuracy. Whether zero-input submission should count as completed is an unresolved product rule. |
| 12 | Mobile navigation at 390 × 844 | FAIL | Document width stayed 390 px, but navigation button positions extended beyond x=1500. Later items require horizontal scrolling; see D-03. |
| 13 | Local/production comparison | PARTIAL | Both fresh contexts showed the same title and blank dashboard. Exact build/commit parity is unavailable from the UI and deployment metadata was not exposed in the check. |
| 14 | Console/runtime errors on sampled flows | PASS | No browser console errors or page errors observed in the sampled dashboard, typing, exam, filter, and custom-passage runs. |
| 15 | Timed tests: expiry, duplicate submit, refresh/recovery | NOT TESTED | No expiry or reload workflow was run. |
| 16 | Examination: interruption, recovery, multi-tab | NOT TESTED | No recovery or cross-tab workflow was run. |
| 17 | Accuracy Practice completion/interruption classification | NOT TESTED | No Accuracy Practice attempt was completed or interrupted. |
| 18 | Three-word limit and silent cutoff behavior | NOT TESTED | No synthetic word limit was configured. |
| 19 | Endurance pause/resume and measured durations | NOT TESTED | Not exercised. |
| 20 | Settings persistence after reload | NOT TESTED | Visible defaults were inspected; no setting was changed or reloaded. |
| 21 | Backup export/import and invalid backup | NOT TESTED | Not exercised. |
| 22 | Training planner linked task completion | NOT TESTED | Planner UI was inspected; no linked task was run. |
| 23 | Targeted drill weakness accuracy | NOT TESTED | A general drill screen was observed; no evidence-bearing weakness profile existed. |
| 24 | Full Unicode equivalence policy | NOT TESTED | Curly apostrophe was typed in an exact-match case; normalization, combining marks, emoji, and other punctuation were not tested. |
| 25 | Long-passage typing, selection editing, shortcuts, scrolling | NOT TESTED | Long passages appeared in the library, but were not typed through to completion. |
| 26 | Mobile typing, results, settings | NOT TESTED | Dashboard and practice setup only; no mobile result or active mobile typing was completed. |

## D. Confirmed defect register

### D-01 — Saved Backspace action count conflicts with edit ledger

- **Severity:** Medium
- **Module:** Session persistence, examination scoring/history analytics
- **Frequency:** Reproduced in one practice record and four examination records across multiple fresh contexts (5 observations).
- **Reproduction:** In a fresh context, start practice or a custom examination, type a wrong character, use Backspace, then type the correct character. Submit and inspect the visible result and saved IndexedDB record.
- **Expected:** `metrics.backspaceActions` equals `editing.backspaceActions` and the count used for the score.
- **Actual:** Practice UI and nested edit record showed one Backspace; examination result showed one Backspace deduction, but saved `metrics.backspaceActions` was 0 while `editing.backspaceActions` was 1. For TT-01, the deduction still correctly contributed 1 mark.
- **Candidate impact:** The record cannot be independently reconciled from its top-level metrics. Any dashboard, history, or export consumer that reads the top-level field may undercount Backspace actions, and historical audit evidence is internally contradictory.
- **Recommendation:** Persist one canonical action count and derive every displayed/exported field and score detail from it. Add a consistency guard for saved records.
- **Evidence:** [TT-01 result](evidence/phase5i-independent-audit/26-tt01-result.png), [IndexedDB ledger excerpt](evidence/phase5i-independent-audit/tt01-indexeddb-ledger.json). The supplied audit report referenced `16-practice-result.png`, but that file is absent from the evidence directory; no substitute was identified.

### D-02 — Incomplete final word is presented as a completed word substitution

- **Severity:** Medium
- **Module:** Mistake analysis and word-based scoring semantics
- **Frequency:** Reproduced once in one synthetic partial-word scenario; additional lengths and timer expiry were not tested.
- **Reproduction:** Save a synthetic passage `The reader’s check includes attachments.` through Custom Passages, start practice from its preview, type `The reader’s check includes attache`, then manually finish.
- **Expected:** Clearly distinguish the attempted prefix from the unattempted suffix; do not imply all untyped suffix characters were typed incorrectly. Word analysis should identify an incomplete word when it is an incomplete word.
- **Actual:** Character analysis showed `m → ∅ (missing)` and word analysis showed `attachments. → attache (substitution)`. Result accuracy was 97.2%, but the result did not explain how the untyped remainder of the passage and incomplete word were reconciled. The normal practice profile had no penalties, so a penalty effect was not established.
- **Candidate impact:** A candidate reviewing the result may interpret a partial word as a full substitution. A profile with word penalties could produce misleading deductions; that branch remains unverified.
- **Recommendation:** Define and display incomplete-word semantics separately from completed substitutions and omitted words; verify word-penalty calculations for partial endings and timer expiry.
- **Evidence:** [partial word while typing](evidence/phase5i-independent-audit/28-partial-word-active.png), [partial-word result](evidence/phase5i-independent-audit/29-partial-word-result.png).

### D-03 — Small-screen navigation requires horizontal scrolling

- **Severity:** Medium
- **Module:** Mobile navigation
- **Frequency:** Observed at 390 × 844 on dashboard and practice setup.
- **Reproduction:** Open the local app at 390 px viewport width and inspect the top navigation. The visible first row ends around the first few sections; measured button positions continue beyond x=1500.
- **Expected:** Navigation destinations remain discoverable and operable on a mobile viewport without scanning a wide horizontal strip.
- **Actual:** The document itself did not overflow, but the navigation container extended beyond the viewport and required horizontal scrolling to reach later destinations such as Settings and History.
- **Candidate impact:** Candidates may miss less-visible practice, history, or settings areas on mobile.
- **Recommendation:** Provide a compact menu or wrapped navigation that exposes destinations without a long horizontal strip.
- **Evidence:** [mobile dashboard](evidence/phase5i-independent-audit/31-mobile-dashboard.png), [mobile practice setup](evidence/phase5i-independent-audit/32-mobile-practice-setup.png).

## E. Scoring verification

The actual setup UI showed these practice-only profiles:

- **Standard:** Backspace −1, mistake −0.5, invalid key −1.
- **Competitive:** Backspace −2, mistake −1, invalid key −2.
- **Extreme:** Backspace −5, mistake −2, invalid key −3.
- **Custom:** maximum marks, basis, and separate character/word/corrected-mistake/Backspace/typing-mistake/invalid-key/deleted-character/omitted-word/extra-word penalties.

Only the TT-01 custom profile was independently executed end-to-end; the named Standard, Competitive, and Extreme profiles were not submitted in separate runs.

**TT-01 setup:** Maximum 100; character penalty 0; incorrect-word penalty 0; corrected mistake 2; Backspace action 1; typing mistake 1; invalid key 0; deleted character 4; omitted/extra word 0; entry-event basis; zero floor enabled.

**Actual keyboard actions:** `X`, Backspace, `A`. Backspace was explicitly enabled in the isolated exam setup.

**Independent arithmetic:** 100 − (1 typing mistake × 1) − (1 corrected mistake × 2) − (1 Backspace × 1) − (1 deleted character × 4) = **92/100**.

**Observed:** 92/100 in the result and saved score object. Historical entry accuracy was 50% across the two entry events; final answer was `A`, with 100% final character accuracy and zero remaining mistakes. Thus the scoring formula passed this particular case, while its persisted top-level Backspace metric failed reconciliation under D-01.

Evidence: [setup](evidence/phase5i-independent-audit/24-tt01-config.png), [active keystrokes](evidence/phase5i-independent-audit/25-tt01-active.png), [result](evidence/phase5i-independent-audit/26-tt01-result.png), [saved ledger fields](evidence/phase5i-independent-audit/tt01-indexeddb-ledger.json).

## F. Session and persistence verification

- A corrected full practice passage saved a synthetic record with the correct passage snapshot, final answer, event counts, scoring profile, and result data.
- TT-01 created one completed examination record. The UI score matched the score object. The top-level and nested Backspace counts did not match.
- A blank early examination submission saved a completed examination record and appeared in Practice History as completed with 0 WPM / 0% accuracy. Product policy for zero-input attempts is unresolved.
- The initial dashboard correctly represented an empty store. Post-submit dashboard aggregate reconciliation for the synthetic attempts was not completed.
- Duplicate submission, timer expiry, interrupted-session persistence, reload recovery, and multiple-tab behavior remain unverified.

## G. Candidate usability findings

Desktop interactions sampled at 1440 × 1000 showed usable sidebar navigation, passage setup, exam setup, and keyboard input. Active practice exposed live current-character, error, correction, and accuracy indicators. Printed mode removed the reference from visible text and from the tested DOM, which passed this check.

At 390 × 844, dashboard cards fit the viewport without document-level horizontal overflow. The navigation strip still extends far beyond the visible width and requires horizontal scrolling. Mobile active typing, keyboard obstruction, result readability, and settings were not tested.

The local UI explicitly stated that presets are practice modes and not verified AP High Court configurations. No official exam rule or standard was inferred.

## H. Evidence index

All evidence is synthetic and resides in [`qa/evidence/phase5i-independent-audit/`](evidence/phase5i-independent-audit/).

| Evidence | Artifact |
|---|---|
| Initial dashboard | [01-dashboard-initial.png](evidence/phase5i-independent-audit/01-dashboard-initial.png) |
| Rendered passage library | [02-passage-library.png](evidence/phase5i-independent-audit/02-passage-library.png) |
| Active practice, empty and mid-typing | [13-practice-active-empty.png](evidence/phase5i-independent-audit/13-practice-active-empty.png), [14-practice-mid-typing.png](evidence/phase5i-independent-audit/14-practice-mid-typing.png) |
| Practice result and persistence | Unavailable: `16-practice-result.png` is referenced in the supplied report but absent from the evidence directory. No screenshot was created or substituted. |
| TT-01 setup, active, result, storage | [24-tt01-config.png](evidence/phase5i-independent-audit/24-tt01-config.png), [25-tt01-active.png](evidence/phase5i-independent-audit/25-tt01-active.png), [26-tt01-result.png](evidence/phase5i-independent-audit/26-tt01-result.png), [tt01-indexeddb-ledger.json](evidence/phase5i-independent-audit/tt01-indexeddb-ledger.json) |
| Partial-word result | [27-synthetic-custom-passage.png](evidence/phase5i-independent-audit/27-synthetic-custom-passage.png), [28-partial-word-active.png](evidence/phase5i-independent-audit/28-partial-word-active.png), [29-partial-word-result.png](evidence/phase5i-independent-audit/29-partial-word-result.png) |
| Combined filters | [30-library-filtered.png](evidence/phase5i-independent-audit/30-library-filtered.png) |
| Mobile | [31-mobile-dashboard.png](evidence/phase5i-independent-audit/31-mobile-dashboard.png), [32-mobile-practice-setup.png](evidence/phase5i-independent-audit/32-mobile-practice-setup.png) |
| Production read-only view | [33-production-read-only-dashboard.png](evidence/phase5i-independent-audit/33-production-read-only-dashboard.png) |
| Printed mode | [34-printed-setup.png](evidence/phase5i-independent-audit/34-printed-setup.png), [35-printed-active.png](evidence/phase5i-independent-audit/35-printed-active.png), [36-printed-history.png](evidence/phase5i-independent-audit/36-printed-history.png) |
| Context isolation | [37-isolation-context-a.png](evidence/phase5i-independent-audit/37-isolation-context-a.png), [38-isolation-context-b.png](evidence/phase5i-independent-audit/38-isolation-context-b.png) |
| Browser-driving scripts | [audit-session.mjs](evidence/phase5i-independent-audit/audit-session.mjs), [capture-ledger.mjs](evidence/phase5i-independent-audit/capture-ledger.mjs) |

## I. Recommended correction order

1. Reconcile the persisted event/edit ledger so one Backspace count is stored and surfaced consistently.
2. Define incomplete-word semantics for manual submit and timer expiry; verify all word-based deductions against independent arithmetic.
3. Expose all navigation destinations cleanly at mobile widths.
4. Decide whether zero-input submissions are completed examinations or a separate empty/interrupted status, then align history/dashboard labels and aggregation.
5. Complete the currently untested workflows before any release-readiness acceptance.

## J. Unresolved questions and limits

- Is a manually submitted zero-input examination intentionally classified as “completed” in history and dashboard totals?
- Should an incomplete word be excluded from completed substitutions, counted as a partial mismatch, or scored under a distinct rule? The UI does not make the policy clear.
- Do non-entry-event scoring bases apply the configured typing-mistake penalty consistently for corrected and uncorrected cases? Only the entry-event TT-01 path was calculated.
- Do all 350 passage records have unique text, appropriate difficulty, and preserved content through every filter/preview/start path? Only rendered inventory count, combined filtering, and a synthetic preview were checked; full editorial/deduplication review was not conducted.
- Are dashboard/history/export aggregates consistent for the synthetic completed sessions after returning to the dashboard? Not fully checked.
- Timed expiry, pause/interruption/recovery, refresh, duplicate submission, multi-tab ownership, Accuracy Practice classification, endurance timing, three-word limit, backup restore, settings persistence, and complete mobile workflows remain unverified.
- The production endpoint matched the local fresh dashboard at the time of observation, but no deployment commit/build identifier was exposed. Exact local/production parity is not established.

## Final acceptance decision

**NOT ACCEPTED** — at least one important saved-data integrity requirement is broken, partial-word analysis remains ambiguous in a scoring-sensitive path, and the mobile navigation finding affects candidate access. Several mandatory workflows also lack evidence, so the score is not a release certification.
