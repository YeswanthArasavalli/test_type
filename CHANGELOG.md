# Changelog

All notable changes to TestType — Typing Exam Simulator are recorded here. The project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-12-27

**Practice under pressure. Improve with precision.**

First public open-source release of TestType — Typing Exam Simulator, a local-first typing exam simulator for Indian government and court typing tests.

### Added

- **Three focused screens:** **Typing Practice** for untimed skill-building, **Timed Tests** for timed speed and stamina benchmarking with quick 1/5/10-minute starts and continuous unique-passage continuation, and **Exam Simulation** for exam-hall conditions.
- **One-click exam presets** for AP High Court (Typist / Copyist), SSC CGL (DEST), SSC CHSL (LDC / JSA), and RRB NTPC (CBTST), with pre-applied timing, feedback, keyboard, and cutoff rules and a PASS/FAIL result that lists each failed criterion. AP High Court includes a strictly disposable 1–2 minute keyboard-check warm-up that is never saved to history, analytics, or streaks.
- **Collapsible custom exam rules builder and saved local profiles** on Exam Simulation, with the last-used rules loading automatically and passage selection and Start remaining directly reachable.
- **Hard-copy passage mode** across Typing Practice, Timed Tests, Exam Simulation, and Custom Passages. Choose Normal (On-Screen) or Hard Copy; in Hard Copy mode the passage deliberately stays visible on screen for checking while typing from a printed sheet. Custom passage creation asks “Do you have a hard copy of this passage?”, the library and passage pickers show Hard Copy badges and a dedicated Hard Copy filter, and completed sessions are tagged On-Screen or Hard Copy in Practice History, saved details, Analytics (with source filter), and JSON backups.
- **1,000-passage original synthetic library in four length tiers:** 44 Very Short, 600 Short (50–90 words), 306 Medium, and 50 Long (450–620 words, suitable for 10–15 minute simulations), spread across 13 categories including five new balanced categories — Legal & Court Drafting, News Articles & Editorials, Government Circulars & Official Notices, Formal Business & Office Correspondence, and General Formal English — with 130 exam-grade passages each.
- **Scoring evidence and practice profiles:** shared scoring evidence between practice and examination modes, optional practice-only penalty profiles (Standard, Competitive, Extreme, Custom) with deduction breakdowns, explicit score provenance (schema, app, and scoring-rule versions), and “Recalculate using current rules” for legacy records whose raw inputs are sufficient. Legacy records stay visible but are excluded from personal bests and averages.
- **Clear result summaries** leading with Net WPM, Accuracy, Errors, Backspaces, and Time, plus Result Status, a plain-English Mistake Review, and collapsed Detailed Forensics (completion, gross WPM, historical entry accuracy, entry events, corrected/uncorrected mistakes, score formula, configuration snapshot, reference vs. answer, weakness evidence, and word differences).
- **Library tools:** search, category/difficulty/tier/hard-copy filtering, paged counts with thousands separators, focusable and scrollable passage previews, and keyboard-accessible dialogs.
- **Safe local data:** IndexedDB storage (schema version 4) with no account or backend, versioned JSON backup and restore (backup schema version 3, compatible with schema versions 1 and 2), merge-by-ID restore that preserves existing records, CSV history export, performance summary export, custom passages with stable snapshots, backup reminders with snoozing, and visible backup-status metadata in Settings and restores.
- **Candidate support:** in-app candidate guide, plain-language glossary, first-run “Start here” path, readiness/weakness drills, training-plan completions, local training recommendations, and a confirmed delete-all-data flow that offers a backup first.
- **Installable offline PWA:** web app manifest, 192/512/maskable/apple-touch icons, service worker precaching the shell, built assets, self-hosted fonts, manifest, and icons, plus self-hosted DM Sans, DM Mono, and Manrope fonts with no third-party font or CDN requests.
- **Production safety:** root error boundary that explains local records remain saved and offers reload, plus Vercel security headers and a same-origin Content Security Policy mirrored in local preview.
- **Automated verification:** Vitest unit suite covering scoring, mode × duration × profile matrix, passage corpus (exact 1,000 count, tier counts and word ranges, category balance, uniqueness, no repeated opening templates), hard-copy behavior, backup round-trips, analytics, provenance, and recalculation; accessibility (axe-core WCAG 2.0/2.1/2.2 A/AA), keyboard, dialog, PWA, security-header, and 1366×768 Playwright guardrail suites; Firefox production-preview smoke; coverage reporting with thresholds; CI workflow; clean lint with warnings as errors; and `npm run verify:live`.

### Changed

- Sidebar navigation is grouped into Practice, Exam & skills, Library & insights, and History & settings while keeping every destination visible and reachable on mobile.
- Existing 350 passages were retained and reclassified without deletion: 44 former Short passages became Very Short and 306 former Long passages became Medium.
- Library and custom-passage counts format 1,000 with a thousands separator consistently.
- Exam Simulation defaults to blind feedback, manual scroll, and no mid-test pause or restart, with a Hard Copy override that keeps the passage visible.
- Timed runs start with the selected passage, continue through unused matching passages, then through the rest of the 1,000-passage library without repeating text; completion and scoring eligibility are measured against the starting passage length.
- Strengthened passage title uniqueness and improved continuous timed continuation, passage-boundary tracking, and reference following.
- Increased small interface text, darkened low-contrast colors, enlarged checkbox and dialog controls, and added a skip-to-main-content link and visible focus styles.
- Clarified copy, pluralization, empty states, and examination navigation, including a return path from examination setup and safer resume focus behavior.

### Fixed

- Prevented stale passage previews from showing after passage selection or generation changes.
- Preserved final answers and scoring evidence consistently between live metrics and submitted results.
- Kept custom passage text snapshots and saved history stable after a passage is edited or deleted.
- Removed raw taxonomy symbols and unclear labels from candidate-facing mistake feedback.
- Corrected delete-all-data, restore, and custom-passage flows to avoid ambiguous destructive actions.
- Restored exam preset card hierarchy on Exam Simulation: solid full-width primary start buttons, bordered select inputs, scannable metadata lines, aligned card actions, clear grid spacing, and a single readable practice-simulation disclaimer.
- Corrected low-contrast labels, small checkboxes, hidden preview scrollbars, and keyboard focus loss after dialogs.

### Security

- Optional AI passage generation remains disabled unless server-side `AI_PROVIDER_ID`, `AI_MODEL`, `AI_BASE_URL`, `AI_API_KEY`, and `AI_ACCESS_KEY` are configured. Credentials are never exposed through `VITE_*` variables and are never included in backups.
- Added Content Security Policy, frame denial, nosniff, referrer policy, permissions policy, HSTS, and cache controls for deployment.
- See [SECURITY.md](SECURITY.md) for vulnerability reporting.

### Documentation

- Added [accessibility statement](docs/accessibility.md), [SECURITY.md](SECURITY.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), issue and pull-request templates, and Dependabot configuration.
- Updated README and CONTRIBUTING with the 1,000-passage library, Hard-Copy mode, separated screens, verification commands, browser support, PWA/offline behavior, privacy, and limitations.
