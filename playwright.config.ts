import { defineConfig, devices } from '@playwright/test';
const preview = process.env.E2E_PREVIEW === '1';
const externalBaseURL = process.env.E2E_BASE_URL;
export default defineConfig({
  testDir: './e2e', testIgnore: /firefox-smoke\.spec\.ts/u, timeout: 90_000, expect: { timeout: 5_000 }, fullyParallel: false, workers: 1,
  use: { baseURL: externalBaseURL ?? 'http://127.0.0.1:4173', trace: 'retain-on-failure', ...devices['Desktop Chrome'] },
  webServer: externalBaseURL ? undefined : { command: preview ? 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort' : 'npm run dev -- --host 127.0.0.1 --port 4173 --bypass-lock', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI, timeout: 30_000 },
});
