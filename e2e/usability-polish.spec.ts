import { expect, test } from '@playwright/test';

test('practice and timed setup filters retain valid selections and support mobile widths', async ({ page }) => {
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const section of ['Typing Practice', 'Timed Tests']) {
      await page.goto('/');
      const menu = page.getByRole('button', { name: 'Menu' });
      if (await menu.isVisible()) await menu.click();
      await page.locator('.sidebar nav').getByRole('button', { name: section }).click();
      const category = page.getByLabel('Category filter');
      const difficulty = page.getByLabel('Difficulty filter');
      const passage = page.getByLabel('Practice passage');
      await expect(category).toHaveValue('All');
      await expect(difficulty).toHaveValue('All');
      await expect(page.getByRole('status')).toContainText('350 passages available');

      await category.selectOption('General English');
      await difficulty.selectOption('Advanced');
      await expect(page.getByRole('status')).not.toContainText('350 passages available');
      const selectedId = await passage.inputValue();
      expect(await passage.locator('option').evaluateAll((options, id) => options.some((option) => (option as HTMLOptionElement).value === id), selectedId)).toBe(true);
      expect(await page.locator('html').evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(width);

      if (section === 'Timed Tests') {
        await page.getByLabel('Session length').selectOption('1');
        await expect(page.getByText(/selected passage runs first, followed by unique passages matching General English \/ Advanced/)).toBeVisible();
        const selectedTitle = await passage.locator('option:checked').evaluate((element) => element.textContent?.replace(/\s+[\u2014-]\s+.*$/, '') ?? '');
        await page.getByRole('button', { name: /Begin timed practice/ }).click();
        await expect(page.getByRole('heading', { name: selectedTitle })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Finish session' })).toBeVisible();
      }
    }
  }
});

test('passage setup displays a clear no-match state and prevents an invalid start', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name: 'Typing Practice' }).click();
  const category = page.getByLabel('Category filter');
  await category.evaluate((element) => {
    const option = document.createElement('option');
    option.value = 'no-matching-category';
    option.textContent = 'No matching category';
    element.append(option);
  });
  await category.selectOption('no-matching-category');
  await expect(page.locator('.start-results-count')).toContainText('0 passages available');
  await expect(page.getByText('No passages match these filters. Try another category or difficulty.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Begin practice/ })).toBeDisabled();
});

test('backup guidance is visible and older backup preview uses candidate language', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText(/A backup contains your practice and exam history/)).toBeVisible();
  await expect(page.getByText(/To restore, choose a backup file/)).toBeVisible();
  await expect(page.getByText(/This app supports recognized backup formats from earlier versions/)).toBeVisible();
  const backup = { format: 'type-ap-backup', schemaVersion: 1, sessions: [], exams: [], customPassages: [], planCompletions: [], settings: { targetWpm: 53 } };
  await page.getByLabel('Choose backup file').setInputFiles({ name: 'older-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.locator('.p3-restore-preview')).toContainText('Earlier backup format; supported by this app.');
  await expect(page.locator('.p3-restore-preview')).not.toContainText(/Phase 5[HI]/);
});

test('training plan describes vowel-starting difficulties with the correct article', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name: 'Training Plan' }).click();
  await expect(page.getByText(/Use an Advanced passage/)).toBeVisible();
});
