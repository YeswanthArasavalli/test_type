# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.0.x | Yes |
| Earlier development snapshots | No |

## Reporting a vulnerability

Please report suspected vulnerabilities privately through GitHub Security Advisories:

1. Open the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Describe the affected area, reproduction steps, and potential impact.

Do not open a public issue for a vulnerability until a fix or mitigation has been agreed. Do not include real candidate records, examination material, personal data, API keys, or other secrets in a report. Use synthetic examples.

This is a volunteer-maintained project, so reports are acknowledged and triaged as time allows. Please allow a reasonable period for investigation before public disclosure.

## Security model and scope

- Ordinary practice is local-first. Session records, examination records, custom passages, and preferences stay in the browser's IndexedDB and LocalStorage. The application does not operate a user account system or remote sync.
- Optional AI passage generation runs through `api/generate.ts` on a Vercel-compatible serverless host. It is disabled unless the deployment sets `AI_PROVIDER_ID`, `AI_MODEL`, `AI_BASE_URL`, `AI_API_KEY`, and `AI_ACCESS_KEY` (at least 32 characters). Keep these server-side only. Never prefix them with `VITE_` or commit them to the repository.
- The AI request must include the deployment's private access key in the `x-ai-access-key` header. The key is held in page memory only and is not saved or included in backups. The route's per-IP rate limit is best effort and does not provide global quota enforcement across serverless instances. Deployers are responsible for their own provider limits and billing controls.
- Built-in passages are original synthetic practice material. No official examination papers, judgments, personal records, or court data are bundled.
- Automated tests mock the AI route. Deployers who enable AI generation must verify their own provider configuration, network egress, and data-handling obligations.

## Deployment hardening

The repository includes `vercel.json` with:

- a same-origin Content Security Policy (`script-src 'self'`, `font-src 'self'`, no third-party requests);
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `frame-ancestors 'none'`;
- `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`, and HSTS;
- `no-store` caching for the service worker, revalidation for the manifest, and immutable caching for fingerprinted icons.

If you deploy to a different host, reproduce equivalent headers and serve the app over HTTPS. Do not weaken the CSP to add third-party scripts, fonts, or analytics without reviewing the privacy and security impact.

## Dependency updates

Dependabot checks npm and GitHub Actions dependencies weekly. Run `npm audit --audit-level=high` before releases. The CI workflow enforces linting, type checking, unit coverage thresholds, build, and selected end-to-end checks.
