# Production Candidate Acceptance Corrections

**Date:** 2026-12-22  
**Branch:** `fix/production-candidate-corrections`

## Corrections

- **P1-01 — Final-answer accuracy denominator:** all-time and daily accuracy now divide aligned correct characters by aligned correct plus incorrect characters. Historical entry-event accuracy remains separate. Invalid or zero-denominator records are excluded from this aggregate. Regression fixtures cover a 7-correct/1-incorrect answer (87.5% final-answer accuracy versus 100% historical accuracy), weighted multi-record aggregation, and unavailable denominators.
- **P1-02 — Endurance intervals:** cumulative ledger snapshots are differenced across active-time intervals, including quiet intervals; finish flushes the final cumulative ledger into the last interval. Browser regression coverage asserts the five-minute interval event totals reconcile to the persisted metrics and activity continues in later intervals after pause/resume.
- **P1-03 — Live accuracy alignment:** live practice metrics now use the same optimal character alignment as final-answer metrics. Prefix regression cases cover the reported 49- and 55-character drill states.
- **Interrupted accuracy history:** interrupted accuracy records retain their accuracy-practice type rather than being mislabeled as interrupted examinations; they remain separately marked interrupted.
- **Word-cap feedback:** rejected over-cap input remains unaccepted and produces an accessible status message announcing the configured limit.
- **All-time scope clarity:** the Phase 5 analytics section now explicitly says it covers all saved records independently of the filters above.
- **Remote-preview test support:** Playwright accepts `E2E_BASE_URL` so the same browser suite can run against a Vercel preview without starting a local server.

## Verification

- `npm test` — 133 tests passed across 16 files.
- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run build` — passed.
- `npm run test:e2e` — 50 tests passed against the development server.
- `$env:E2E_PREVIEW='1'; npm run test:e2e` — 50 tests passed against the local production preview build.
- One-off real-clock ten-minute timed-session browser test — passed; timer expiry and a persisted `10:00` duration were observed. The test harness was removed after verification so the normal E2E suite stays fast.
- `git diff --check` — passed.

Browser tests use isolated Playwright contexts and synthetic IndexedDB records. No production data or live user records were modified. Existing QA screenshot files were restored after the browser suite regenerated them.

## Remaining External Checks

The local acceptance suite is green. PR #7 is open and unmerged; GitHub reports the Vercel check as successful and the preview deployment rows as Ready. The preview requires SSO, the Vercel connector denied deployment reads (403), and no Vercel CLI is installed, so E2E could not be run against the protected remote preview without creating a broadly shareable access link. Local production-preview E2E passed. No production deployment or merge was performed.