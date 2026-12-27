import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1366, height: 768 } });

test('refreshing preserves the active section through the URL hash', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name: 'Exam Simulation' }).click();
  await expect(page).toHaveURL(/#\/exam$/u);
  await expect(page.getByRole('heading', { name: 'Choose your exam pattern' })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/#\/exam$/u);
  await expect(page.getByRole('heading', { name: 'Choose your exam pattern' })).toBeVisible();
  await expect(page.locator('.sidebar nav').getByRole('button', { name: 'Exam Simulation' })).toHaveAttribute('aria-current', 'page');

  await page.locator('.sidebar nav').getByRole('button', { name: 'Passage Library' }).click();
  await expect(page).toHaveURL(/#\/library$/u);
  await expect(page.getByRole('heading', { name: 'Passage library' })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/#\/library$/u);
  await expect(page.getByRole('heading', { name: 'Passage library' })).toBeVisible();
});

test('section history supports browser Back and Forward and refresh returns active practice to setup', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name: 'Typing Practice' }).click();
  await expect(page).toHaveURL(/#\/practice$/u);
  await page.locator('.sidebar nav').getByRole('button', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/#\/settings$/u);
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/#\/practice$/u);
  await expect(page.getByRole('heading', { name: 'Typing practice' })).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/#\/settings$/u);
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();

  await page.locator('.sidebar nav').getByRole('button', { name: 'Typing Practice' }).click();
  await page.getByRole('button', { name: /Begin practice/ }).click();
  await expect(page.getByRole('textbox', { name: 'Type the passage here' })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/#\/practice$/u);
  await expect(page.getByRole('heading', { name: 'Typing practice' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Begin practice/ })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Type the passage here' })).toHaveCount(0);
});

test('an unknown or empty hash falls back to the dashboard', async ({ page }) => {
  await page.goto('/#/not-a-section');
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
});
