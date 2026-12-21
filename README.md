# TYPE / AP — Typing Trainer

A local-first typing practice application for sustained English, legal, court, and administrative passage work. Every library entry is synthetic practice material and is not an official examination question.

## Run locally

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
- **Active typing duration:** wall-clock elapsed time after the first input, excluding paused intervals. Timed practice expires using elapsed-time calculations. A timed run uses the selected passage followed by each of the other 49 passages once; it never silently repeats a short passage. Untimed practice ends when its single selected passage is completed.

These are practice metrics and are not claimed to be official AP High Court scoring rules.

## Local data and privacy

Practice sessions, examination records, custom and approved AI generated passages, and training plan completions are stored in IndexedDB database `ap-typing-trainer`, schema version 3. Opening the database from the prior version 2 adds the custom passage and plan completion stores while retaining existing session and examination records. Older sessions without entry-event evidence remain readable and their historical entry accuracy is marked unavailable; no event history is reconstructed. New sessions store the passage text snapshot so later passage edits or deletion do not change the historical reference. Preferences use `ap-typing-settings-v1` in LocalStorage.

Use **Settings → Download backup** to export a versioned JSON backup. Restore validates the whole file and previews record counts before the confirmed, non-destructive merge. Matching stable IDs are skipped; existing values are retained. API credentials and the temporary AI access key are not backed up. CSV history and performance summary exports are available from the app. Clearing browser site data removes the local copy; backups are needed for transfer to another device. Offline support does not synchronize devices.

The shell and static assets are cached after a successful online load. IndexedDB continues to hold passages and results offline. AI generation requires connectivity. Service worker updates wait until the user chooses the update action while no typing or Phase 2 session is active. The AI route uses server-only `AI_PROVIDER_ID`, `AI_BASE_URL`, `AI_MODEL`, and `AI_API_KEY`, plus a private `AI_ACCESS_KEY` (32 or more characters); see `.env.example`. Configure these only in the deployment environment. The route's in-memory per-IP rate limit is best effort and is not global quota enforcement across serverless instances. No provider request is made unless a user deliberately generates a passage; live provider access was not configured for Phase 3 verification.

## Supported practice

- Normal and timed typing practice, including correction and event-ledger metrics.
- Generic examination simulation with configurable duration, passage display, pause and keyboard controls. Browser restrictions cannot enforce operating-system policy or prevent deliberate external input.
- Accuracy comparison, weakness-based drills, endurance practice, dashboard and filtered analytics.
- Custom passages and plain text import; all built-in material is synthetic.
- Local training recommendations, backup/restore, CSV export, and offline practice after the first successful online load.

Chrome and Chromium based desktop browsers are the primary target. Desktop physical-keyboard practice best reflects typing-test preparation. Mobile layouts support review and practice, but a virtual keyboard does not reproduce a physical examination keyboard. No official AP High Court preset or official scoring rule is claimed; configure the generic simulation from the candidate's current official instructions when available.

## Production build

```powershell
npm run build
npm run preview
```

The production bundle is emitted to `dist`. The private source repository is [GitHub: YeswanthArasavalli/typing_trainer](https://github.com/YeswanthArasavalli/typing_trainer), default branch `main`. The existing production URL supplied by the owner is [typing-trainer-blush.vercel.app](https://typing-trainer-blush.vercel.app/). Its owning Vercel project and deployed commit are pending verification because the connected account exposes only an unrelated PrepOS project. No replacement Vercel project is authorized.

Vercel project settings: project root `.`, framework Vite, install command `npm install`, build command `npm run build`, output directory `dist`; `api/generate.ts` is deployed as a serverless function. Keep AI environment variables unset to preserve the disabled state. Never put provider credentials in `VITE_*` variables or client files. Live AI requests require separate authorization.

Use a current Chrome or Chromium based browser and a physical keyboard for timed typing practice. Practice records and settings stay in that browser's local IndexedDB and LocalStorage; they do not sync across devices. Export and keep backups regularly. Offline use requires one successful online load so the service worker can cache the application shell and assets.

## Candidate guide

See [qa/candidate-guide.md](qa/candidate-guide.md) for a short walkthrough of goals, daily practice, examination simulation, reviewing errors, drills, backups, and offline use.
