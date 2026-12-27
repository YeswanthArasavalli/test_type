import { expect, test } from '@playwright/test';

test('dashboard, practice correction, result history, and reload persistence', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
  await expect(page.getByText('No eligible scored sessions today')).toBeVisible();
  await page.getByRole('button', { name: /Passage Library/ }).click();
  await page.getByRole('button', { name: /Clear Communication/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: /Start session/ }).click();
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await expect(input).toBeVisible();
  await input.pressSequentially('x'); await input.press('Backspace');
  await page.clock.fastForward(60_000);
  const text = "A clear message respects the reader's time. State the purpose first, arrange each point in a useful order, and remove words that add no meaning. Before sending, check names, dates, figures, and attachments.";
  await input.fill(text);
  await expect(page.getByRole('heading', { name: 'Good work. Keep going.' })).toBeVisible();
  await expect(page.getByText('Single passage completed')).toBeVisible();
  await expect(page.locator('.core-result-grid').getByText('100.0%', { exact: true }).first()).toBeVisible();
  await page.locator('details.forensics-disclosure summary').click();
  await expect(page.locator('.detailed-result-grid')).toContainText('CORRECTED MISTAKES');
  await expect(page.locator('.detailed-result-grid')).toContainText('1');
  await page.getByRole('button', { name: 'Practice History' }).click();
  await expect(page.getByText('Clear Communication')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Practice History' }).click();
  await expect(page.getByText('Clear Communication')).toBeVisible();
});

test('restart clears the edit ledger and an empty manual submission shows unavailable accuracy', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Passage Library/ }).click();
  await page.getByRole('button', { name: /Clear Communication/ }).click();
  await page.getByRole('button', { name: /Start session/ }).click();
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await input.pressSequentially('x');
  await page.getByRole('button', { name: /Restart/ }).click();
  await expect(page.getByRole('textbox', { name: 'Type the passage here' })).toHaveValue('');
  await expect(page.locator('.metric-strip')).toContainText('ENTRY EVENTS0');
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByText('Submitted manually')).toBeVisible();
  await page.locator('details.forensics-disclosure summary').click();
  await expect(page.locator('.detailed-result-grid')).toContainText('FINAL ANSWER ACCURACY');
  await expect(page.locator('.detailed-result-grid')).toContainText('Unavailable');
});

test('filters passages, saves settings, and adapts to a narrow viewport', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Passage Library/ }).click();
  await page.getByLabel('Category').selectOption('Legal English');
  await page.getByLabel('Difficulty').selectOption('Expert');
  await expect(page.getByRole('button', { name: /Reasoned Decision/ })).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel(/Target speed/).fill('55');
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByLabel(/Target speed/)).toHaveValue('55');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('button', { name: 'Dashboard' })).toBeVisible();
  expect(await page.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(true);
});

test('timed session offers pause, resume, and manual finish controls', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Timed Tests' }).click();
  await page.getByLabel('Session length').selectOption('1');
  await expect(page.getByText(/The selected passage runs first, followed by unused passages in the same category and difficulty/)).toBeVisible();
  await page.getByRole('button', { name: /Begin timed practice/ }).click();
  const activeHeader = await page.locator('.typing-panel-head').innerText();
  expect(activeHeader).toContain('Passage 1 of');
  expect(activeHeader).toContain('first 2,000 characters');
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await input.pressSequentially('The');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeEnabled();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByRole('heading', { name: 'Good work. Keep going.' })).toBeVisible();
  await expect(page.locator('.eyebrow.muted')).toContainText('SESSION COMPLETE');
  await expect(page.getByText('Submitted manually')).toBeVisible();
  await page.getByRole('button', { name: 'Practice History' }).click();
  await expect(page.getByText('Clear Communication · continuous set')).toBeVisible();
  await expect(page.locator('.history-row')).toHaveCount(1);
});
