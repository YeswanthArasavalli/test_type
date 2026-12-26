# TYPE / AP — Typing Trainer

A local-first typing practice application for sustained English, legal, court, and administrative passage work. It is an independent, open-source practice tool for candidates preparing for typing tests. Version 1.1.0 is an installable progressive web app with self-hosted fonts, saved examination profiles, local backup reminders, offline practice after the first successful load, automated accessibility checks, and documented verification.

> **Not affiliated with any court or recruitment authority.** Every built-in passage is original synthetic practice material, not an official examination question, judgment, or record. Practice metrics and scoring profiles are not official AP High Court scoring rules. Always check the current official instructions for your examination.

## Run locally

Requires Node.js 22 or newer.

```powershell
npm install
npm run dev
```

The app runs in the browser and stores practice records in IndexedDB and preferences in LocalStorage. No account, backend, or AI service is required for ordinary practice. Optional passage generation uses a Vercel compatible serverless route when configured; provider credentials remain server side and AI requests require the configured private access key.

## Verification commands

```powershell
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run test:e2e:fast
npm run build
npm run test:e2e
npm run verify:live
```

`npm run verify:live` checks the deployed app at `https://typing-trainer-blush.vercel.app` (override with `LIVE_URL`) for security headers, manifest and icons, service worker, the AI endpoint response, self-hosted fonts, zero cross-origin requests or console errors, a saved practice session that survives reload, and desktop/mobile overflow. It uses Playwright Chromium, so install Chromium first.

`npm test` runs the Vitest unit suite. `npm run test:coverage` adds a V8 coverage report in `coverage/` (git-ignored) and enforces baseline thresholds; pure logic modules are unit tested while React screens are covered by Playwright. `npm run test:e2e:fast` runs the Chromium practice, local-feature, release-fix, accessibility, and quality specs. `npm run test:e2e` runs the full Playwright suite; it is intentionally thorough and includes real-time 5-minute and 10-minute session tests, so a full run takes roughly 20–25 minutes. Screenshots produced by the E2E suite are written to the git-ignored `test-results/qa-evidence` directory, so test runs do not modify tracked `qa/` evidence.

Install browsers once with `npx playwright install chromium`. For the optional Firefox production-preview smoke suite (`npm run test:e2e:firefox`), also install Firefox with `npx playwright install firefox`.

To verify the production security headers and Content Security Policy locally, build first, then run the preview suite:

```powershell
npm run build
$env:E2E_PREVIEW = '1'; npx playwright test e2e/security.spec.ts e2e/quality.spec.ts
```

In Git Bash use `E2E_PREVIEW=1 npx playwright test e2e/security.spec.ts e2e/quality.spec.ts`. The preview server applies the same headers as `vercel.json`, and `e2e/security.spec.ts` fails on console or CSP errors.

## Metric definitions

- **Character entry event:** a character added or substituted in the answer. Deletions are not entry events. Correct and incorrect event counts compare each newly entered character with the expected character at its edit position.
- **Current answer length (`entered`):** number of characters currently present, including extras. **Final answer correctness:** current characters are aligned case-sensitively against the passage, so characters shifted by a deletion still match their aligned passage characters; substitutions and extras are incorrect.
- **Final answer accuracy:** matching aligned characters ÷ (current answer length + passage characters omitted inside the attempted range). The UI shows `—` when no characters are present; numeric storage uses 0 in that case.
- **Historical typing accuracy:** correct entry events ÷ all entry events. The live and result screens show `—` when no event occurred.
- **Gross WPM:** all character entry events ÷ 5 ÷ active minutes. Deleted and retyped characters count again because they were typed again.
- **Accuracy-adjusted net WPM:** gross WPM × final answer accuracy, rounded to one decimal and clamped at zero or above.
- **Corrected mistakes:** wrong entry events whose error marks were removed from the answer by later edits. **Uncorrected mistakes:** wrong entry-event marks still present in the answer. This ledger is separate from final-answer positional errors; insertion or deletion can shift correct characters and change final accuracy without creating extra typing-error events.
- **Answer errors now:** current characters that do not match the aligned passage, including substitutions and extras, plus passage characters omitted inside the attempted range. **Error percentage:** answer errors now ÷ (current answer length + passage characters omitted inside the attempted range); with no input it is 0%.
- **Words typed:** floor(current answer length ÷ 5). **Completion:** characters reached ÷ reference length, capped at 100%; untyped characters are not counted as completed. Timed continuous practice and endurance measure completion against the starting passage length, before the run continues into the rest of the library. Single-passage practice, accuracy attempts, drills, and examination simulation measure completion against the passage itself.
- **Active typing duration:** wall-clock elapsed time after the first input, excluding paused intervals. Timed practice expires using elapsed-time calculations. A timed run starts with the selected passage, then continues through unused passages matching the selected category and difficulty, then through the remaining unused passages in the 350-passage library. Passage text is never repeated, and the run stops at the timer limit or when all unique material is exhausted. Untimed practice ends when its single selected passage is completed.

