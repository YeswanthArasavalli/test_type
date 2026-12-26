# Changelog

All notable changes to TYPE / AP — Typing Trainer are recorded here. The project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

- Timed continuous practice and endurance now report completion against the starting passage instead of the entire continuous reference, which previously displayed `0.0%` after a full timed attempt.
- Scored timed continuous attempts are no longer marked as insufficient for a performance result merely because the continuous reference spans the whole 350-passage library; the eligibility threshold uses the text a 60 WPM pace would cover in the active time, capped at the continuous reference length.

## [1.1.0] — 2026-12-25

### Added

- Saved local examination profiles: name and save a set of examination rules, load it again later, or delete it. The last-used rules load automatically when opening Exam Simulation.
- Local backup reminders on the dashboard when saved sessions were never backed up, the last backup is at least seven days old, or five or more new sessions have been saved since the last export. Settings shows the last local backup time.
- Plain-language glossary on the dashboard explaining gross WPM, net WPM, final-answer accuracy, historical entry accuracy, completion, corrected versus uncorrected mistakes, saved sessions versus interrupted examinations, and where data lives.
- Backup schema version 3 includes saved examination profiles while retaining compatibility with schema version 1 and 2 backups.
- `npm run verify:live` deployment check covering security headers, PWA manifest and icons, service worker, the AI endpoint, self-hosted fonts, same-origin-only requests, console errors, practice persistence after reload, and responsive overflow.
- Content-quality tests for the 350-passage library (unique IDs/titles/text, provenance, lengths, whitespace, and absence of placeholder or contact data).
- Chromium end-to-end coverage for the dashboard glossary, backup reminder/export flow, and saving, loading, persisting, and deleting examination profiles; included in `test:e2e:fast`.

### Changed

- Sidebar navigation is grouped into Practice, Exam & skills, Library & insights, and History & settings labels while keeping all destinations visible and reachable on mobile.
- Candidate guide now describes saved examination profiles and backup reminders.
- Lint now treats warnings as errors and also covers the `scripts/` directory.
- Strengthened passage title uniqueness in the generated practice library.

## [1.0.0] — 2026-12-25

First open-source release of the local-first typing practice tool for court, legal, and administrative passage work.

### Added

- Local-first practice, timed practice, accuracy practice, targeted drills, endurance sessions, and configurable examination simulation backed by IndexedDB (schema version 4) with no account or backend requirement.
- Versioned JSON backup and restore, CSV history export, performance summary export, custom passages, and a 350-passage original synthetic library.
- Shared scoring evidence across practice and examination modes, with optional practice-only penalty profiles and historical versus final-answer accuracy reporting.
- Plain-language mistake report with readable labels, explanations, and a legend instead of raw taxonomy codes.
- Scrollable, focusable passage previews and examination references, readable examination configuration summaries, and saved score details in practice history.
- Library search, filtering, pagination/virtualization, keyboard-accessible dialogs, and responsive layouts down to 320 pixels.
- In-app candidate guide covering the two-Enter rule, result interpretation, backups, examinations, privacy, offline use, and limitations.
- First-run “Start here” path on the empty dashboard and an accessible delete-all-data confirmation dialog.
- Storage-protection status in Settings with a user-triggered request for persistent browser storage.
- Installable progressive web app: web app manifest, 192/512/maskable/apple-touch icons, and a service worker that precaches the shell, built assets, self-hosted fonts, manifest, and icons.
- Self-hosted DM Sans, DM Mono, and Manrope fonts through Fontsource; the app makes no third-party font or CDN requests.
- Root error boundary that explains local records remain saved and offers a reload action.
- Production security headers and Content Security Policy for Vercel deployments, mirrored for local production previews.
- Automated accessibility checks (axe-core WCAG 2.0/2.1/2.2 A/AA), keyboard and dialog tests, PWA/manifest tests, security-header tests, and a Firefox production-preview smoke suite.
- Unit-test coverage reporting with baseline thresholds, an expanded CI workflow (audit, coverage, Chromium accessibility/quality smoke, production preview security, and Firefox smoke), Dependabot configuration, issue and pull-request templates, security policy, code of conduct, and accessibility statement.

### Changed

- Increased small interface text, darkened low-contrast colors, enlarged checkbox and dialog controls, and added a skip-to-main-content link and visible focus styles.
- Replaced Google Fonts with bundled, offline-capable font files.
- Expanded the practice library window and improved continuous timed continuation, passage-boundary tracking, and reference following.
- Clarified copy, pluralization, empty states, and examination navigation, including a return path from examination setup and safer resume focus behavior.

### Fixed

- Prevented stale passage previews from showing after passage selection or generation changes.
- Preserved final answers and scoring evidence consistently between live metrics and submitted results.
- Kept custom passage text snapshots and saved history stable after a passage is edited or deleted.
- Removed raw taxonomy symbols and unclear labels from candidate-facing mistake feedback.
- Corrected delete-all-data, restore, and custom-passage flows to avoid ambiguous destructive actions.
- Corrected low-contrast labels, small checkboxes, hidden preview scrollbars, and keyboard focus loss after dialogs.

### Security

- Optional AI passage generation remains disabled unless server-side `AI_PROVIDER_ID`, `AI_MODEL`, `AI_BASE_URL`, `AI_API_KEY`, and `AI_ACCESS_KEY` are configured. Credentials are never exposed through `VITE_*` variables.
- Added Content Security Policy, frame denial, nosniff, referrer policy, permissions policy, HSTS, and cache controls for deployment.
- See [SECURITY.md](SECURITY.md) for vulnerability reporting.

### Documentation

- Added [accessibility statement](docs/accessibility.md), [SECURITY.md](SECURITY.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and contribution templates.
- Updated README and CONTRIBUTING with verification commands, browser support, PWA/offline behavior, privacy, and limitations.
