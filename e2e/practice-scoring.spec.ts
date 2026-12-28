import { expect, test } from '@playwright/test';

async function openSection(page: import('@playwright/test').Page, name: string) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: name }).click();
}

test('ordinary practice is visibly unscored by default and saves that profile', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Typing Practice');
  await expect(page.getByLabel('Scoring profile')).toHaveValue('no-penalty');
  await page.getByRole('button', { name: /Begin practice/ }).click();
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('deliberate wrong text');
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.locator('.result-status-panel')).toContainText('No-penalty practice · not scored');
  await expect(page.locator('.p5-inline-result')).not.toContainText('/ 100');
  await openSection(page, 'Practice History');
  await expect(page.locator('.history-row')).toContainText('Unscored practice');
  await expect(page.locator('.history-row')).toContainText('deductions 0.00');
  await page.getByRole('button', { name: /View score details/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Character error deduction');
  await expect(page.getByRole('dialog')).toContainText('Backspace deduction');
});

test('timed practice exposes each built-in scoring profile and persists its selected deductions', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Timed Tests');
  await page.getByLabel('Session length').selectOption('1');
  for (const id of ['standard','competitive','extreme','custom'] as const) {
    await page.getByLabel('Scoring profile').selectOption(id);
    if (id === 'custom') {
      await page.getByLabel('typing Mistake Penalty').fill('1');
      await page.getByLabel('corrected Mistake Penalty').fill('2');
      await page.getByLabel('backspace Penalty').fill('1');
      await page.getByLabel('deleted Character Penalty').fill('4');
    }
    await page.getByRole('button', { name: /Begin timed practice/ }).click();
    const input = page.getByRole('textbox', { name: 'Type the passage here' });
    if (id === 'custom') { await input.pressSequentially('A cx'); await input.press('Backspace'); await input.pressSequentially('lear mess'); }
    else await input.fill('A clear mess');
    await page.getByRole('button', { name: 'Finish session' }).click();
    await expect(page.locator('.result-status-panel')).toContainText('Scored practice result');
    await expect(page.locator('.p5-inline-result')).toContainText('penalty breakdown');
    if (id === 'custom') await expect(page.locator('.p5-inline-result')).toContainText('92.00 / 100');
    await openSection(page, 'Timed Tests');
  }
  await openSection(page, 'Practice History');
  await expect(page.locator('.history-row')).toHaveCount(4);
  await expect(page.locator('.history-panel')).toContainText('Competitive');
  await expect(page.locator('.history-panel')).toContainText('Extreme');
  await expect(page.locator('.history-panel')).toContainText('Custom');
});

test('a real one-minute timer expiry saves errors, corrections, and the selected profile', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/'); await openSection(page, 'Timed Tests');
  await page.getByLabel('Session length').selectOption('1');
  await page.getByLabel('Scoring profile').selectOption('standard');
  await page.getByRole('button', { name: /Begin timed practice/ }).click();
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await input.pressSequentially('A clear message respects the rex'); await input.press('Backspace'); await input.pressSequentially('a');
  await page.waitForTimeout(61_000);
  await expect(page.locator('.result-status-panel')).toContainText('Scored practice result');
  await expect(page.getByText('Timer expired')).toBeVisible();
  await expect(page.locator('.p5-inline-result')).toContainText('Backspace actions: 1');
  await openSection(page, 'Practice History');
  await expect(page.locator('.history-row')).toContainText('Standard');
  await expect(page.locator('.history-row')).toContainText('deductions');
});

test('an added Expert filtered run includes actual unique passage content beyond its selected first passage', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Timed Tests');
  await page.getByLabel('Difficulty filter').selectOption('Expert');
  const chooser = page.getByLabel('Practice passage');
  const options = await chooser.locator('option').evaluateAll((items) => items.map((item) => ({ value: (item as HTMLOptionElement).value, text: item.textContent ?? '' })));
  const addedOptions = options.filter((option) => /^p-\d{3}$/u.test(option.value) && Number(option.value.slice(2)) >= 81);
  expect(addedOptions.length).toBeGreaterThan(1);
  const selectedOption = addedOptions[0]!;
  const secondOption = addedOptions[1]!;
  await chooser.selectOption(selectedOption.value);
  const selectedText = await page.locator('.start-preview p').textContent();
  await chooser.selectOption(secondOption.value);
  const followingText = await page.locator('.start-preview p').textContent();
  await chooser.selectOption(selectedOption.value);
  await page.getByLabel('Session length').selectOption('1');
  await page.getByRole('button', { name: /Begin timed practice/ }).click();
  await page.getByRole('button', { name: 'Finish session' }).click();
  const snapshot = await page.evaluate(async () => {
    const open = indexedDB.open('ap-typing-trainer');
    const db = await new Promise<IDBDatabase>((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    const rows = await new Promise<Array<{ passageTextSnapshot?: string }>>((resolve, reject) => { const request = db.transaction('sessions', 'readonly').objectStore('sessions').getAll(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    db.close(); return rows.at(-1)?.passageTextSnapshot ?? '';
  });
  expect(snapshot.startsWith((selectedText ?? '').slice(0, 100))).toBe(true);
  expect(snapshot).toContain((followingText ?? '').slice(0, 100));
});

test('mobile result layout remains within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/'); await openSection(page, 'Typing Practice');
  await page.getByRole('button', { name: /Begin practice/ }).click();
  await page.getByRole('button', { name: 'Finish session' }).click();
  expect(await page.locator('body').evaluate((element) => element.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.locator('.result-status-panel')).toContainText('No-penalty practice · not scored');
});
