# Phase 3 implementation and verification status

Date: 2026-12-20
Workspace: `F:\Lappy\D Drive\Projects\Typing Trainer`

## Baseline and preservation

Phase 3 extends the existing Vite/React app and Phase 2 IndexedDB records. The original 80 synthetic passages remain the built-in library. IndexedDB advances from schema v2 to v3 by adding custom passage and plan completion stores; upgrade retains prior session and exam stores. Phase 1 normal/timed practice and Phase 2 examination, accuracy, targeted drill, and endurance flows remain in the app. Legacy sessions without entry-event evidence are marked unavailable for entry-accuracy aggregation instead of having evidence invented.

## Implemented

- Actual-record dashboard and analytics periods/filters, daily trends, exam/endurance evidence, session type separation, filtered CSV, and summary export.
- Deterministic daily plan with configurable time, target, difficulty, examination date and duration; recommendations explain their evidence; completions persist independently of session rows. Dismissal/restore is available while the plan page is open and resets when the plan is regenerated or reloaded.
- Custom passage create/edit/delete/duplicate, TXT import, preview, search and filters; built-in/custom/approved AI passages share constrained random selection. New records preserve a text snapshot so later edits/deletion do not change the historical passage reference.
- Versioned JSON backup with validation, count preview, confirmed merge, stable-ID duplicate skipping, and current data retention. Restore performs writes in one multi-store IndexedDB transaction and attempts settings rollback on failure. API keys are excluded.
- CSV escaping, Unicode/newline handling, formula-injection protection, and blanks for unavailable historical metrics.
- Optional Vercel-compatible OpenAI-style generation route with server-only configuration, private access-key check, bounded inputs/outputs, timeout, safe upstream configuration, sanitized errors, explicit reference-text consent, cancellable browser request, and explicit preview approval before local save. Live generation remains disabled until deployment configuration is supplied.
- Service-worker shell/static asset caching, offline dashboard and local practice/history, user-triggered safe update activation, and explicit online requirement for AI.

## Metric and recommendation rules

See [`metric-semantics.md`](metric-semantics.md) for metric definitions and aggregation. Session-average net WPM is an arithmetic mean. Duration-weighted gross WPM weights each completed session by active seconds. Historical accuracy aggregates entry-event counts; final-answer accuracy aggregates current correct/current character counts. Interrupted records are excluded from performance metrics and included only for explicit status inspection. Stable IDs unify session/exam data without cross-store double counting.

The local plan uses the configured daily minute budget, existing targets and available completed-session evidence. Fewer than three completed sessions yields a baseline assessment and avoids personalized claims. Otherwise it prioritizes accuracy when measured historical accuracy is below the target, recurring weakness drills where evidence exists, and endurance when observed longer-session speed declines. Remaining time fits speed, passage, review and optional exam activities to the budget. Marking plan activities complete creates a separate dated completion record and does not duplicate a practice session.

## AI security and verification boundaries

Browser input is never used as an upstream URL. Provider ID, base URL, model, API credential, timeout and token cap are read server side. A 32-character-or-longer `AI_ACCESS_KEY` is required on POST; this private shared key is an access mechanism, not user identity. The in-memory per-IP rate limit is best effort only and does not enforce a global quota across serverless instances. Provider responses are treated as untrusted text and rendered as text. The mock browser test checks consent and explicit save. Unit tests mock the provider. No real credentials or live provider requests were used; no pricing or model availability was asserted.

## Storage and backup behavior

Version 3 creates `customPassages` and `planCompletions` in `onupgradeneeded`. Existing session/exam object stores remain intact. Passage snapshots are optional to read old records and required only on new writes. Backup format is `type-ap-backup`, schema version 1, with export timestamp, sessions, exams, custom/generated passages, plan completions and preferences. Restore validates before mutation, merges by IDs and retains existing rows. The IndexedDB restore mutation is transactional; preferences reside in LocalStorage and are restored to their prior value if the database transaction fails. This rollback is application-level rather than a single cross-store atomic transaction.

## Verification status

Final verification on 2026-12-20:

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — 49 tests passed across 9 files, including fault-injected backup transaction rollback and short-budget recommendation fitting.
- `npm run test:e2e` — all 13 Chromium browser tests passed serially, covering Phase 1, Phase 2, Phase 3, and mobile flows.
- `npm run build` — passed; Vite emitted the production HTML/CSS/JS bundle.
- `node --check public/sw.js` — passed.
- Production preview offline journey (`E2E_PREVIEW=1`, offline reload test) — passed: offline shell reload, custom passage typing, history persistence and backup export.
- Production `dist` scan for server credential names and test keys — no credential markers found.
- Passage inventory — 80 total (50 Phase 1 and 30 Phase 2), source unchanged.

Browser journeys verified custom passage creation and TXT import, duration-constrained random selection, actual session analytics and CSV, plan completion/dismissal, backup restore in an isolated context and idempotent duplicate merge, mocked AI consent/preview/approval/cancellation, offline typing/history/export, and mobile analytics/custom editor use. Existing normal/timed practice, strict exam constraints, accuracy comparisons, personalized drills, endurance pause/resume, history filtering and mobile Phase 2 acceptance also passed in the full suite.

Screenshots are stored in [`phase3-evidence`](phase3-evidence/): dashboard, analytics, plan, custom passages, mocked AI preview, mobile analytics and mobile custom passages. The test data is synthetic and isolated.

## Known limits and remaining verification

- Live provider generation is unverified and must remain disabled until the owner configures server environment values and a private access key. Live verification requires separate owner authorization and explicit price/request limits.
- Serverless in-memory rate limiting is not global quota enforcement.
- Browser cancellation aborts the client request; a provider that already received it may still finish processing. The app does not retry.
- Local data is browser/device scoped; offline support is not synchronization.
- IndexedDB transaction failure is fault-injected in the storage test suite; the test verifies incoming records are rolled back and pre-restore LocalStorage settings are restored.
- No unresolved critical defects remain from the Phase 3 acceptance checks. The plan engine now caps stacked recommendations at the configured minute budget even when accuracy, recurring weakness, and endurance recommendations compete.

## Closure recommendation

Phase 3 is **recommended for closure** and its local implementation has since passed the Phase 4A acceptance recorded in [`phase4-local-acceptance.md`](phase4-local-acceptance.md). Live provider verification remains pending owner configuration and authorization. Phase 4B GitHub/Vercel release authorization remains a separate owner checkpoint. No commit, push or deployment was made.