These are practice metrics and are not claimed to be official AP High Court scoring rules.

## Practice scoring

Practice is unscored by default ("No penalties"): errors are shown for learning, but no performance score is earned. Optional practice-only scoring profiles (**Standard**, **Competitive**, **Extreme**, and **Custom**) let candidates explore entry-event, character-error, and word-error penalty models with a full deduction breakdown and mistake tables. Unscored sessions are excluded from scored averages in analytics. The exam simulation and endurance modes expose the same scoring evidence with full parity.

A scored attempt is counted as a performance result only when it reaches at least max(10, 10% of the reference) characters. The reference is the passage length for single-passage attempts. Timed continuous practice and endurance use the text a 60 WPM pace would cover in the active time, capped at the continuous reference length, so a genuine timed attempt is not judged against the whole concatenated library. Shorter attempts still show a raw score but are flagged as insufficient and excluded from performance averages.

## Local data and privacy

Practice sessions, examination records, custom and approved AI generated passages, and training plan completions are stored in IndexedDB database `ap-typing-trainer`, schema version 4. Opening the database from the prior version 2 adds the custom passage and plan completion stores while retaining existing session and examination records; opening version 3 raises the schema version without rewriting records. Older sessions without entry-event evidence remain readable and their historical entry accuracy is marked unavailable; no event history is reconstructed. New sessions store the passage text snapshot so later passage edits or deletion do not change the historical reference. Preferences use `ap-typing-settings-v1` in LocalStorage. Named examination rule profiles use `ap-typing-exam-profiles-v1`, and the local backup reminder uses `ap-typing-backup-status-v1`; both are local-only and are cleared by **Delete all local data**.

Use **Settings → Download backup** to export a versioned JSON backup (backup schema version 3, minimum compatible app version v1.1). Backups include practice history, examination records, saved examination profiles, custom and approved generated passages, training-plan completions, and preferences. Restore validates the whole file and previews record counts before the confirmed, non-destructive merge; older schema version 2 (Phase 5I) and schema version 1 (Phase 5H) backups remain importable. Matching stable IDs are skipped; existing values are retained. API credentials and the temporary AI access key are not backed up. CSV history and performance summary exports are available from the app. The dashboard reminds candidates when saved sessions have never been backed up, when the last backup is at least seven days old, or when five or more new sessions were saved since the last backup. Clearing browser site data removes the local copy; backups are needed for transfer to another device. Offline support does not synchronize devices.

Settings shows whether the browser reports persistent storage and lets you request it. Persistent storage reduces the chance of browser eviction under disk pressure, but it is not a backup: export backups regularly. **Delete all local data** opens an in-page confirmation dialog with a cancel path and explains what will be removed before deletion.

The shell and static assets are cached after a successful online load. IndexedDB continues to hold passages and results offline. AI generation requires connectivity. Service worker updates wait until the user chooses the update action while no typing or Phase 2 session is active. The AI route uses server-only `AI_PROVIDER_ID`, `AI_BASE_URL`, `AI_MODEL`, and `AI_API_KEY`, plus a private `AI_ACCESS_KEY` (32 or more characters); see `.env.example`. Configure these only in the deployment environment. The route's in-memory per-IP rate limit is best effort and is not global quota enforcement across serverless instances. The AI feature stays disabled unless configured; ordinary practice works without it. Automated tests mock the route, so deployers who enable AI generation should verify their own provider configuration separately.

## Supported practice

