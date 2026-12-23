# Typing Trainer — PR #7 Final Corrective Implementation

**Date:** 2026-12-23
**Branch:** `fix/production-candidate-corrections`

## Root causes and fixes

- **A03 live drill accuracy:** live metrics aligned typed text against the selected passage, while the UI and submit path use generated general or personalized drill text. Live metrics now use the same `chosen.text` as the final calculation. The correct 52-character prefix `Please review the written record carefully. Each fig` reports 52 entry events, 52 correct entries, 100% live and submitted accuracy, and zero remaining errors.
- **A02 endurance reconciliation:** a real 5-active-minute run verifies typing through all five one-minute intervals, pause/resume, eight seconds paused, second-tab read-only ownership, actual expiry, and persisted ledger-to-interval totals. A separate manual finish control records a 12-event attempt and its genuine partial final interval.
- **A05/A06 responsive overflow:** four-column minimum-width filter/check grids and the library filter row exceeded the 768px content box. Tablet widths now use constrained two-column tracks and wrapping filter controls. No overflow hiding or clipping is used.
- **Incomplete-word labels:** removed repeated label text inside the detail string, leaving a single label for normal practice and drill/exam result presentation.
- **A01/A04 preservation:** weighted final-answer analytics and interrupted exam/accuracy mode handling remain covered by regressions. Historical entry accuracy stays independent of final-answer accuracy.

## Acceptance results

- **A01 — PASS:** the 7-correct/1-incorrect example remains 100% historical entry accuracy and 87.5% final-answer accuracy; weighted aggregation and empty/interrupted exclusions pass.
- **A02 — PASS:** 5 real active minutes; all five intervals contain typing; event totals reconcile to saved metrics; paused time is excluded; second tab is blocked read-only; natural expiry is persisted. Separate manual completion preserves the partial final interval and reconciles its 12 events.
- **A03 — PASS:** rendered general and personalized drills show correct live alignment; the 52-character prefix is 100% live and submitted accuracy with zero remaining errors.
- **A04 — PASS:** examination and accuracy interruption records retain their mode/status; History and Analytics filters work; reload recovery does not create duplicates or completed-performance contamination.
- **A05 — PASS:** at 768px with a stable 15px scrollbar gutter, root client/scroll widths are 768/753px (effective content width 753px) and main client/scroll widths are 543/543px (before: document 753/827px and main 543/617px). All filters stay inside the effective viewport.
- **A06 — PASS:** at the same 768px condition, root client/scroll widths are 768/753px (effective content width 753px) and main client/scroll widths are 543/543px (before: document 753/806px and main 543/596px). Category/difficulty/length controls and passage count remain visible; all 350 passage sources remain unchanged.
- **Presentation — PASS:** normal practice and incomplete-answer result regressions assert one incomplete-word label.

Responsive matrix exercised at 320, 360, 375, 390, 430, 767, 768, 769, 800, 820, 1024, and 1366 CSS pixels with stable scrollbar gutter. Screenshots: `qa/acceptance-exam-768.png`, `qa/acceptance-library-768.png`, `qa/acceptance-drill-live.png`, `qa/acceptance-drill-results.png`, and `qa/acceptance-endurance-expiry.png`.

## Verification

- `npm run lint`, `npm run typecheck`, `npm test` (133 tests / 16 files), `npm run build`, and `git diff --check` — pass.
- `npm run test:e2e` — 55/55 development E2E tests pass.
- `$env:E2E_PREVIEW='1'; npm run test:e2e` — 55/55 production-build E2E tests pass.
- Browser tests use isolated synthetic contexts and local IndexedDB only. No genuine candidate records or paused remote QA endurance session were accessed or changed.

## Publication

- **Commit:** `eabf2383ed215d52a05244e708cda6329551ee8d`; pushed to `fix/production-candidate-corrections`. Remote branch head matches.
- GitHub currently reports PR #7 **closed and merged** at `2026-12-22T18:30:00Z`, before this task's push. This task did not merge or deploy to production. The new commit is after that merge and is not part of the merged PR; no second PR was opened.
- GitHub reports the Vercel check for this commit as successful, linking to deployment dashboard ID `3pBQjJdmQC2b93CfTimqnVyqyr4f`. Vercel's deployment/alias APIs returned 404 and the dashboard was inaccessible, so the deployment-specific preview hostname and source association could not be independently retrieved. No share link was created and the protected preview was not opened.
