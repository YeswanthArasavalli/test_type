# TestType — Typing Exam Simulator

**Practice under pressure. Improve with precision.**

🔗 **Live App:** [test-type-blush.vercel.app](https://test-type-blush.vercel.app/) · 📦 **Version:** `v1.0.0` · 📄 **License:** [MIT](LICENSE)

**100% local. Offline-ready. No login.** TestType is a free, open-source typing exam simulator for Indian government and court typing tests, including AP High Court, SSC CGL DEST, SSC CHSL, and RRB NTPC CBTST. Everything runs in your browser: your practice history and settings stay on your device, with no account, no tracking, and no backend required for ordinary practice. After the first successful load it works offline as an installable progressive web app.

> **Practice simulation — not an official exam portal.** Rules and cutoffs can vary by year and region; always check your current official notification. Not affiliated with any court or recruitment authority. Every built-in passage is original synthetic practice material, not an official examination question, judgment, or record. Practice metrics are not official scoring rules.

## Highlights

- **Truly local and private:** practice records live in your browser's IndexedDB and preferences in LocalStorage. No login, no server, no analytics, and no third-party requests.
- **One-click exam presets:** AP High Court, SSC CGL DEST, SSC CHSL, and RRB NTPC CBTST start with their rules pre-applied and report PASS or FAIL with reasons.
- **Quick timed practice:** start a 1, 5, or 10-minute timed session directly from Timed Tests.
- **Clear results:** five core outcomes (Net WPM, Accuracy, Errors, Backspaces, Time), a plain-English aligned Mistake Review, and expandable Detailed Forensics. Exam presets show their own error total (including half mistakes and split words) and preset-only forensics instead of generic practice scoring.
- **Safe local data:** visible Backup & restore controls, downloadable JSON backups, reminders when a backup is due, and a merge-by-ID restore that never wipes existing records.
- **Three focused screens:** **Typing Practice** (untimed skill-building), **Timed Tests** (speed and stamina benchmarking), and **Exam Simulation** (exam-hall conditions with one-click presets), so each page has one clear job.
- **Hard-copy mode:** practise from a printed sheet in any mode. The passage stays visible on screen for checking, and completed sessions are tagged On-Screen or Hard Copy in history and analytics.
- **1,000-passage library in four tiers:** 44 Very Short, 600 Short, 306 Medium, and 50 genuine Long passages (450+ words) across legal drafting, news and editorials, government circulars, formal business correspondence, and general formal English.
- **Offline PWA:** installable on desktop, with self-hosted fonts, a service worker, and the complete 1,000-passage synthetic library bundled locally.

## Three screens with one job each

- **Typing Practice — untimed skill-building:** relaxed single-passage practice with an elapsed timer, live feedback and highlighting on by default, Pause / Restart, auto-scroll, and a Mistake Review at the end. It deliberately has no exam preset cards, duration dropdown, or timed start buttons.
- **Timed Tests — speed and stamina:** choose a 1, 5, or 10-minute quick start or a custom duration, pick a scoring profile, and type with auto-scroll and live feedback. The run automatically continues through unused passages until the timer expires; it has no exam preset cards.
- **Exam Simulation — exam-hall conditions:** starts with the four one-click exam preset cards, followed by a collapsed **Custom exam rules builder and saved local profiles** section for state, district, or departmental patterns. Blind feedback, manual scroll, and no mid-test pause or restart remain the defaults. Passage selection and the Start button stay outside the collapsible section so a custom exam can still be configured directly.

## One-click exam presets

The **Exam Simulation** screen opens with four one-click simulation cards that pre-apply each exam's timer, feedback, and keyboard rules. Every preset starts with blind feedback by default and shows a PASS or FAIL result with the exact criteria that passed or failed. Only the remaining time and the controls that matter are shown during a session. Choose **Normal (On-Screen)** or **Hard Copy** above the cards, or filter the passage list by Hard Copy passages.

> **Practice simulation — not an official exam portal.** Rules and cutoffs can vary by year and region; check your official notification.

- **AP High Court (Typist / Copyist):** 10 minutes of continuous text with no paragraph breaks and a 450-word cap; 5 characters = 1 word; an accidental space inside a word counts as a separate word; Net WPM with error deduction, target 35–45 Net WPM (PASS at 35+); Backspace, Ctrl, and Arrow keys are disabled and Delete and Paste are blocked. An optional 1–2 minute keyboard-check warm-up is strictly disposable: it is never saved to session history and never counts toward analytics or streaks.
- **SSC CGL (DEST):** 15 minutes to type 2,000 key depressions (~27 WPM); split-screen passage above the typing area, manual scroll, and no live error highlighting; Backspace and arrows are allowed while Copy and Paste are blocked; full mistakes count 1.0 and half mistakes 0.5. A simple Category/Cutoff selector applies the UR (5%) or Reserved (7%) error cutoff.
- **SSC CHSL (LDC / JSA):** 10 minutes to type 1,750 key depressions (35 WPM); the same split-screen, manual-scroll, blind-feedback, and keyboard rules as SSC CGL; full mistakes count 1.0 and half mistakes 0.5. The Category/Cutoff selector applies the UR (7%) or Reserved (10%) error cutoff.
- **RRB NTPC (CBTST):** 10 minutes; split-screen with zero word or error highlighting and manual scroll; Backspace, Delete, Arrow keys, Copy, and Paste are disabled; typed from the start with a minimum of 300 words / 1,500 keystrokes (auto-disqualified below that) and 30 Net WPM required to qualify. If you finish the passage early, retype from the start. Scoring uses Total Mistakes = Full + Half ÷ 2, Error Relaxed = 0.05 × Total Words Typed, Final Mistakes = max(0, Total Mistakes − Error Relaxed), and Net WPM = max(0, (Total Words Typed − (Final Mistakes × 10)) ÷ 10).

Browser restrictions cannot enforce operating-system policy or prevent deliberate external input. Use these presets as realistic practice, not as an official exam portal.

## Quick timed practice

On the **Timed Tests** screen, **Quick timed practice** offers 1-minute, 5-minute, and 10-minute starts in one click alongside a custom session length and scoring profile selector. Timed runs start with the selected passage, continue through unused passages in the selected category and difficulty, and then continue through the rest of the 1,000-passage library without repeating text.

## Hard-copy passages

Real exams often ask candidates to type from a printed sheet. When you create a custom passage you can answer **“Do you have a hard copy of this passage?”** (Yes or No). Every mode — Typing Practice, Timed Tests, Exam Simulation, and Custom Passages — lets you choose **Normal (On-Screen)** or **Hard Copy**. In Hard Copy mode the passage is **not hidden**: it stays visible on screen so you can glance and verify while typing from your printed sheet. The Passage Library and every passage picker mark hard-copy passages with a **Hard Copy** badge and provide a dedicated **Hard Copy filter** (All / On-Screen / Hard Copy). Completed sessions are tagged **On-Screen** or **Hard Copy** in Practice History, saved details, and Analytics, and the tag is preserved in JSON backup and restore. Built-in passages default to On-Screen until you create or edit a custom passage marked as Hard Copy.

## 1,000-passage library

The library contains exactly 1,000 original synthetic practice passages in four length tiers:

| Tier | Count | Typical length |
| --- | ---: | --- |
| Very Short | 44 |under 50 words |
| Short | 600 | 50–90 words across five curated categories |
| Medium | 306 | roughly 100–1,500 words |
| Long | 50 | 450–620 words, suitable for 10–15 minute simulations |

The 650 added passages are balanced across five categories, with 130 passages in each: **Legal & Court Drafting**, **News Articles & Editorials**, **Government Circulars & Official Notices**, **Formal Business & Office Correspondence**, and **General Formal English**. They are written as realistic exam-grade material — case summaries, court orders, editorials, office memoranda, tenders, audit summaries, banking reports, essays, and civic passages — rather than repetitive templates. The original 350 passages were kept and reclassified: the 44 former Short passages became Very Short and the 306 former Long passages became Medium. A validation test checks the total count, tier word ranges, category balance, unique IDs, titles, and texts, and absence of repeated opening templates.

## Results built for real candidates

Every result leads with the five core outcomes — **Net WPM**, **Accuracy**, **Errors**, **Backspaces**, and **Time** — plus a clear result status:

- Exam presets show **PASS** or **FAIL** with the exact failed criteria and the practice-simulation disclaimer. Their **Net WPM** and **Errors** core outcomes use the preset's own calculation, so the **Errors** card shows the exact preset error total (AP High Court errors including split words; SSC/RRB full and half mistakes, with a half mistake contributing 0.5) and matches the verdict. Exam preset results hide generic practice scoring and target-satisfaction blocks, so a failing exam never displays a conflicting 100/100 or "Target speed: Met".
- Practice shows whether the attempt is a scored practice result, no-penalty practice, or **Not counted** because it was too short to be a meaningful performance result.

Directly below, **Mistake Review** explains mistakes in plain English (omission, substitution, addition, spacing, capitalization, and punctuation) instead of raw taxonomy codes. Character and word differences use aligned comparisons, so shifted text stays aligned instead of cascading into later errors. Joined or split words (for example `A clear` typed as `Aclear`, or `clear` typed as `cl ear`) are reported once as a spacing error with the missing or extra space counted once. An omitted or repeated whole word is reported as one missing or extra word instead of a burst of character errors.

Deeper evidence is hidden behind **Show Detailed Forensics** (closed by default). For generic practice it includes completion, gross WPM, historical entry accuracy, entry events, corrected and uncorrected mistakes, active duration, score formula and penalty breakdown, configuration snapshot, reference versus answer, weakness evidence, detailed mistake analysis, and word differences. Exam preset forensics shows the preset calculation instead of generic practice blocks. Uncorrected mistakes are reconciled to the final aligned error count (including omitted and extra words), keeping entry events, corrected mistakes, uncorrected mistakes, answer errors now, and historical accuracy consistent; an answer with remaining errors cannot report 100% historical accuracy. **Practice again** and **Choose another passage** stay easy to reach.

Practice history also distinguishes scores produced by earlier versions: records without current scoring provenance are marked **Legacy record**, excluded from personal bests and averages, and can be recalculated with **Recalculate using current rules** when their raw inputs are sufficient (otherwise they show **Legacy record (cannot recompute)**). Legacy records are never deleted or silently rewritten.

## Your data stays on your device

Practice sessions, examination records, custom and approved AI-generated passages, and training-plan completions are stored in IndexedDB database `ap-typing-trainer`, schema version 4. Opening the database from the prior version 2 adds the custom passage and plan completion stores while retaining existing session and examination records; opening version 3 raises the schema version without rewriting records. Older sessions without entry-event evidence remain readable, their historical entry accuracy is marked unavailable, and no event history is reconstructed. New sessions store the passage text snapshot so later passage edits or deletion do not change the historical reference. Preferences use `ap-typing-settings-v1` in LocalStorage. Named examination rule profiles use `ap-typing-exam-profiles-v1`, and the local backup reminder uses `ap-typing-backup-status-v1`. Optional AI Passage Lab provider settings (Base URL, API key, and Model ID) use `ap-ai-provider-v1` in LocalStorage.

**Backup & restore** is visible near the top of Settings, with an entry card on the dashboard. Use **Download backup** to export a versioned JSON backup (backup schema version 3). Backups include practice history, examination records, saved examination profiles, custom and approved generated passages, training-plan completions, preferences, and backup-status metadata. Restore uses a real **Choose backup file** picker, validates the whole file, and previews record counts before the confirmed, non-destructive merge. Older schema version 2 and schema version 1 backups remain importable. Matching stable IDs are skipped and existing values are kept. AI provider settings and the legacy server-side AI credentials/access key are never backed up. CSV history and performance summary exports are also available.

Because backup-status metadata is included in the backup, restoring after clearing browser data does not reset the reminder to "never backed up" or re-trigger it immediately. The dashboard reminds candidates after 10 new saved sessions since the last backup or when the last backup is at least seven days old. **Remind me later** snoozes the reminder for 5 sessions or 7 days, and **Dismiss** hides it until a later backup. Deleting all local data requires confirmation and offers a backup prompt first.

Settings also shows whether the browser reports persistent storage and lets you request it. Persistent storage reduces the chance of browser eviction under disk pressure, but it is not a backup: export backups regularly. Clearing browser site data removes the local copy; backups are needed to transfer to another device, and offline use does not synchronize devices.

The shell and static assets are cached after a successful online load. IndexedDB continues to hold passages and results offline.

## Run locally

Requires Node.js 22 or newer.

```powershell
npm install
npm run dev
```

The app runs in the browser and stores practice records in IndexedDB and preferences in LocalStorage. No account, backend, or AI service is required for ordinary practice.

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

`npm test` runs the Vitest unit suite, including aligned mistake review, joined/split spacing, omitted/repeated words, ledger reconciliation, the `mode × duration × profile` scoring matrix, and exam preset checks. `npm run test:coverage` adds a V8 coverage report in `coverage/` (git-ignored) and enforces baseline thresholds; pure logic modules are unit tested while React screens are covered by Playwright. `npm run test:e2e:fast` runs the Chromium practice, local-feature, release-fix, accessibility, and quality specs. `npm run test:e2e` runs the full Playwright suite; it is intentionally thorough and includes real-time 5-minute and 10-minute session tests, so a full run takes roughly 20–25 minutes. The suite includes release guardrails at `1366×768` covering first-screen visibility, progressive-disclosure results, exam result error and verdict consistency, legacy-record exclusion, backup metadata round-trips, and the disposable AP High Court warm-up. Screenshots produced by the E2E suite are written to the git-ignored `test-results/qa-evidence` directory, so test runs do not modify tracked `qa/` evidence.

Install browsers once with `npx playwright install chromium`. For the optional Firefox production-preview smoke suite (`npm run test:e2e:firefox`), also install Firefox with `npx playwright install firefox`.

To verify the production security headers and Content Security Policy locally, build first, then run the preview suite:

```powershell
npm run build
$env:E2E_PREVIEW = '1'; npx playwright test e2e/security.spec.ts e2e/quality.spec.ts
```

In Git Bash use `E2E_PREVIEW=1 npx playwright test e2e/security.spec.ts e2e/quality.spec.ts`. The preview server applies the same headers as `vercel.json`, and `e2e/security.spec.ts` fails on console or CSP errors.

`npm run verify:live` checks the deployed app at `https://test-type-blush.vercel.app` (override with `LIVE_URL`) for security headers, manifest and icons, service worker, the AI endpoint response, self-hosted fonts, zero cross-origin requests or console errors, a saved practice session that survives reload, and desktop/mobile overflow. It uses Playwright Chromium, so install Chromium first.

## Metric definitions

- **Character entry event:** a character added or substituted in the answer. Deletions are not entry events. Correct and incorrect event counts compare each newly entered character with the expected character at its edit position.
- **Backspaces:** deletion key presses recorded during the attempt. Backspaces are shown as a core outcome and included in optional scoring profiles.
- **Current answer length (`entered`):** number of characters currently present, including extras. **Final answer correctness:** current characters are aligned case-sensitively against the passage, so characters shifted by a deletion still match their aligned passage characters; substitutions, missing characters inside the attempted range, and extras are incorrect, and whole omitted or extra words are counted once at word level.
- **Final answer accuracy:** matching aligned characters ÷ (current answer length + missing units inside the attempted range, including omitted whole words); an omitted whole word counts once rather than as its separate characters. The UI shows `—` when no characters are present; numeric storage uses 0 in that case.
- **Historical typing accuracy:** correct entry events ÷ all entry events. The live and result screens show `—` when no event occurred.
- **Gross WPM:** all character entry events ÷ 5 ÷ active minutes. Deleted and retyped characters count again because they were typed again.
- **Accuracy-adjusted net WPM:** gross WPM × final answer accuracy, rounded to one decimal and clamped at zero or above.
- **Corrected mistakes:** incorrect entry events that remain in the historical ledger but are no longer present in the final answer. **Uncorrected mistakes:** final aligned answer errors still present, counting each omitted or extra whole word once and each remaining character difference once; for a grouped extra word, its physical characters count once at the word-error level rather than as separate corrected mistakes. Entry events, corrected mistakes, uncorrected mistakes, answer errors now, and historical accuracy are kept consistent, so remaining errors cannot coexist with 100% historical accuracy.
- **Answer errors now:** final aligned character differences (substitutions, extras, missing characters inside the attempted range, and spacing differences) plus omitted and extra whole words. Joined or split words contribute one spacing difference, not one error per surrounding character. **Error percentage:** answer errors now ÷ (current answer length + passage characters omitted inside the attempted range); with no input it is 0%.
- **Words typed:** floor(current answer length ÷ 5). **Completion:** characters reached ÷ reference length, capped at 100%; untyped characters are not counted as completed. Timed continuous practice and endurance measure completion against the starting passage length, before the run continues into the rest of the library. Single-passage practice, accuracy attempts, drills, and examination simulation measure completion against the passage itself.
- **Active typing duration:** wall-clock elapsed time after the first input, excluding paused intervals. Timed practice expires using elapsed-time calculations. A timed run starts with the selected passage, then continues through unused passages matching the selected category and difficulty, then through the remaining unused passages in the 1,000-passage library. Passage text is never repeated, and the run stops at the timer limit or when all unique material is exhausted. Untimed practice ends when its single selected passage is completed.

These are practice metrics and are not claimed to be official AP High Court or other examination scoring rules.

## Practice scoring

Practice is unscored by default ("No penalties"): errors are shown for learning, but no performance score is earned. Optional practice-only scoring profiles (**Standard**, **Competitive**, **Extreme**, and **Custom**) let candidates explore entry-event, character-error, and word-error penalty models with a full deduction breakdown and mistake tables. Joined or split words count once as spacing errors, omitted or repeated words count once at word level, and final aligned errors (including omitted and extra words) drive uncorrected-mistake charges; shifted text does not create cascading penalties. Unscored sessions are excluded from scored averages in analytics. The exam simulation and endurance modes expose the same scoring evidence with full parity.

A scored attempt is counted as a performance result only when it reaches at least max(10, 10% of the reference) characters. The reference is the passage length for single-passage attempts. Timed continuous practice and endurance use the text a 60 WPM pace would cover in the active time, capped at the continuous reference length, so a genuine timed attempt is not judged against the whole concatenated library. Shorter attempts still show a raw score but are flagged as insufficient ("Not counted") and excluded from performance averages.

Scores now carry explicit provenance (schema, app, and scoring-rule versions). Records created without that provenance are treated as legacy: they stay visible in history but are excluded from personal bests, averages, and score-profile statistics unless you explicitly recalculate them with current rules.

## Supported practice

- Untimed typing practice (**Typing Practice**) and timed tests with continuous, unique passage continuation across the full 1,000-passage library (**Timed Tests**), correction and event-ledger metrics, and optional practice-only scoring profiles.
- Quick 1/5/10-minute timed starts and one-click exam presets for AP High Court, SSC CGL DEST, SSC CHSL, and RRB NTPC CBTST, with blind feedback by default, PASS/FAIL results, and an optional disposable warm-up for AP High Court.
- Passage-boundary tracking with a windowed reference view and manual or automatic reference following for very long timed runs.
- Exam Simulation with four one-click presets at the top and a collapsed Custom exam rules builder and saved local profiles section for configurable duration, passage display, pause, and keyboard controls. The last-used rules still load automatically. Browser restrictions cannot enforce operating-system policy or prevent deliberate external input.
- Accuracy comparison, weakness-based drills, endurance practice, dashboard and filtered analytics that ignore unscored and legacy records.
- Custom passages and plain text import; all built-in material is synthetic.
- Local training recommendations, visible backup/restore with status reminders and snoozing, CSV export, a plain-language glossary of metrics, and offline practice after the first successful online load.
- Installable PWA manifest and icons, self-hosted fonts (no third-party font or CDN requests), a first-run "Start here" path, an in-app candidate guide, and keyboard-accessible dialogs with focus restoration.

Chrome and Chromium-based desktop browsers are the primary target. Firefox has a production-preview smoke check (`npm run test:e2e:firefox`); Safari has not been verified. Desktop physical-keyboard practice best reflects typing-test preparation. Mobile layouts support review and practice, but a virtual keyboard does not reproduce a physical examination keyboard. Presets are independent practice simulations: confirm the latest rules and cutoffs in your official notification.

## Build and deploy

```powershell
npm run build
npm run preview
```

The production bundle is emitted to `dist`. A live deployment is available at [test-type-blush.vercel.app](https://test-type-blush.vercel.app/).

The core app is a static progressive web app and can be served from any static host. AI Passage Lab's Bring Your Own Key workflow runs directly from the browser and needs no backend. The repository retains an optional legacy serverless route (`api/generate.ts`) for deployments that still configure server-side AI settings; the AI Passage Lab UI does not call it. Vercel project settings: project root `.`, framework Vite, install command `npm install`, build command `npm run build`, output directory `dist`, and the headers in `vercel.json`. Keep the legacy AI environment variables unset unless you intentionally use that route. Never commit provider credentials in `VITE_*` variables or client files; keys entered in AI Passage Lab are saved only in the user's browser storage as described below.

`vercel.json` sets a strict Content Security Policy. Scripts, styles, fonts, workers, and frames are limited to the same origin (no third-party scripts, fonts, or analytics); `connect-src` allows `'self'`, `https:`, and localhost loopback ports so user-triggered Bring Your Own Key provider requests can run. It also sets frame denial, nosniff, referrer and permissions policies, HSTS, no-store caching for `sw.js`, revalidation for the manifest, and immutable caching for fingerprinted icons. Local production preview uses the same headers, and `e2e/security.spec.ts` checks them. If you deploy elsewhere, reproduce equivalent headers over HTTPS; see [SECURITY.md](SECURITY.md).

The production build emits the web app manifest (`/manifest.webmanifest`), 192/512/maskable/apple-touch icons, and a service worker that precaches the shell, built assets, self-hosted font files, manifest, and icons. Offline use requires one successful online load so the service worker can install. Service worker updates wait until the user chooses the update action while no active session is running.

Use a current Chrome or Chromium-based browser and a physical keyboard for timed typing practice. Practice records and settings stay in that browser's local IndexedDB and LocalStorage; they do not sync across devices. Export and keep backups regularly.

## Optional: AI Passage Lab (Bring Your Own Key)

The AI Passage Lab is optional and kept separate from the local-first practice flow. Ordinary practice, presets, results, history, and backups do not require it. No AI provider request is made on page load, navigation, or tab switch; requests fire only when you explicitly click **Discover Models** or **Generate**.

Open AI Passage Lab and choose a quick Base URL preset — **OpenAI** (`https://api.openai.com/v1`), **OpenRouter** (`https://openrouter.ai/api/v1`), **Groq** (`https://api.groq.com/openai/v1`), or **Ollama (Local)** (`http://localhost:11434/v1`) — or **Custom** and enter any OpenAI-compatible API root. Base URLs must use `https://`, except local providers on `http://localhost` or `http://127.0.0.1`. Enter your own provider API key. A key is optional for localhost/127.0.0.1 providers such as Ollama and required for remote `https://` providers. The Base URL, API key, and Model ID are saved in this browser's LocalStorage under `ap-ai-provider-v1` so they are restored after a refresh. They are never sent to TestType, stored in IndexedDB, or included in `testtype-backup-*.json` exports. Use **Delete all local data** in Settings or clear site data to remove them. Discovered model lists are not saved; after refreshing, enter the saved model ID or click **Discover Models** again.

Click **Discover Models** to call `GET {baseUrl}/models` and pick a model from the sorted dropdown, or type a **Model ID** manually if the provider does not expose a model list. Click **Generate** to send the structured prompt to `POST {baseUrl}/chat/completions` directly from the browser; **Cancel generation** aborts the local request. The explicit consent notice explains that requests go directly from your browser to your chosen provider, that provider settings are saved only in this browser, and that no request is made automatically. If a local Ollama server blocks browser requests, start it with `OLLAMA_ORIGINS=*` to allow browser origins. Review the generated preview, mark **Hard Copy** on the printed-text question when applicable, approve the result, and save it as an AI-generated custom passage. Generation enforces the requested standardized length: the prompt states the target in characters and approximate English words, the output-token budget scales with the target, a response that is too short triggers one automatic regeneration with feedback, and a response that is too long is trimmed at a sentence boundary to at most 110% of the target. If the regenerated response is still below 80% of the target, no passage is returned.

Providers must allow browser CORS requests for their API endpoints, and requests are subject to that provider's terms, rate limits, and billing. Automated tests mock the provider endpoints; no real API calls are made in CI. `.env.example` documents the optional legacy server-side proxy (`api/generate.ts`) retained for deployments that still configure server-side AI settings; the AI Passage Lab UI does not use or require it.

## Accessibility

The interface targets WCAG 2.2 Level AA. Automated axe checks cover core screens, active practice, examination setup, and passage preview dialogs; keyboard tests cover skip navigation, focusable passage references, dialogs, Escape handling, and focus restoration. See [docs/accessibility.md](docs/accessibility.md) for the accessibility statement, measures, and known limitations (including that a formal audit with assistive-technology users has not been completed).

## Candidate guide

Candidates can open **Guide** in the top bar for an in-app walkthrough of the two-Enter rule, result interpretation, backups, examination simulation, privacy/offline use, and limitations. See also [qa/candidate-guide.md](qa/candidate-guide.md) for a longer walkthrough of goals, daily practice, scoring profiles, timed continuation, examination simulation, reviewing errors, drills, backups, and offline use.

## Security and project policies

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Release history is recorded in [CHANGELOG.md](CHANGELOG.md). The tracked `qa/` directory retains curated historical verification evidence; new automated runs write to git-ignored `test-results/` and `coverage/`.

## Known limitations

- This is an independent practice tool, not an official examination platform or scoring authority.
- Preset rules and cutoffs are practice simulations and can change between exam cycles; always rely on the current official notification.
- Automated accessibility checks are not a substitute for a full audit with assistive-technology users; Safari is not verified.
- Browser storage is local to one browser profile. Persistent storage reduces eviction risk but does not replace backups, and clearing site data removes local records.
- Optional AI Passage Lab requires a connection to your chosen provider, which must allow browser CORS requests; ordinary practice works without it.
- Browser restrictions cannot enforce operating-system policy or prevent deliberate external input during examination simulation.

## Contributing

Built solo, and contributions are welcome. If you spot a bug, notice an updated exam rule or cutoff, or want to improve the simulator, feel free to open an issue or submit a pull request. See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup, verification expectations, and passage contribution rules. The source repository is [GitHub: YeswanthArasavalli/test_type](https://github.com/YeswanthArasavalli/test_type).

## License

Released under the [MIT License](LICENSE). By contributing, you agree that your code and original synthetic passage text are contributed under the same license.
