# Phase 4B release report

Date: 2026-12-20
Project root: `F:\Lappy\D Drive\Projects\Typing Trainer`

## Release state

The initial release commit is pushed to the authorized private GitHub repository. Production deployment is blocked because the connected Vercel API denied project creation with HTTP 403 (`You don't have permission to create the project`). The authenticated identity is the project owner's account and reports the Hobby plan, but the current connection cannot create a project. No Vercel project, deployment, or public application URL was created. Production smoke checks were not run.

## Repository and source review

- Initial baseline: branch `main`, no prior commits, no remote. The worktree contained the project source and QA material as untracked files.
- GitHub account: `YeswanthArasavalli`; repository: [Typing-Trainer](https://github.com/YeswanthArasavalli/Typing-Trainer); visibility: private; default branch: `main`.
- Vercel authenticated account: `yeswantharasavalli`, matching the Git author email; plan reported as Hobby. The requested `typing-trainer` project did not exist before the attempted creation.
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
- Attempted Git-connected project creation for `YeswanthArasavalli/Typing-Trainer`; Vercel returned HTTP 403 and explicitly advised not to retry unchanged.
- CLI fallback check: no Vercel CLI command or local CLI auth file was available.
- Vercel project identifier: none; project was not created.
- Deployment identifier, deployed commit SHA, production URL, build status, and timestamp: none; no deployment occurred.
- Public app access, navigation/reload, API rejection, service worker, offline reload, backup export, and browser credential exposure on production: not tested because no production URL exists.
- Local production-build credential scan: passed. Local pre-release browser checks passed; these do not substitute for production smoke verification.

## Known limits and expenditure

- No production release is available until the owner account's Vercel project-creation permission is restored or an authenticated Vercel CLI with the same owner and Hobby scope is made available.
- There is no GitHub or Vercel charge from the actions completed; authorized expenditure remains ₹0.
- Official examination timing/scoring rules remain unconfigured and are not claimed by the generic simulator.
- Live AI remains disabled.

## Phase 4C readiness

Not ready. Phase 4C must wait for successful Vercel project creation and production deployment. Then verify the deployed commit against `29cf1766faebfafb2a6ce6202590fbef5b8e3951` and perform the separate production acceptance against the actual public URL.
