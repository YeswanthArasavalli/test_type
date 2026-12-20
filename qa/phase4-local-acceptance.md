# Phase 4A local acceptance

Date: 2026-12-20
Project root: `F:\Lappy\D Drive\Projects\Typing Trainer`

## Repository baseline

- Branch: `main`; no commits exist. Project source, tests, and reports are untracked at this acceptance checkpoint. No staging, commit, push, or deployment was performed.
- Root contents are the Vite/React app, `src`, `api`, `public`, `e2e`, QA material, package manifest and lockfile, TypeScript/Vite/Playwright config, and example environment file. Ignored generated/local directories are `dist`, `node_modules`, and `test-results`.
- `.env.example` contains placeholders. No real `.env` file or credential was found. The production bundle scan found no provider credential names or test keys.
- IndexedDB schema is v3. Existing v2 sessions and exams are retained; the migration creates only `customPassages` and `planCompletions` stores.
- The original 80 built-in passages remain in the source and inventory: 50 Phase 1 and 30 Phase 2. The inventory reports no duplicate IDs.
- No unrelated project file was in the repository root or changed.

## Real-user journey results

All browser tests use isolated Chromium contexts and synthetic content. The 15 test cases are in `e2e/app.spec.ts`, `e2e/phase2.spec.ts`, `e2e/phase3.spec.ts`, `e2e/phase4.spec.ts`, and `e2e/evidence.spec.ts`. The suite passed on the Vite development server and again against the production build preview.

| Journey group | Result and evidence |
| --- | --- |
| First access, empty dashboard, target settings, Expert passage selection, normal practice, correction, result, history and reload | Passed in `app.spec.ts` and `evidence.spec.ts`. |
| Timed practice and expiry | Passed, including pause/resume and timer-expiry checks in the existing app/Phase 2 tests. |
| Generic exam configuration, long-passage suitability, printed reference, optional mock, hidden passage, keyboard controls, result, reload interruption and history filtering | Passed in `phase2.spec.ts`; profile remains explicitly generic and nonofficial. |
| Accuracy attempt comparison, weakness-based drill and completion, endurance pause/resume and interval result | Passed in `phase2.spec.ts`. |
| Dashboard, analytics filters/CSV, deterministic plan and separate completion, custom creation/TXT import/random selection, backup merge and duplicate-safe re-import | Passed in `phase3.spec.ts`. |
| Custom edit, practice, deletion confirmation, and retained historical passage text snapshot | Passed in `phase4.spec.ts`; the saved ID/title/text remain available in history after deleting the library item. |
| Mock AI authorization/consent, preview, explicit save, cancellation and no retry | Passed with mocked browser responses only. No live provider request was made. |
| Production offline reload, custom and built-in navigation, normal and timed practice, hidden-passage exam submission, history save, backup export, and disabled AI state | Passed against `vite preview` after an initial successful online load. |
| Desktop layout at 1280×720, 1366×768 and 1920×1080; Expert Group D exam and rapid keyboard entry | Passed in `phase4.spec.ts`. The selected long passage rendered over 7,000 characters and accepted the representative keyboard sequence. |
| Narrow mobile layout and review controls | Passed at 390×844. Mobile use is documented as review/practice; virtual keyboards do not reproduce a physical examination keyboard. |

The tested 15 journeys verify the requested flows listed above. They do not constitute human testing on physical candidate hardware.

## Typing metrics and timers

The implementation preserves existing metric semantics. Unit examples and browser checks cover correct/incorrect entries, spaces and punctuation, deletion/retyping, middle edits, corrected and remaining mistakes, empty input, answer accuracy and timed completion. The documented worked example `cat` → `c`, `x`, Backspace, `a`, `t` in 10 seconds gives 4 events, 3 correct events, 75% historical accuracy, 100% final accuracy, 4.8 gross WPM and 4.8 net WPM.

Live, result, history, dashboard, analytics and CSV values use the same stored session metrics. Backup round-trip tests compare counts, IDs, speed/accuracy/entry metrics, interrupted status, endurance interval data, generated-passage provenance, and saved preferences. Event-ledger fields missing from legacy data remain unavailable; they are not reconstructed.

Timers start on first input in ordinary practice and use elapsed-time differences, so delayed background timer callbacks catch up on the next tick. Automated tests verify clock expiry, pause/resume, submission and interruption boundaries. A real browser tab-background/throttle scenario was not separately run. Browser-level keyboard restrictions cannot enforce OS policy or prevent deliberate external input, and the UI says so.

Analytics now deduplicates stable IDs across session and exam stores, preferring the row with the later completion time. A regression test forces an ID collision and verifies it contributes one completed record.

## Passages, storage and backup

The inventory confirms all 80 IDs/content entries and the required long-form groups remain available. Existing audits report no repeated paragraphs. Group D rendering and actual keyboard input were checked at each requested desktop size. Standardized words remain characters ÷ 5; duration suitability uses this measure. Material is labelled synthetic and never represented as official text.

