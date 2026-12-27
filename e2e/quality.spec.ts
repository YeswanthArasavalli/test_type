import { expect, test } from '@playwright/test';

test('the app is installable, self-hosts its fonts, and serves its PWA manifest', async ({ page, request }) => {
  const externalRequests: string[] = [];
  page.on('request', (req) => {
    if (/fonts\.(googleapis|gstatic)\.com/i.test(req.url())) externalRequests.push(req.url());
  });
  await page.goto('/');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const response = await request.get(href!);
  expect(response.ok()).toBe(true);
  const manifest = await response.json() as { name: string; short_name: string; display: string; start_url: string; icons: Array<{ sizes: string; src: string }> };
  expect(manifest.name).toBe('TestType — Typing Exam Simulator');
  expect(manifest.short_name).toBe('TestType');
  await expect(page).toHaveTitle('TestType — Typing Exam Simulator');
  await expect(page.locator('.brand')).toContainText('TestType');
  await expect(page.locator('.brand')).toContainText('Typing Exam Simulator');
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('/');
  expect(manifest.icons.some((icon) => icon.sizes === '192x192')).toBe(true);
  expect(manifest.icons.some((icon) => icon.sizes === '512x512')).toBe(true);
  for (const icon of manifest.icons) {
    const iconResponse = await request.get(icon.src);
    expect(iconResponse.ok(), `icon ${icon.src} should load`).toBe(true);
  }
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  expect(externalRequests).toEqual([]);
});

test('delete-all-data uses an accessible confirmation dialog with a cancel path', async ({ page }) => {
  await page.goto('/');
  const nav = page.locator('.sidebar nav');
  await nav.getByRole('button', { name: 'Typing Practice' }).click();
  await page.getByRole('button', { name: 'Begin practice' }).click();
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('B clear');
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByRole('heading', { name: /Good work/ })).toBeVisible();

  await nav.getByRole('button', { name: 'Settings' }).click();
  const trigger = page.getByRole('button', { name: 'Delete all local data' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Delete all local data?' });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
  await expect(page.locator('.history-row')).toHaveCount(1);

  await page.locator('.sidebar nav').getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Delete all local data' }).click();
  await page.getByRole('dialog', { name: 'Delete all local data?' }).getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByRole('status')).toContainText('All local practice data was deleted');
  await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
  await expect(page.locator('.history-row')).toHaveCount(0);
});

test('settings explains browser storage protection and can request persistence', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Storage protection' })).toBeVisible();
  await expect(page.getByText(/Persistent storage is enabled for this browser|Storage is temporary|This browser does not report persistent storage support|Storage protection status could not be checked/u)).toBeVisible();
  const requestPersistence = page.getByRole('button', { name: 'Request persistent storage' });
  if (await requestPersistence.count() > 0) {
    await requestPersistence.click();
    await expect(page.getByRole('status')).toContainText(/Persistent storage is enabled|The browser did not grant persistent storage|This browser does not offer persistent storage controls|Persistent storage could not be checked/u);
  }
});
