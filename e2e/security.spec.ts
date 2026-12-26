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
