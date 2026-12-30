# TestType — Typing Exam Simulator: Project Overview & Build Notes

> **Practice under pressure. Improve with precision.**

## What This Project Is

**TestType — Typing Exam Simulator** is a free, open-source, local-first web application for practising Indian government and court typing tests — including **AP High Court**, **SSC CGL DEST**, **SSC CHSL**, and **RRB NTPC CBTST**.

It runs entirely in the browser, works offline as an installable PWA after the first load, stores practice history and preferences on-device, and requires no login or backend for ordinary practice.

---

## Why It Was Built

Most typing sites are generic speed tests: they measure WPM but do not mirror real exam rules, penalties, keyboard restrictions, or cutoff logic. Candidates preparing for these exams need:

- **Exam-specific simulation** — accurate duration, word/keystroke rules, error penalties, and PASS/FAIL criteria.
- **Privacy and ownership** — practice history stays on the candidate’s device, not a cloud account.
- **Offline reliability** — usable without internet or subscriptions.
- **Honest practice** — clearly labelled as a practice simulation, not an official exam portal.
- **Actionable feedback** — not just a WPM number, but mistakes explained in plain English with detailed forensics available on demand.

---

## What Was Built

### Three Focused Screens

1. **Typing Practice** — untimed skill-building with live feedback, pause/restart, and Mistake Review.
2. **Timed Tests** — quick 1/5/10-minute starts, custom duration, scoring profiles, and continuous passage continuation.
3. **Exam Simulation** — four one-click presets with their rules pre-applied, PASS/FAIL verdicts with exact reasons, plus a collapsed custom rules builder and saved local profiles.

### Core Features

- **Hard Copy mode across all modes** — passages stay visible while typing from a printed sheet, with Hard Copy badges, dedicated filters, and session tagging.
- **1,000-passage synthetic library** — organized into four length tiers and 13 categories, including 50 genuine long passages for 10–15 minute simulations.
- **Candidate-first results** — five core outcomes (Net WPM, Accuracy, Errors, Backspaces, Time), plain-English aligned Mistake Review, and collapsed Detailed Forensics. Exam presets report their own error total (including full/half and split-word mistakes) on the core ERRORS card and show preset-only forensics instead of generic practice scores. Mistake Review aligns shifted text, counts joined or split words once as spacing errors, and counts omitted or repeated words once at word level.
- **Local data safety** — IndexedDB storage, JSON backup/restore with merge-by-ID, backup reminders, CSV exports, schema migration support, and legacy-record handling.
- **PWA / offline support** — self-hosted fonts, service worker caching, installable manifest, and zero third-party requests.
- **Optional AI Passage Lab (BYOK)** — connect any OpenAI-compatible provider directly from the browser (OpenAI, OpenRouter, Groq, Ollama, or a custom Base URL), discover models or enter a Model ID manually, generate synthetic passages, and save with Hard Copy tagging. Base URL, API key, and Model ID are saved in this browser's LocalStorage so they survive refreshes; they are never sent to TestType, stored in IndexedDB, or included in backups. No AI request fires on load or navigation; ordinary practice never requires it.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS, IndexedDB, PWA (Service Worker + Web Manifest), Vitest (448 unit tests), Playwright (E2E at 1366×768), oxlint, and Vercel deployment config with CSP/security headers.

---

## Passage Library at a Glance

| Tier | Count |
| --- | ---: |
| Very Short | 44 |
| Short | 600 |
| Medium | 306 |
| Long | 50 |
| **Total** | **1,000** |

**13 Categories Total:**
- **8 canonical categories (350 passages):** General English, Legal English, Court Proceedings, Judgments and Orders, Government Administration, Official Correspondence, Statutory and Constitutional, Technical and Financial.
- **5 newly curated categories (650 passages — 130 each):** Legal & Court Drafting, News Articles & Editorials, Government Circulars & Official Notices, Formal Business & Office Correspondence, General Formal English.

---

## How Timed & Exam Sessions Behave

### Timed Tests — Normal (On-Screen)
Automatically continues into another passage until the timer ends; it does not stop or submit after the first passage.
- The selected passage comes first, followed by unused passages from the same category/difficulty, then the rest of the 1,000-passage library.
- Passages are joined into one continuous reference with `\n\n` boundaries; text is never repeated.
- The timer, answer, metrics, and scoring continue across boundaries (`Passage 2 of N`).
- The session finishes only when the timer expires or all unique available passages are exhausted.

### Timed Tests — Hard Copy Mode
Uses the same auto-continuation mechanism, filtered strictly to passages marked **Hard Copy**.
- Built-in passages default to On-Screen (`hardCopy: false`).
- With multiple custom Hard Copy passages, a 10-minute test continues through them until time expires or the pool is exhausted.
- With only one short Hard Copy passage, typing to its end finishes early (`content-complete`) rather than mixing in on-screen passages.

