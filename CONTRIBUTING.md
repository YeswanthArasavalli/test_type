
# Contributing to TestType — Typing Exam Simulator

Thanks for helping improve a free, local-first typing practice tool for candidates. Contributions of code, tests, documentation, and original practice passages are welcome.

## Project principles

- **Local-first and private:** ordinary practice must work without an account, backend, analytics, or network access. Records stay in the user's browser.
- **Honest about the exam:** never imply affiliation with a court, recruitment authority, or examination body. Built-in passages stay synthetic, and scoring profiles stay clearly practice-only.
- **Transparent scoring:** practice and examination modes share scoring evidence from `src/scoringEvidence.ts`. Keep metrics and penalty explanations auditable.
- **No copied official material:** do not contribute actual examination papers, judgments, official records, or copyrighted text.

## Development setup

Requires Node.js 22 or newer and npm.

```powershell
npm install
npx playwright install chromium
npm run dev

```

The app is built with React 19, TypeScript, Vite, and Tailwind CSS. Unit tests use Vitest; end-to-end tests use Playwright. Install `firefox` as well (`npx playwright install firefox`) only if you want to run the production-preview Firefox smoke suite.

## Verification

Run the fast checks before opening a pull request:

```powershell
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build

```

`npm run test:coverage` writes a V8 report to git-ignored `coverage/` and enforces baseline thresholds. The unit suite covers pure logic; Playwright covers React screens, so keep both layers green rather than moving screen behavior into unit tests only.

For changes that affect user flows, run the fast browser suite and relevant specs:

```powershell
npm run test:e2e:fast
npx playwright test e2e/usability-polish.spec.ts e2e/release-guardrails.spec.ts

```

`npm run test:e2e:fast` runs the Chromium practice, release-fix, accessibility, and quality specs. For changes to UI, dialogs, styling, PWA assets, service workers, or dependencies, also check:

```powershell
npx playwright test e2e/accessibility.spec.ts e2e/quality.spec.ts

```

For production security headers, CSP, and offline fonts, build first and run the preview check (PowerShell syntax shown in README; use `E2E_PREVIEW=1` in Git Bash/bash):

```powershell
E2E_PREVIEW=1 npx playwright test e2e/security.spec.ts e2e/quality.spec.ts
npm run test:e2e:firefox

```

A full `npm run test:e2e` run takes about 20–25 minutes because it includes real-time 5-minute and 10-minute session tests. E2E screenshots are written to the git-ignored `test-results/qa-evidence` directory; keep tracked `qa/` files untouched unless you are deliberately updating curated evidence.

CI runs three jobs: audit/lint/typecheck/coverage/build; the fast Chromium E2E suite; and production-preview security, PWA quality, and Firefox smoke checks. Dependabot checks npm and GitHub Actions weekly.

## Accessibility, privacy, and offline expectations

* New interactive controls need an accessible name, visible keyboard focus, a keyboard path, and a target size of at least 24 × 24 CSS pixels where practical.
* New screens or dialogs should be added to `e2e/accessibility.spec.ts` or covered by an equivalent axe check. Dialog implementations should use the shared modal hook so focus is trapped, Escape closes, and focus returns to the trigger.
* Do not add third-party scripts, fonts, analytics, or CDNs. Fonts are self-hosted through Fontsource, and production runs under a same-origin Content Security Policy.
* When changing the service worker or public assets, update the cache version in `public/sw.js` if precached files change, and verify the production-preview check still finds cached font files and works offline.
* If you change security headers, keep `vercel.json` and `preview.headers` in `vite.config.ts` in sync so local preview verification matches deployment.
* Ordinary practice must remain usable with no account, backend, AI configuration, or network after the first successful load. Do not log or transmit practice text, answers, or records.

When changing metrics, scoring, or passage continuation, update the shared scoring evidence and its regression tests together:

* `src/scoringEvidence.test.ts`
* `src/scoring.test.ts`
* `e2e/scoring-fixture-parity.spec.ts`
* `e2e/practice-scoring.spec.ts`

Add a failing test first for bug fixes and new behavior, then implement the minimal change and keep the whole unit suite green.

## Contributing passages

Passages live in `src/passages.ts`, `src/longPassages.ts`, and `src/phase5Passages.ts`. A passage has:

```ts
{
  id: string;          // stable unique id (for example p-1001)
  title: string;
  category:
    | 'General English'
    | 'Legal English'
    | 'Court Proceedings'
    | 'Judgments and Orders'
    | 'Government Administration'
    | 'Official Correspondence'
    | 'Statutory and Constitutional'
    | 'Technical and Financial'
    | 'Legal & Court Drafting'
    | 'News Articles & Editorials'
    | 'Government Circulars & Official Notices'
    | 'Formal Business & Office Correspondence'
    | 'General Formal English';
  difficulty: 'Intermediate' | 'Advanced' | 'Expert';
  text: string;        // original synthetic practice text
}

```

Guidelines for passage contributions:

1. **Original or public-domain only.** Write the passage yourself or use text you can license under the project's MIT License. Do not paste official question papers, real judgments, statutory text, or passages from other typing sites.
2. **Synthetic provenance.** Keep the existing provenance/synthetic markers intact and avoid real case names, personal data, case numbers, or claims of authenticity.
3. **Useful typing practice.** Prefer coherent formal prose with varied sentence structure, realistic punctuation, and appropriate length for the category and difficulty. Avoid repeated boilerplate or padding.
4. **Include stress cases deliberately.** If you add punctuation, numbers, or legal terminology, check that the passage still reads naturally and is scored fairly.
5. **State your license.** By submitting a passage you confirm you have the right to contribute it under the repository's MIT License.

## Reporting issues

Use the issue templates on GitHub. Include clear reproduction steps, expected behavior, and what you observed. For browser or keyboard issues, mention your browser version, operating system, whether a physical keyboard was used, and any assistive technology or zoom involved. Never include real examination papers, personal records, or API keys in a report. Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md), and follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) in all project spaces.

## Pull requests

* Keep changes focused and explain the user-visible effect.
* Update documentation when behavior, setup, scoring, accessibility, or deployment headers change.
* Confirm the verification commands above pass and note any checks you could not run.
* Add or update tests first for bug fixes and new behavior.
* By contributing, you agree that your code, tests, documentation, and original passage text are contributed under the MIT License.
