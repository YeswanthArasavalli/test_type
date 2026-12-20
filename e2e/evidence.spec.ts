import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';

test('captures desktop QA evidence for dashboard, expert practice, result, and history', async ({ page }) => {
  await page.clock.install();
  const evidence = path.join(process.cwd(), 'qa', 'evidence');
  await mkdir(evidence, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
  await page.screenshot({ path: path.join(evidence, '01-dashboard.png'), fullPage: true });

  await page.getByRole('button', { name: /Passage Library/ }).click();
  await page.getByLabel('Category').selectOption('Legal English');
  await page.getByLabel('Difficulty').selectOption('Expert');
  await page.getByRole('button', { name: /Reasoned Decision/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: path.join(evidence, '02-expert-passage-preview.png'), fullPage: true });
  const passageText = await page.locator('.preview-text').textContent();
  await page.getByRole('button', { name: /Start session/ }).click();
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await input.pressSequentially('xyz');
  await input.press('Backspace'); await input.press('Backspace'); await input.press('Backspace');
  await input.pressSequentially(passageText?.slice(0, 25) ?? '');
  await expect(page.locator('.metric-strip')).toContainText('CORRECTED MISTAKES3');
  await page.screenshot({ path: path.join(evidence, '03-active-typing.png'), fullPage: true });
  await page.clock.fastForward(30_000);
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByText('Submitted manually')).toBeVisible();
  await page.screenshot({ path: path.join(evidence, '04-completed-result.png'), fullPage: true });
  await page.getByRole('button', { name: 'Practice History' }).click();
  await expect(page.getByText('Reasoned Decision')).toBeVisible();
  await page.screenshot({ path: path.join(evidence, '05-practice-history.png'), fullPage: true });
});
