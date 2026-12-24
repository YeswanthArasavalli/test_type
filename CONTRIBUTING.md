# Contributing to TYPE / AP — Typing Trainer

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

The app is built with React 19, TypeScript, Vite, and Tailwind CSS. Unit tests use Vitest; end-to-end tests use Playwright.

## Verification

Run the fast checks before opening a pull request:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

For changes that affect user flows, also run the relevant Playwright specs, for example:

```powershell
npx playwright test e2e/app.spec.ts e2e/usability-polish.spec.ts
```

A full `npm run test:e2e` run takes about 20 minutes because it includes real-time 5-minute and 10-minute session tests. E2E screenshots are written to the git-ignored `test-results/qa-evidence` directory; keep tracked `qa/` files untouched unless you are deliberately updating curated evidence.

When changing metrics, scoring, or passage continuation, update the shared scoring evidence and its regression tests together:

- `src/scoringEvidence.test.ts`
- `src/scoring.test.ts`
- `e2e/scoring-fixture-parity.spec.ts`
- `e2e/practice-scoring.spec.ts`

Add a failing test first for bug fixes and new behavior, then implement the minimal change and keep the whole unit suite green.

## Contributing passages

Passages live in `src/passages.ts`, `src/longPassages.ts`, and `src/phase5Passages.ts`. A passage has:

```ts
{
  id: string;          // stable unique id (for example p-351)
  title: string;
  category: 'General English' | 'Legal English' | 'Court Proceedings' |
    'Judgments and Orders' | 'Government Administration' |
    'Official Correspondence' | 'Statutory and Constitutional' |
    'Technical and Financial';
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

Include clear reproduction steps, expected behavior, and what you observed. For browser or keyboard issues, mention your browser version, operating system, and whether a physical keyboard was used. Never include real examination papers, personal records, or API keys in a report.

## Pull requests

- Keep changes focused and explain the user-visible effect.
- Update documentation when behavior, setup, or scoring changes.
- Confirm the verification commands above pass and note any checks you could not run.
- By contributing, you agree that your code, tests, documentation, and original passage text are contributed under the MIT License.
