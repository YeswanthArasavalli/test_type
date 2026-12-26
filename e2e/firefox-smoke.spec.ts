import { expect, test } from '@playwright/test';

test('Firefox smoke: practice, persistence, and offline shell work in the production build', async ({ page, context, request }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

  const response = await request.get('/');
  expect(response.headers()['content-security-policy']).toContain("default-src 'self'");

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Start here' })).toBeVisible();
  await expect.poll(async () => page.evaluate(() => document.fonts.check('16px "DM Sans"'))).toBe(true);
  await page.locator('.sidebar nav').getByRole('button', { name: 'Typing Practice' }).click();
  await page.getByRole('button', { name: 'Begin practice' }).click();
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('B clear');
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByRole('heading', { name: /Good work/ })).toBeVisible();

  await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
  await expect(page.locator('.history-row')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
  await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
  await expect(page.locator('.history-row')).toHaveCount(1);
  expect(errors).toEqual([]);

  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(async () => page.evaluate(async () => {
    const names = await caches.keys();
    for (const name of names) {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      if (requests.some((entry) => entry.url.endsWith('.woff2'))) return true;
    }
    return false;
  }), { timeout: 20_000 }).toBe(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
    await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
    await expect(page.locator('.history-row')).toHaveCount(1);
  } finally {
    await context.setOffline(false);
  }
  expect(errors).toEqual([]);
});
