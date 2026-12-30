import { expect, test } from '@playwright/test';

test('production preview serves security headers and runs under its CSP without errors', async ({ page, request }) => {
  test.skip(process.env.E2E_PREVIEW !== '1', 'Requires the production preview server; run with E2E_PREVIEW=1.');
  const errors: string[] = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', (error) => errors.push(error.message));

  const response = await request.get('/');
  expect(response.status()).toBe(200);
  const headers = response.headers();
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['content-security-policy']).toContain("script-src 'self'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['content-security-policy']).toContain("connect-src 'self' https: http://localhost:* http://127.0.0.1:*");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['permissions-policy']).toContain('camera=()');
  expect(headers['strict-transport-security']).toContain('max-age=63072000');

  const serviceWorker = await request.get('/sw.js');
  expect(serviceWorker.headers()['cache-control']).toMatch(/no-cache|no-store/u);
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.headers()['cache-control']).toMatch(/no-cache|must-revalidate/u);
  const icon = await request.get('/icons/icon-192.png');
  expect(icon.ok()).toBe(true);
  expect(icon.headers()['cache-control']).toMatch(/no-cache|immutable/u);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Start here' })).toBeVisible();
  await page.locator('.sidebar nav').getByRole('button', { name: 'Typing Practice' }).click();
  await page.getByRole('button', { name: 'Begin practice' }).click();
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('B clear');
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByRole('heading', { name: /Good work/ })).toBeVisible();

  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(async () => page.evaluate(async () => {
    const names = await caches.keys();
    for (const name of names) {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      if (requests.some((entry) => entry.url.endsWith('.woff2'))) return true;
    }
    return false;
  }), { timeout: 15_000 }).toBe(true);

  expect(errors).toEqual([]);
});

test('ordinary navigation and loading AI Passage Lab make no third-party or backend API requests', async ({ page }) => {
  const appOrigin = 'http://127.0.0.1:4173';
  const external: string[] = [];
  const api: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    if (url.origin !== appOrigin) external.push(request.url());
    else if (url.pathname.startsWith('/api/')) api.push(`${request.method()} ${url.pathname}`);
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Start here' })).toBeVisible();
  const sections = ['Dashboard', 'Typing Practice', 'Timed Tests', 'Exam Simulation', 'Accuracy Practice', 'Targeted Drills', 'Endurance Training', 'Passage Library', 'Practice History', 'Settings', 'Analytics', 'Training Plan', 'Custom Passages', 'AI Passage Lab'];
  for (const name of sections) {
    const menu = page.getByRole('button', { name: 'Menu' });
    if (await menu.isVisible()) await menu.click();
    await page.locator('.sidebar nav').getByRole('button', { name, exact: true }).click();
    if (name === 'AI Passage Lab') {
      await expect(page.getByRole('heading', { name: 'AI passage lab' })).toBeVisible();
      await expect(page.getByLabel('Base URL')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Discover Models' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Generate synthetic passage' })).toBeEnabled();
    }
    await page.waitForTimeout(75);
  }
  await page.waitForTimeout(300);
  expect(external).toEqual([]);
  expect(api).toEqual([]);
});
