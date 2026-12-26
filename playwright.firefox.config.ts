import { defineConfig, devices } from '@playwright/test';

// Production-preview smoke project for Firefox. Kept separate from the default
// Chromium suite so contributors only need the Firefox browser when running it.
export default defineConfig({
  testDir: './e2e',
  testMatch: /firefox-smoke\.spec\.ts/u,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4176',
    trace: 'retain-on-failure',
    ...devices['Desktop Firefox'],
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4176 --strictPort',
    url: 'http://127.0.0.1:4176',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
