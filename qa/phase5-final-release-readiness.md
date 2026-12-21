# Phase 5 final scoring and release readiness

Date: 2026-12-21  
Branch: `phase5-competitive-enhancements`  
Baseline commit: `9dd2e5e793220acb855a774458467db8600d11f9`  
Repository: [`YeswanthArasavalli/typing_trainer`](https://github.com/YeswanthArasavalli/typing_trainer) (private; renamed from `Typing-Trainer`)

## Verdict

**Local release candidate verified; production release is blocked pending production ownership and baseline access.** The approved scoring profiles, profile snapshot behavior, setup/result interface, and regression suite are complete locally. No changes were pushed or deployed. AI remains disabled for this work, and no expenditure was made.

The owner supplied the exact project dashboard, team `yeswantharasavallis-projects`, project `typing-trainer`, and production URL `https://typing-trainer-blush.vercel.app/`. With the explicit team and project, Vercel project lookup, project-domain lookup, and team project listing each returned HTTP 403 `Not authorized`. The Vercel CLI fallback is unavailable (`vercel` is not installed), and this checkout has no `.vercel/project.json`. Earlier unscoped hostname lookup returned 404; it was not retried. The connector's prior account listing exposed only unrelated project `prepos-2-0` (`team_xQHrRH4w4Z56xJ6PBuXOficc`). The exact supplied project identity is recorded, but its linked GitHub repository, production branch, deployment status/current commit, and domain attachment cannot be verified with current access.

The local Git remote was corrected to `https://github.com/YeswanthArasavalli/typing_trainer.git`. `git ls-remote origin refs/heads/main` returned `9dd2e5e793220acb855a774458467db8600d11f9`, matching the verified local baseline. The older `Typing-Trainer` repository name is the same repository after rename, not a separate source.

**Manual dashboard action required:** in [the existing Vercel project](https://vercel.com/yeswantharasavallis-projects/typing-trainer), open **Settings → Git** and confirm the linked repository and production branch; open **Deployments**, select the current production deployment, and record its Ready status, branch, commit SHA and deployment URL; open **Settings → Domains** and confirm `typing-trainer-blush.vercel.app` is attached to this project and points to production. Alternatively, grant the connector read access to team `yeswantharasavallis-projects` so those same checks can be completed. The deployed schema/service-worker version and production storage compatibility remain unverified.

## Approved score profiles

All profiles use a maximum of 100 and a zero floor. They are practice configurations and do not claim to reproduce official AP High Court marking rules.

| Profile | Backspace action | Ordinary typing mistake | Invalid input/key action | Minimum |
| --- | ---: | ---: | ---: | ---: |
| Standard | −1 | −0.5 | −1 | 0 |
| Competitive | −2 | −1 | −2 | 0 |
| Extreme | −5 | −2 | −3 | 0 |

No penalty remains available. Custom scoring remains configurable, including maximum marks, character/word/entry-event basis, Backspace, ordinary mistake, invalid-key, correction, deleted-character, omission, extra-word penalties, and score floor. Selected examination configuration and its scoring profile are copied into the saved result; the scoring-profile snapshot is frozen in memory before saving.

Worked examples are covered in `src/scoring.test.ts` and match the approved counts (5 Backspaces, 8 ordinary mistakes, 2 invalid key events):

| Profile | Backspace deduction | Mistake deduction | Invalid deduction | Total | Final |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standard | 5 | 4 | 2 | 11 | 89/100 |
| Competitive | 10 | 8 | 4 | 22 | 78/100 |
| Extreme | 25 | 16 | 6 | 47 | 53/100 |

Tests also cover deductions beyond 100 clamping to zero, empty submissions, insufficient attempts, corrected and repeated entry errors, correct-character deletion, symbol-entry classification, and legacy word/character basis behavior.

## Penalty event definitions

- Every observed Backspace keydown is counted once, including a blocked Backspace at the keydown level. Browser key-repeat keydowns are ignored. A Backspace is its own scoring event and does not also enter invalid-key deductions.
- Every incorrect character-entry event is preserved in the typing ledger, including errors later corrected and repeated errors. Ordinary-mistake count is incorrect entry events minus invalid-input events.
- If the expected character is a Unicode letter and the entered character is not a letter, that entry is classified as invalid input. It is charged once under invalid-key rate, not again as an ordinary mistake. Incorrect letter case remains an ordinary typing mistake. Correct punctuation, spaces and expected line breaks create no error event; incorrect punctuation/spacing is an ordinary mistake.
- Keydown actions blocked by the current exam configuration are counted as invalid-key actions once per non-repeat keydown, except Backspace. This covers configured Delete, arrow, Home/End, Caps Lock, Tab and blocked shortcuts. The owner can allow or block Caps Lock and Tab alongside the existing controls.
- Paste/context-menu/assistive-input and OS or browser-level actions may not emit a keydown to this page. Selection is blocked by the existing configuration but is not assigned an inferred invalid-key count when no corresponding keydown is observed. Caps Lock prevention is also browser/OS dependent. These are documented observability limits.
- No unattempted suffix is charged as an omission. Existing WPM, net WPM, final-answer accuracy and historical entry accuracy definitions are unchanged.

## User interface and result verification

The exam setup selector exposes No penalty, Standard, Competitive, Extreme and Custom. The selected profile's rate formula and blocked-key controls are visible before starting. Built-in profile rates are exercised in Playwright against the local built production artifact.

Results show maximum and final marks, component deductions, ordinary mistake and invalid input/key counts, total deductions, corrected/uncorrected mistakes, incorrect words and characters, gross/net WPM, historical/final-answer accuracy, completion, target speed/accuracy attainment, and interruption evidence. A blank answer has an unavailable score. For a short attempt, the displayed penalty score is accompanied by an insufficient-attempt warning rather than being presented as a successful examination result. Eligibility uses a transparent practice threshold of at least 10 attempted characters and 10% of the passage, whichever is greater. This threshold qualifies a result for reporting only; it is not a pass mark.

The default targets remain 48 net WPM and 98% accuracy. Speed, accuracy, completion, target attainment and penalty score remain separate measures.

## Passage and local data compatibility

The library remains at 350 passages, preserving existing passage identifiers and prior passage text. Complete human editorial review has not been performed; automated structure checks and sampled excerpts do not certify all grammar, coherence or difficulty levels. No large editorial cycle was repeated.

Local schema evidence from isolated synthetic tests and repository inspection records IndexedDB database `ap-typing-trainer`, schema version 3, with stores `sessions`, `exams`, `customPassages` and `planCompletions`; local settings key `ap-typing-settings-v1`; and the active-session marker `typing-active-exam-v1`. Existing storage keys and database/store definitions were not renamed for scoring. New score and invalid-key evidence is optional in stored types, so older records do not receive fabricated counts or scores. Earlier Phase 5R synthetic compatibility tests cover legacy sessions, backups, custom passages, duplicate-safe merge and history preservation. No candidate browser data was accessed, cleared or modified.

The deployed application was not accessible through the connected Vercel scope, so production-vs-local database/store/key comparison and the behavior of the currently deployed service worker during update are still pending. The local application retains its existing update notice/explicit safe reload flow; this is local-code evidence, not proof against the unknown production worker. No browser reset is required by the local change.

## Verification

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed, 14 files / 81 tests.
- `npm run test:e2e` — passed, 20 browser tests against the development server.
- `npm run build` — passed. Largest JavaScript chunk is 245.85 kB raw (75.93 kB gzip); examination chunk is 235.95 kB raw (75.90 kB gzip); no chunk exceeds 500 kB.
- `E2E_PREVIEW=1 npm run test:e2e` — passed, 20 browser tests against the built local production preview. This includes selecting/reading Standard profile rates, rendering the short-attempt warning and score breakdown, saved result flows, interruption simulation, settings, offline and history checks.
- `git diff --check` — passed; Git emitted only line-ending normalization warnings for existing modified files.

## Files changed for final scoring confirmation

- `src/scoring.ts`, `src/scoring.test.ts` — three approved profiles, event breakdown, symbol classification helper, worked examples and edge cases.
- `src/Phase2.tsx`, `src/exam.ts`, `src/phase2.test.ts`, `src/storage.ts` — setup/result controls, blocked-key evidence, optional stored metric, and immutable scoring snapshot.
- `src/analytics.test.ts` — updated legacy score fixtures for the expanded result shape.
- `e2e/phase5.spec.ts` — profile-selection and insufficient-attempt browser coverage, plus Standard profile in existing examination flow.
- Existing Phase 5 branch files and QA evidence remain in the working tree from prior Phase 5A–5R work.

## Remaining production release gates

1. Confirm the existing project's repository, production branch, current production deployment status/commit, and domain attachment in the supplied Vercel dashboard (or grant connector read access to the team).
2. Compare the confirmed production deployment with the candidate commit.
3. Compare the deployed database, stores, local-storage keys, schema and service-worker update behavior against this release candidate with isolated synthetic browser contexts.
4. Reconfirm production storage compatibility before any release.

Until those gates are completed, this is a verified local release candidate and not a production-ready release. No deployment or push was performed.