Compatibility tests open a v2 database and verify existing session/exam stores remain. Storage tests cover malformed old rows, valid and unsupported backup versions, ID-based merge, repeated restore, transaction abort/rollback, prior settings restoration, and the representative set of normal/timed sessions, completed and interrupted examination, accuracy, drill, endurance, custom and mock-generated passages, plan completion and settings. The restore transaction is atomic within IndexedDB. LocalStorage preferences are outside that transaction and are restored by the catch path if IndexedDB aborts.

CSV tests cover quotes, commas, newlines, Unicode, formula-leading strings, and blank legacy event-accuracy values. The browser check downloads filtered session CSV and checks the saved synthetic title.

## Security and dependency review

- No `dangerouslySetInnerHTML` path is used for passage, import, backup, or generated text; React renders these as text. CSV values are quoted and formula-protected.
- The API accepts provider endpoint configuration only from server environment variables, limits Vercel-parsed request bodies and validates input, enforces a server-side private key, applies a timeout, caps output, redacts provider error bodies, and has no automatic retry. Client cancellation may not stop a provider that already received the request.
- AI config is absent in local acceptance. The ordinary app works; the generation button is disabled. No live AI was enabled or called.
- The per-IP in-memory serverless limiter is best effort and is not a global spending limit. A long private key is an access gate, not user identity.
- `.env*` is ignored except `.env.example`; no Vite-public provider credential is configured. Production bundle scan found no credential markers.
- `npm audit` completed with Node system CA support and reported **0 vulnerabilities** across the lockfile. No forced upgrades or audit fixes were applied.

## Offline, performance, accessibility and browser compatibility

Production preview passed after first online service-worker installation and controller reload. Offline navigation, normal/timed/exam workflows, saved history, backup export and disabled AI were exercised. The service worker does not cache `/api` responses and defers activation until the user selects the update action while no normal/Phase 2 typing session is active. The update-while-session-active sequence was reviewed in source; a new-worker deployment race was not separately simulated. Offline use requires one successful online visit and does not sync devices.

The Group D test checks that a long passage renders and a rapid representative sequence reaches the answer field. This is a functional responsiveness observation, not a laboratory benchmark. No memory profiler or multi-hour sustained-input benchmark was run. The application uses a bounded moving window for normal typing passage display; strict Phase 2 screens use their current examination mode rendering.

Spot checks verify labelled controls and text inputs, readable light surfaces, visible Phase 3 `:focus-visible` rings, keyboard-operated flows, and 390px mobile layout. A formal WCAG contrast/assistive-technology audit was not run. Chromium is available and the full suite passed. Firefox and WebKit Playwright executables are not installed, so those browsers were not tested or downloaded.

## Verification results

Final required commands and additional checks:

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — 50 tests across 9 files, expected after adding the stable-ID regression check.
- `npm run test:e2e` — 15 Chromium tests passed on the development server.
- `npm run build` — passed.
- `E2E_PREVIEW=1 npm run test:e2e` — 15 Chromium tests passed against the production build preview.
- `node --check public/sw.js` — passed.
- `npm audit` — 0 vulnerabilities.
- Production `dist` credential marker scan — none found.

Screenshots: [`phase3-evidence`](phase3-evidence/) has the dashboard, analytics, plan, passage, mocked AI and mobile evidence. [`phase4-evidence`](phase4-evidence/) has dashboard captures at all three desktop sizes and the long Expert Group D examination.

## Confirmed corrections

The Phase 3 report claimed stable-ID cross-store deduplication, but analytics previously concatenated session and exam arrays without an explicit collision check. `unifyRecords` now deduplicates by stable ID (preferring later completion time); the collision test verifies one record is counted. The optional AI panel now has an explicit local cancel action. It aborts the browser request, warns that a provider may already have received it, and does not retry. Mocked browser coverage verifies both changes.

## Known limits and unresolved blockers

- No official current AP High Court examination instructions were supplied. No official speed, duration, penalties, qualification threshold, or scoring rule is configured or claimed.
- Live AI and actual Vercel configuration are not verified; AI remains disabled. Any live provider verification needs separate owner instructions and spend limits.
- No Firefox/WebKit run or physical-keyboard test was possible in this environment.
- Actual browser background-tab throttling and service-worker update during an active session were reviewed in code but not independently simulated.
- This report is local acceptance only. No GitHub repository or Vercel deployment has been authorized or created; production URL, commit SHA and deployment identifier therefore do not exist.

## Local release readiness

**Ready for owner review at the local release checkpoint.** The core local workflows, storage, backup, metrics, build, production-preview offline behavior and Chromium regressions passed. The known limits above are not blockers for the local core application. This is not a deployed-production acceptance claim. Phase 4B authorization is the next checkpoint; no Git or hosting operation was performed.
