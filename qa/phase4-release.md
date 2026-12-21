# Phase 4B release report

Date: 2026-12-20
Project root: `F:\Lappy\D Drive\Projects\Typing Trainer`

## Identity and production correction (2026-12-21)

The private GitHub repository is [`YeswanthArasavalli/typing_trainer`](https://github.com/YeswanthArasavalli/typing_trainer), default branch `main`. GitHub confirmed that `Typing-Trainer` was the former name of this same repository. The local `origin` now targets the renamed URL; `git ls-remote origin refs/heads/main` returned `9dd2e5e793220acb855a774458467db8600d11f9`.

The owner has confirmed the existing production URL `https://typing-trainer-blush.vercel.app/`. The production project was not created in the Vercel account scope inspected in this historical report. The currently connected Vercel account still exposes only an unrelated PrepOS project, so the owning account/team, Typing Trainer project and deployed commit remain unresolved. The historical project-creation denial below does not establish the current production project's identity. Do not create a replacement project.

## Release state

Historical state recorded on 2026-12-20: the initial release commit had been pushed to the private GitHub repository. The connected Vercel API denied a project-creation attempt with HTTP 403 (`You don't have permission to create the project`); at that time, no project or production URL was visible through that connection and production smoke checks were not run. The owner has since confirmed that an existing production URL is in use.

## Repository and source review

- Initial baseline: branch `main`, no prior commits, no remote. The worktree contained the project source and QA material as untracked files.
- GitHub account: `YeswanthArasavalli`; repository: [`typing_trainer`](https://github.com/YeswanthArasavalli/typing_trainer) (formerly `Typing-Trainer`); visibility: private; default branch: `main`.
- Historical Vercel check: authenticated account `yeswantharasavalli`, with the Hobby plan reported; the requested `typing-trainer` project was not visible before that project-creation attempt.
- 101 files are in the initial commit. Application source, API route, passage content, tests, lockfile, configuration, candidate guide, QA reports, and linked screenshot evidence are included. The 31 QA screenshots total approximately 4.28 MB and are referenced by the accepted reports. Two unused starter SVGs under `src/assets` were excluded and remain local.
- `.env.example` contains placeholders only. `dist`, `node_modules`, Playwright output, and environment files other than `.env.example` are ignored. No real environment file was present.
- Credential-pattern scans of the proposed source and staged text found no matches. The production bundle scan found no AI provider or credential markers.
- The Vercel API file remains server-side. AI variables were not configured. AI stays disabled and no inference request was made.

## Pre-release verification

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test -- --reporter=dot`: 50 tests passed across 9 files.
- `npm run test:e2e`: 15 Chromium tests passed.
- `npm run build`: passed; Vite emitted the production bundle to `dist`.
- Passage inventory: 80 total (50 Phase 1 and 30 long-form).
- `git diff --cached --check`: passed before commit.

## Git release

- Initial commit: `29cf1766faebfafb2a6ce6202590fbef5b8e3951`
- Branch: `main`
- Message: `Initial release: complete competitive typing trainer`
- Tracked files: 101
- Push: succeeded to `origin/main`; remote visibility and default branch verified.
- Working tree: clean after the initial commit. This report is a follow-up release record.

## Vercel and production checks

- Requested project: `typing-trainer` under the authenticated owner's Hobby account.
- Historical attempted Git-connected project creation for `YeswanthArasavalli/typing_trainer` (then named `Typing-Trainer`); Vercel returned HTTP 403 and advised not to retry unchanged.
- CLI fallback check: no Vercel CLI command or local CLI auth file was available.
- Vercel project identifier: none; project was not created.
- Deployment identifier, deployed commit SHA, build status, and timestamp: not identified in that Vercel check. The owner has since supplied the existing production URL, but the connected account cannot identify its owner or deployment.
- Production navigation/reload, API rejection, service worker, offline reload, backup export, and browser credential exposure were not verified against the deployed application.
- Local production-build credential scan: passed. Local pre-release browser checks passed; these do not substitute for production smoke verification.

## Known limits and expenditure

- No production release is available until the owner account's Vercel project-creation permission is restored or an authenticated Vercel CLI with the same owner and Hobby scope is made available.
- There is no GitHub or Vercel charge from the actions completed; authorized expenditure remains ₹0.
- Official examination timing/scoring rules remain unconfigured and are not claimed by the generic simulator.
- Live AI remains disabled.

## Phase 4C readiness

Superseded by the Phase 5 final readiness report. Do not create a new Vercel project. Before any controlled Phase 5 release, identify the existing project's owner and deployed commit, then perform production storage and service-worker compatibility checks against the owner-supplied URL using isolated synthetic browser contexts.
