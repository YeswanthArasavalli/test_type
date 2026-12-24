# TYPE / AP — Typing Trainer

A local-first typing practice application for sustained English, legal, court, and administrative passage work. It is an independent, open-source practice tool for candidates preparing for typing tests.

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
npm run test:e2e
npm run build
```

`npm test` runs the Vitest unit suite. `npm run test:e2e` runs the Playwright suite against the local app; it is intentionally thorough and includes real-time 5-minute and 10-minute session tests, so a full run takes roughly 20 minutes. Install browsers once with `npx playwright install chromium`. Screenshots produced by the E2E suite are written to the git-ignored `test-results/qa-evidence` directory, so test runs do not modify tracked `qa/` evidence.

## Metric definitions

- **Character entry event:** a character added or substituted in the answer. Deletions are not entry events. Correct and incorrect event counts compare each newly entered character with the expected character at its edit position.
- **Current answer length (`entered`):** number of characters currently present, including extras. **Final answer correctness:** each current character is compared case-sensitively with the passage at the same position. Extra characters are incorrect.
- **Final answer accuracy:** matching current characters ÷ current answer length. The UI shows `—` when no characters are present; numeric storage uses 0 in that case.
- **Historical typing accuracy:** correct entry events ÷ all entry events. The live and result screens show `—` when no event occurred.
- **Gross WPM:** all character entry events ÷ 5 ÷ active minutes. Deleted and retyped characters count again because they were typed again.
- **Accuracy-adjusted net WPM:** gross WPM × final answer accuracy, rounded to one decimal and clamped at zero or above.
- **Corrected mistakes:** wrong entry events whose error marks were removed from the answer by later edits. **Uncorrected mistakes:** wrong entry-event marks still present in the answer. This ledger is separate from final-answer positional errors; insertion or deletion can shift correct characters and change final accuracy without creating extra typing-error events.
- **Answer errors now:** current characters that do not match the corresponding passage position, including extras. **Error percentage:** answer errors now ÷ current answer length; with no input it is 0%.
- **Words typed:** floor(current answer length ÷ 5). **Completion:** correctly matching characters ÷ passage characters, capped at 100%; untyped characters are not counted as completed.
- **Active typing duration:** wall-clock elapsed time after the first input, excluding paused intervals. Timed practice expires using elapsed-time calculations. A timed run starts with the selected passage, then continues through unused passages matching the selected category and difficulty, then through the remaining unused passages in the 350-passage library. Passage text is never repeated, and the run stops at the timer limit or when all unique material is exhausted. Untimed practice ends when its single selected passage is completed.

These are practice metrics and are not claimed to be official AP High Court scoring rules.

## Practice scoring

Practice is unscored by default ("No penalties"): errors are shown for learning, but no performance score is earned. Optional practice-only scoring profiles (**Standard**, **Competitive**, **Extreme**, and **Custom**) let candidates explore entry-event, character-error, and word-error penalty models with a full deduction breakdown and mistake tables. Unscored sessions are excluded from scored averages in analytics. The exam simulation and endurance modes expose the same scoring evidence with full parity.

## Local data and privacy

Practice sessions, examination records, custom and approved AI generated passages, and training plan completions are stored in IndexedDB database `ap-typing-trainer`, schema version 4. Opening the database from the prior version 2 adds the custom passage and plan completion stores while retaining existing session and examination records; opening version 3 raises the schema version without rewriting records. Older sessions without entry-event evidence remain readable and their historical entry accuracy is marked unavailable; no event history is reconstructed. New sessions store the passage text snapshot so later passage edits or deletion do not change the historical reference. Preferences use `ap-typing-settings-v1` in LocalStorage.

Use **Settings → Download backup** to export a versioned JSON backup (backup schema version 2, minimum compatible app version Phase 5I). Restore validates the whole file and previews record counts before the confirmed, non-destructive merge; older schema version 1 backups (Phase 5H) remain importable. Matching stable IDs are skipped; existing values are retained. API credentials and the temporary AI access key are not backed up. CSV history and performance summary exports are available from the app. Clearing browser site data removes the local copy; backups are needed for transfer to another device. Offline support does not synchronize devices.

The shell and static assets are cached after a successful online load. IndexedDB continues to hold passages and results offline. AI generation requires connectivity. Service worker updates wait until the user chooses the update action while no typing or Phase 2 session is active. The AI route uses server-only `AI_PROVIDER_ID`, `AI_BASE_URL`, `AI_MODEL`, and `AI_API_KEY`, plus a private `AI_ACCESS_KEY` (32 or more characters); see `.env.example`. Configure these only in the deployment environment. The route's in-memory per-IP rate limit is best effort and is not global quota enforcement across serverless instances. The AI feature stays disabled unless configured; ordinary practice works without it. Automated tests mock the route, so deployers who enable AI generation should verify their own provider configuration separately.

## Supported practice

- Normal and timed typing practice with continuous, unique passage continuation across the full 350-passage library, correction and event-ledger metrics, and optional practice-only scoring profiles.
- Passage-boundary tracking with a windowed reference view and manual or automatic reference following for very long timed runs.
- Generic examination simulation with configurable duration, passage display, pause and keyboard controls. Browser restrictions cannot enforce operating-system policy or prevent deliberate external input.
- Accuracy comparison, weakness-based drills, endurance practice, dashboard and filtered analytics.
- Custom passages and plain text import; all built-in material is synthetic.
- Local training recommendations, backup/restore, CSV export, and offline practice after the first successful online load.

Chrome and Chromium based desktop browsers are the primary target. Desktop physical-keyboard practice best reflects typing-test preparation. Mobile layouts support review and practice, but a virtual keyboard does not reproduce a physical examination keyboard. No official AP High Court preset or official scoring rule is claimed; configure the generic simulation from the candidate's current official instructions when available.

## Build and deploy

```powershell
npm run build
npm run preview
```

The production bundle is emitted to `dist`. A live deployment is available at [typing-trainer-blush.vercel.app](https://typing-trainer-blush.vercel.app/).

The core app is a static progressive web app and can be served from any static host. Optional AI passage generation additionally requires `api/generate.ts` to be deployed as a Vercel-compatible serverless function. Vercel project settings: project root `.`, framework Vite, install command `npm install`, build command `npm run build`, output directory `dist`. Keep AI environment variables unset to preserve the disabled state. Never put provider credentials in `VITE_*` variables or client files. Each deployer should use their own credentials and access key.

Use a current Chrome or Chromium based browser and a physical keyboard for timed typing practice. Practice records and settings stay in that browser's local IndexedDB and LocalStorage; they do not sync across devices. Export and keep backups regularly. Offline use requires one successful online load so the service worker can cache the application shell and assets.

## Candidate guide

See [qa/candidate-guide.md](qa/candidate-guide.md) for a short walkthrough of goals, daily practice, scoring profiles, timed continuation, examination simulation, reviewing errors, drills, backups, and offline use.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup, verification expectations, and passage contribution rules. The source repository is [GitHub: YeswanthArasavalli/typing_trainer](https://github.com/YeswanthArasavalli/typing_trainer).

## License

Released under the [MIT License](LICENSE). By contributing, you agree that your code and original synthetic passage text are contributed under the same license.
