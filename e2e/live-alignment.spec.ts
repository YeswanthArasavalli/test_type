import { expect, test, type Page } from '@playwright/test';

const TITLE = 'Alignment Audit Passage';
const TEXT = 'A clear message respects the record.';

async function openSection(page: Page, name: string) {
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name }).click();
}

async function joinText(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((elements) => elements.map((element) => element.textContent ?? '').join(''));
}

async function startPracticeWithCustomPassage(page: Page) {
  await openSection(page, 'Custom Passages');
  await page.getByLabel('Title', { exact: true }).fill(TITLE);
  await page.getByLabel('Passage text').fill(TEXT);
  await page.getByLabel('Hard copy availability').selectOption('No');
  await page.getByRole('button', { name: 'Save passage' }).click();
  await expect(page.locator('.p3-passage-list')).toContainText(TITLE);
  await page.getByLabel('Search title, category, or text').fill(TITLE);
  const item = page.locator('.p3-passage-list article').filter({ hasText: TITLE });
  await item.getByRole('button', { name: 'Preview' }).click();
  await page.locator('.p3-modal').getByRole('button', { name: 'Start practice' }).click();
  await expect(page.locator('.passage-display')).toContainText(TEXT);
}

async function coreErrorCount(page: Page) {
  return page.locator('.result-card .core-result-grid > div').filter({ hasText: 'ERRORS' }).locator('strong').innerText();
}

test('skipped space moves the cursor to the next expected character and reports one isolated error', async ({ page }) => {
  await startPracticeWithCustomPassage(page);
  const input = page.getByRole('textbox', { name: 'Type the passage here' });

  await input.pressSequentially('Aclear');
  await expect(page.locator('.passage-display .typed-missing')).toHaveText([' ']);
  await expect(page.locator('.passage-display .typed-wrong')).toHaveCount(0);
  expect(await joinText(page, '.passage-display .typed-correct')).toBe('Aclear');
  const cursor = page.locator('.passage-display .current-char');
  await expect(cursor).toHaveCount(1);
  await expect(cursor).toHaveText(' ');

  await input.pressSequentially(' message respects the record.');
  await expect(page.locator('.passage-display .typed-wrong')).toHaveCount(0);
  expect(await joinText(page, '.passage-display .typed-missing')).toBe(' ');
  expect(await joinText(page, '.passage-display .typed-correct')).toBe('Aclear message respects the record.');
  await page.getByRole('button', { name: 'Finish session' }).click();

  await expect(page.locator('.result-card')).toBeVisible();
  expect(await coreErrorCount(page)).toBe('1');
  expect(await page.locator('.p5-inline-result .mistake-type').allTextContents()).toEqual(['Missing character']);
});

test('skipped word keeps all later correct words green and reports only isolated missing errors', async ({ page }) => {
  await startPracticeWithCustomPassage(page);
  const input = page.getByRole('textbox', { name: 'Type the passage here' });

  await input.pressSequentially('A message respects the record.');
  await expect(page.locator('.passage-display .typed-wrong')).toHaveCount(0);
  expect(await joinText(page, '.passage-display .typed-missing')).toBe('clear ');
  expect(await joinText(page, '.passage-display .typed-correct')).toBe('A message respects the record.');
  await expect(page.locator('.passage-display .typed-extra')).toHaveCount(0);
  await page.getByRole('button', { name: 'Finish session' }).click();

  await expect(page.locator('.result-card')).toBeVisible();
  expect(await coreErrorCount(page)).toBe('6');
  const labels = await page.locator('.p5-inline-result .mistake-type').allTextContents();
  expect(labels).toEqual([
    'Missing character',
    'Missing character',
    'Missing character',
    'Missing character',
    'Missing character',
    'Missing character',
    'Missing word',
  ]);
  await expect(page.locator('.p5-inline-result')).not.toContainText('Wrong word');
  await expect(page.locator('.p5-inline-result')).not.toContainText('Wrong character');
  await expect(page.locator('.p5-inline-result')).not.toContainText('Extra word');

  await page.locator('details.forensics-disclosure summary').click();
  await expect(page.locator('details.forensics-disclosure .forensics-body')).toContainText('Detailed metrics');
});

test('accuracy practice re-aligns skipped words in the live reference without marking later text wrong', async ({ page }) => {
  await openSection(page, 'Accuracy Practice');
  await page.getByRole('button', { name: 'Start accuracy attempt' }).click();
  const reference = page.locator('.p2-reference');
  await expect(reference).toBeVisible();

  const referenceText = await reference.evaluate((element) =>
    [...element.children]
      .filter((child) => child.tagName === 'SPAN')
      .map((child) => (child.querySelector('br') ? '\n' : (child.textContent ?? '')))
      .join(''),
  );
  const source = (referenceText.split('\n')[0] ?? '').slice(0, 90);
  const skipped = source.match(/^(\S+)\s+(\S+)\s+/u);
  expect(skipped, 'first reference line should contain at least two words').not.toBeNull();
  const typed = `${skipped![1]} ${source.slice(skipped![0].length)}`;

  const input = page.getByRole('textbox', { name: 'Examination typing input' });
  await input.pressSequentially(typed);

  await expect(reference.locator('.typed-wrong')).toHaveCount(0);
  expect(await joinText(page, '.p2-reference .typed-correct')).toBe(typed);
  expect((await reference.locator('.typed-missing').count())).toBeGreaterThan(0);
  await expect(reference.locator('.p5-current-character')).toHaveCount(1);

  await page.getByRole('button', { name: 'Submit attempt' }).click();
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  await expect(page.locator('.p2-result-card')).not.toContainText('Wrong word');
  await expect(page.locator('.p2-result-card')).not.toContainText('Wrong character');
});

test('blind exam presets keep the reference neutral while typing shifted text', async ({ page }) => {
  await openSection(page, 'Exam Simulation');
  await page.getByRole('button', { name: 'Start AP High Court simulation' }).click();
  const reference = page.locator('.p2-reference');
  await expect(reference).toBeVisible();
  const input = page.getByRole('textbox', { name: 'Examination typing input' });
  await expect(input).toBeVisible();
  await input.pressSequentially('The registry');
  await expect(reference.locator('span')).not.toHaveCount(0);
  await expect(reference.locator('.typed-correct, .typed-wrong, .typed-missing, .typed-extra, .p5-current-character, .p5-current-word')).toHaveCount(0);
  await expect(page.locator('.p2-live')).toHaveCount(0);
});