### Exam Simulation Presets
Exam Simulation does not auto-switch to a different passage.
- Runs on a single selected passage (the app picks the longest suitable passage when launching a preset) for the configured duration.
- **AP High Court** normalizes to continuous text capped at 450 words.
- **RRB NTPC** duplicates the passage text so "retype from the start" works on the same passage.
- **SSC presets** keep the same passage for the full timer duration.
- Hard Copy in Exam Simulation uses the same single-passage model, restricted to hard-copy-tagged passages.

### Other Modes
- **Typing Practice (untimed):** one passage; ends when completed or submitted.
- **Endurance Training:** auto-continues through unique material until content is exhausted (Hard Copy endurance also uses only Hard Copy–tagged passages).

---

## Strengths & Trade-Offs

### Strengths
- **Genuine exam-rule fidelity** — presets are backed by a dedicated, unit-tested evaluation module, and result cards and forensics render the same preset error total and metrics as the PASS/FAIL verdict rather than generic practice numbers.
- **Consistent mistake accounting** — aligned character and word diffs keep shifted text stable; joined/split words count once as spacing errors, skipped/repeated words count once at word level, and the forensics ledger reconciles entry events, corrected and uncorrected mistakes, answer errors now, and historical accuracy.
- **Privacy-first architecture** — no accounts, analytics, or third-party calls.
- **Strong test culture** — 448 unit tests, mode × duration × profile scoring matrix, accessibility/security specs, and release guardrails for scroll, results visibility, exam result/verdict consistency, backups, and legacy records.
- **Thoughtful data model** — stable IDs, versioned backups, schema migrations, non-destructive merge restore, and legacy records excluded from personal bests.
- **Clear UX discipline** — one job per screen, results above the fold, progressive disclosure of forensics, and clean category/cutoff selectors.
- **Honest positioning** — clear simulation disclaimers, original synthetic passages, no official logos/questions, MIT licence.

### Practical Limits & Trade-Offs
- **Browser security limits** — can block Paste, Copy, Backspace, and arrow keys, but cannot enforce OS-level policy or act as a proctoring system.
- **Rules change** — exam patterns and cutoffs vary by year and region; presets require maintenance when official notifications change.
- **Synthetic passages** — legally safe original practice material, not past exam papers.
- **Local-only means no cloud sync** — clearing browser data without a backup loses history; backup is manual/reminder-based.
- **Bundle-size pressure** — bundling 1,000 passages locally for offline convenience creates a larger payload (Vite flags a chunk-size warning).
- **Heavy E2E suite** — full Playwright runs take ~20–25 minutes due to real-time 5/10-minute tests; one pre-existing fake-clock endurance test is occasionally flaky under parallel runs.
- **Single-device storage trade-off** — IndexedDB storage eviction is a real browser risk; persistent-storage requests help but are not guaranteed.

---

## Key Engineering Lessons (If Building Something Similar or Better)

1. **Make exam rules first-class data + pure functions.** Keep every formula (Net WPM, penalties, cutoffs) in one tested module and have every result surface — verdict, core ERRORS card, and forensics — render exactly what the evaluator persists, so preset failures never show conflicting generic 100/100 scores or target text.
2. **Align before counting.** Use an aligned diff so shifted text does not cascade; collapse joined/split words to one spacing error, collapse omitted/repeated words to one word-level error, and derive uncorrected mistakes from final aligned errors so ledger totals stay mathematically consistent.
3. **Design storage and backup before features.** Schema versions, stable IDs, non-destructive merge restore, and backup metadata round-tripping are much harder to retrofit later.
4. **Treat content as a product asset.** Validate counts, tiers, uniqueness, category balance, and originality in automated tests so passages never devolve into repetitive templates.
5. **Optimize per-keystroke work for large text.** In continuous 1,000-passage runs (~1.6M characters), use bounded alignment windows, memoized spreads, and compact interval ledgers so typing never lags.
6. **Test the real user viewport.** Guard `scrollY === 0`, above-the-fold results, and element visibility at `1366×768`; use `focus({ preventScroll: true })` carefully in typing UIs.
7. **Keep E2E deterministic and isolated.** Use fake clocks where possible, seed IndexedDB directly, and avoid concurrent Playwright runs sharing the same preview server or `test-results` directory.
8. **Budget PWA payload early.** Split passages lazily, seed content into IndexedDB, and set explicit precache limits.
9. **Preserve the privacy promise operationally.** Self-host fonts, enforce CSP, keep BYOK provider settings browser-local (LocalStorage only, excluded from backups and IndexedDB) with zero background AI requests, document the legacy server-only proxy separately, and never let third-party assets creep in.
10. **How to push it even further:** Add optional encrypted cloud sync, adaptive weakness-based practice plans, Hindi/regional typing layouts (Kruti Dev / Mangal / Inscript), visual Full vs. Half Mistake diffs, and an official-notification rule tracker—while keeping the clean three-screen, offline-first foundation intact.
