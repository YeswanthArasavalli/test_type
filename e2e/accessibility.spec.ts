import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function openSection(page: import('@playwright/test').Page, name: string) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.locator('.sidebar nav').getByRole('button', { name }).first().click();
}

const screens = ['Dashboard', 'Typing Practice', 'Timed Tests', 'Exam Simulation', 'Passage Library', 'Analytics', 'Training Plan', 'Custom Passages', 'AI Passage Lab', 'Practice History', 'Settings'];

test('core screens have no automated WCAG A/AA violations', async ({ page }) => {
  await page.goto('/');
  for (const name of screens) {
    await openSection(page, name);
    await page.waitForTimeout(100);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze();
    const summary = results.violations.map((v) => `${v.id} (${v.nodes.length})`).join(', ');
    expect(summary, `${name} should have no automated accessibility violations`).toBe('');
  }
});

test('active practice, exam setup, and preview dialogs have no automated WCAG A/AA violations', async ({ page }) => {
  await page.goto('/');
  await openSection(page, 'Passage Library');
  await page.locator('.passage-card').first().click();
  let results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press('Escape');

  await openSection(page, 'Typing Practice');
  await page.getByRole('button', { name: 'Begin practice' }).click();
  await expect(page.getByRole('textbox', { name: 'Type the passage here' })).toBeVisible();
  results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  await openSection(page, 'Exam Simulation');
  await expect(page.getByRole('button', { name: 'Start examination' })).toBeVisible();
  results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test('keyboard users can bypass navigation and focus scrollable reference text', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('main-content');

  await openSection(page, 'Exam Simulation');
  const passage = page.locator('.p2-passage');
  await expect(passage).toHaveAttribute('tabindex', '0');
  await passage.focus();
  expect(await passage.evaluate((el) => document.activeElement === el)).toBe(true);
});

test('candidate guide is keyboard accessible and returns focus when closed', async ({ page }) => {
  await page.goto('/');
  const opener = page.getByRole('button', { name: 'Open candidate guide' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Candidate guide' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Save a backup');
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('empty dashboard offers a clear first-run path into practice and the guide', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Start here' })).toBeVisible();
  await page.getByRole('button', { name: 'Start first practice' }).click();
  await expect(page.getByRole('heading', { name: /Typing practice/i })).toBeVisible();
});
