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
- Optional AI Passage Lab is Bring Your Own Key (BYOK) and runs directly from the browser. Users choose an OpenAI-compatible Base URL; only `https://` URLs are accepted, plus `http://localhost` and `http://127.0.0.1` for local providers such as Ollama. Embedded credentials, query strings, and fragments are rejected. The Base URL, API key, and Model ID are saved in LocalStorage (`ap-ai-provider-v1`) so they survive refreshes. They are never sent to TestType or stored in IndexedDB or cookies, and they are excluded from backup files. Because the key is present in browser storage on this origin, any script running on that origin could read it; the strict same-origin CSP and self-hosted assets reduce that risk. **Delete all local data** in Settings removes the saved provider settings, and clearing site data removes them as well. The show/hide control masks the key in the UI.
- No AI request is made on page load, navigation, or tab switch. Requests to `GET {baseUrl}/models` (Discover Models) and `POST {baseUrl}/chat/completions` (Generate) fire only after explicit user action; generation requires an explicit reference-text consent checkbox when reference text is supplied, and cancellation aborts the browser request locally. Provider responses and generated text are treated as untrusted and validated/sanitized before preview; saving requires explicit approval. Cross-origin requests depend on the chosen provider's CORS policy and the user's own provider limits and billing controls.
- The optional legacy AI proxy runs through `api/generate.ts` on a Vercel-compatible serverless host and is not called by the AI Passage Lab UI. If a deployment still uses it, it is disabled unless the deployment sets `AI_PROVIDER_ID`, `AI_MODEL`, `AI_BASE_URL`, `AI_API_KEY`, and `AI_ACCESS_KEY` (at least 32 characters), and its POST requests must include the private access key in the `x-ai-access-key` header. Keep these server-side only. Never prefix them with `VITE_` or commit them to the repository. Its per-IP rate limit is best effort and does not provide global quota enforcement across serverless instances.
- Built-in passages are original synthetic practice material. No official examination papers, judgments, personal records, or court data are bundled.
- Automated tests mock the AI provider endpoints (and the legacy route); no real credentials or live provider requests are used. Users and deployers who enable AI generation must verify their own provider configuration, network egress, and data-handling obligations.

## Deployment hardening

The repository includes `vercel.json` with:

- a strict Content Security Policy (`script-src 'self'`, `font-src 'self'`, no third-party scripts/fonts/analytics; `connect-src` limited to `'self'`, `https:`, and localhost loopback ports for user-triggered BYOK provider requests);
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `frame-ancestors 'none'`;
- `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`, and HSTS;
- `no-store` caching for the service worker, revalidation for the manifest, and immutable caching for fingerprinted icons.

If you deploy to a different host, reproduce equivalent headers and serve the app over HTTPS. Do not weaken the CSP to add third-party scripts, fonts, or analytics without reviewing the privacy and security impact.

## Dependency updates

Dependabot checks npm and GitHub Actions dependencies weekly. Run `npm audit --audit-level=high` before releases. The CI workflow enforces linting, type checking, unit coverage thresholds, build, and selected end-to-end checks.