- Normal and timed typing practice with continuous, unique passage continuation across the full 350-passage library, correction and event-ledger metrics, and optional practice-only scoring profiles.
- Passage-boundary tracking with a windowed reference view and manual or automatic reference following for very long timed runs.
- Generic examination simulation with configurable duration, passage display, pause and keyboard controls, plus saved local profiles for quickly loading frequently used rules. The last-used rules also load automatically. Browser restrictions cannot enforce operating-system policy or prevent deliberate external input.
- Accuracy comparison, weakness-based drills, endurance practice, dashboard and filtered analytics.
- Custom passages and plain text import; all built-in material is synthetic.
- Local training recommendations, backup/restore with dashboard reminders and last-backup status, CSV export, a plain-language glossary of metrics, and offline practice after the first successful online load.
- Installable PWA manifest and icons, self-hosted fonts (no third-party font or CDN requests), a first-run “Start here” path, an in-app candidate guide, and keyboard-accessible dialogs with focus restoration.

Chrome and Chromium-based desktop browsers are the primary target. Firefox has a production-preview smoke check (`npm run test:e2e:firefox`); Safari has not been verified. Desktop physical-keyboard practice best reflects typing-test preparation. Mobile layouts support review and practice, but a virtual keyboard does not reproduce a physical examination keyboard. No official AP High Court preset or official scoring rule is claimed; configure the generic simulation from the candidate's current official instructions when available.

## Build and deploy

```powershell
npm run build
npm run preview
```

The production bundle is emitted to `dist`. A live deployment is available at [typing-trainer-blush.vercel.app](https://typing-trainer-blush.vercel.app/).

The core app is a static progressive web app and can be served from any static host. Optional AI passage generation additionally requires `api/generate.ts` to be deployed as a Vercel-compatible serverless function. Vercel project settings: project root `.`, framework Vite, install command `npm install`, build command `npm run build`, output directory `dist`, and the headers in `vercel.json`. Keep AI environment variables unset to preserve the disabled state. Never put provider credentials in `VITE_*` variables or client files. Each deployer should use their own credentials and access key.

`vercel.json` sets a same-origin Content Security Policy (no third-party scripts, fonts, or analytics), frame denial, nosniff, referrer and permissions policies, HSTS, no-store caching for `sw.js`, revalidation for the manifest, and immutable caching for fingerprinted icons. Local production preview uses the same headers, and `e2e/security.spec.ts` checks them. If you deploy elsewhere, reproduce equivalent headers over HTTPS; see [SECURITY.md](SECURITY.md).

The production build emits the web app manifest (`/manifest.webmanifest`), 192/512/maskable/apple-touch icons, and a service worker that precaches the shell, built assets, self-hosted font files, manifest, and icons. Offline use requires one successful online load so the service worker can install; AI generation always requires connectivity. Service worker updates wait until the user chooses the update action while no active session is running.

Use a current Chrome or Chromium-based browser and a physical keyboard for timed typing practice. Practice records and settings stay in that browser's local IndexedDB and LocalStorage; they do not sync across devices. Export and keep backups regularly.

## Accessibility

The interface targets WCAG 2.2 Level AA. Automated axe checks cover core screens, active practice, examination setup, and passage preview dialogs; keyboard tests cover skip navigation, focusable passage references, dialogs, Escape handling, and focus restoration. See [docs/accessibility.md](docs/accessibility.md) for the accessibility statement, measures, and known limitations (including that a formal audit with assistive-technology users has not been completed).

## Candidate guide

Candidates can open **Guide** in the top bar for an in-app walkthrough of the two-Enter rule, result interpretation, backups, examination simulation, privacy/offline use, and limitations. See also [qa/candidate-guide.md](qa/candidate-guide.md) for a longer walkthrough of goals, daily practice, scoring profiles, timed continuation, examination simulation, reviewing errors, drills, backups, and offline use.

## Security and project policies

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Release history is recorded in [CHANGELOG.md](CHANGELOG.md). The tracked `qa/` directory retains curated historical verification evidence; new automated runs write to git-ignored `test-results/` and `coverage/`.

## Known limitations

- This is an independent practice tool, not an official examination platform or scoring authority.
- Automated accessibility checks are not a substitute for a full audit with assistive-technology users; Safari is not verified.
- Browser storage is local to one browser profile. Persistent storage reduces eviction risk but does not replace backups, and clearing site data removes local records.
- Optional AI generation depends on deployment configuration and an external provider; ordinary practice works without it.
- Browser restrictions cannot enforce operating-system policy or prevent deliberate external input during examination simulation.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup, verification expectations, and passage contribution rules. The source repository is [GitHub: YeswanthArasavalli/typing_trainer](https://github.com/YeswanthArasavalli/typing_trainer).

## License

Released under the [MIT License](LICENSE). By contributing, you agree that your code and original synthetic passage text are contributed under the same license.
