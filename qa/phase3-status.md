# Phase 3 implementation and verification status

Date: 2026-12-20
Workspace: `F:\Lappy\D Drive\Projects\Typing Trainer`

## Baseline and preservation

Phase 3 extends the existing Vite/React app and Phase 2 IndexedDB records. The original 80 synthetic passages remain the built-in library. IndexedDB advances from schema v2 to v3 by adding custom passage and plan completion stores; upgrade retains prior session and exam stores. Phase 1 normal/timed practice and Phase 2 examination, accuracy, targeted drill, and endurance flows remain in the app. Legacy sessions without entry-event evidence are marked unavailable for entry-accuracy aggregation instead of having evidence invented.

## Implemented

- Actual-record dashboard and analytics periods/filters, daily trends, exam/endurance evidence, session type separation, filtered CSV, and summary export.
- Deterministic daily plan with configurable time, target, difficulty, examination date and duration; recommendations explain their evidence; completions persist independently of session rows. Dismissal/restore is available while the plan page is open and resets when the plan is regenerated or reloaded.
- Custom passage create/edit/delete/duplicate, TXT import, preview, search and filters; built-in/custom/approved AI passages share constrained random selection. New records preserve a text snapshot so later edits/deletion do not change the historical passage reference.
- Versioned JSON backup with validation, count preview, confirmed merge, stable-ID duplicate skipping, and current data retention. Restore performs writes in one multi-store IndexedDB transaction and attempts settings rollback on failure. Saved AI provider settings are excluded from backups.
- CSV escaping, Unicode/newline handling, formula-injection protection, and blanks for unavailable historical metrics.
- Optional AI Passage Lab updated to Bring Your Own Key (BYOK): browser-direct OpenAI-compatible provider connection with quick Base URL presets, strict `https://` plus localhost/127.0.0.1 URL validation, API key with show/hide, user-triggered Discover Models with sorted Model dropdown and manual Model ID fallback, cancellable browser-direct chat completion request, explicit reference-text consent, hard-copy tagging, and explicit preview approval before local save. Base URL, API key, and Model ID are saved in LocalStorage (`ap-ai-provider-v1`) so they survive refreshes and are cleared by Delete all local data; they are excluded from IndexedDB and backups. No provider requests fire on page load or tab switch. The original server-proxy route (`api/generate.ts`) remains as an optional legacy server-only endpoint and is not called by the AI Passage Lab UI.
- Service-worker shell/static asset caching, offline dashboard and local practice/history, user-triggered safe update activation, and explicit online requirement for AI.

## Metric and recommendation rules

See [`metric-semantics.md`](metric-semantics.md) for metric definitions and aggregation. Session-average net WPM is an arithmetic mean. Duration-weighted gross WPM weights each completed session by active seconds. Historical accuracy aggregates entry-event counts; final-answer accuracy aggregates current correct/current character counts. Interrupted records are excluded from performance metrics and included only for explicit status inspection. Stable IDs unify session/exam data without cross-store double counting.

The local plan uses the configured daily minute budget, existing targets and available completed-session evidence. Fewer than three completed sessions yields a baseline assessment and avoids personalized claims. Otherwise it prioritizes accuracy when measured historical accuracy is below the target, recurring weakness drills where evidence exists, and endurance when observed longer-session speed declines. Remaining time fits speed, passage, review and optional exam activities to the budget. Marking plan activities complete creates a separate dated completion record and does not duplicate a practice session.

## AI security and verification boundaries

BYOK requests go directly from the browser to the user's chosen provider; the Base URL, API key, and Model ID are saved in LocalStorage (`ap-ai-provider-v1`) so they survive refreshes, never written to IndexedDB, and excluded from backups. They are removed by Delete all local data or clearing site data. Base URLs accept `https://` plus `http://localhost` and `http://127.0.0.1` only, rejecting embedded credentials, query strings, fragments, and remote plain `http://`. CSP `connect-src` allows `'self'`, `https:`, and localhost loopback ports for user-triggered requests while other directives stay same-origin. No provider request is made on page load or navigation. Provider responses are treated as untrusted text, validated and rendered as text, and generation requires explicit reference consent and preview approval. The legacy `api/generate.ts` server proxy, if enabled by a deployer, still reads provider configuration only server-side and requires its private `AI_ACCESS_KEY`. Unit and browser tests mock the provider endpoints; no real credentials or live provider requests were used.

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

- Live provider calls remain unverified and require users to supply their own provider credentials and browser CORS support. No real API keys or priced requests are used in automated tests.
- Serverless in-memory rate limiting is not global quota enforcement.
- Browser cancellation aborts the client request; a provider that already received it may still finish processing. The app does not retry.
- Local data is browser/device scoped; offline support is not synchronization.
- IndexedDB transaction failure is fault-injected in the storage test suite; the test verifies incoming records are rolled back and pre-restore LocalStorage settings are restored.
- No unresolved critical defects remain from the Phase 3 acceptance checks. The plan engine now caps stacked recommendations at the configured minute budget even when accuracy, recurring weakness, and endurance recommendations compete.

## Closure recommendation

Phase 3 is **recommended for closure** and its local implementation has since passed the Phase 4A acceptance recorded in [`phase4-local-acceptance.md`](phase4-local-acceptance.md). Live provider verification remains pending owner configuration and authorization. Phase 4B GitHub/Vercel release authorization remains a separate owner checkpoint. No commit, push or deployment was made.
