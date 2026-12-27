import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1366, height: 768 } });

const HARD_COPY_TITLE = 'Hard Copy Registry Notice';
const HARD_COPY_TEXT = 'All section heads shall verify the attached registry notice and return the signed compliance report to the office before Friday afternoon.';
const NORMAL_TITLE = 'On-Screen Only Memo';
const NORMAL_TEXT = 'This normal custom memo remains available for on-screen typing practice only and must not appear when Hard Copy filtering is active.';
const BUILTIN_TITLE = 'Clear Communication';

async function openSection(page: Page, name: string) {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name }).first().click();
}

async function addCustomPassage(page: Page, title: string, text: string, hardCopy: boolean) {
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Passage text').fill(text);
  await page.getByLabel('Hard copy availability').selectOption(hardCopy ? 'Yes' : 'No');
  await page.getByRole('button', { name: 'Save passage' }).click();
  await expect(page.locator('.p3-passage-list')).toContainText(title);
}

test('Hard Copy empty state explains the next step and links to Custom Passages in every mode', async ({ page }) => {
  await openSection(page, 'Typing Practice');
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await expect(page.getByText('No hard-copy passages yet — mark a custom passage as Hard Copy to see it here.')).toBeVisible();
  await expect(page.getByLabel('Practice passage')).toHaveCount(0);
  await page.getByRole('button', { name: 'Go to Custom Passages →' }).click();
  await expect(page).toHaveURL(/#\/custom-passages$/u);
  await expect(page.locator('.p3-passage-list')).toBeVisible();

  await openSection(page, 'Timed Tests');
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await expect(page.getByText('No hard-copy passages yet — mark a custom passage as Hard Copy to see it here.')).toBeVisible();
  await expect(page.getByLabel('Practice passage')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Quick timed practice: 1 min' })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Begin timed practice/ })).toBeDisabled();

  await openSection(page, 'Exam Simulation');
  await page.getByLabel('Exam typing mode').selectOption('hard-copy');
  await expect(page.locator('.p2-hardcopy-empty')).toContainText('No hard-copy passages yet — mark a custom passage as Hard Copy to see it here.');
  await expect(page.locator('.p2-select select')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start AP High Court simulation' })).toBeDisabled();
  await page.locator('.p2-hardcopy-empty').getByRole('button', { name: 'Go to Custom Passages →' }).click();
  await expect(page).toHaveURL(/#\/custom-passages$/u);

  await openSection(page, 'Accuracy Practice');
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await expect(page.locator('.p2-hardcopy-empty')).toContainText('No hard-copy passages yet');
  await expect(page.locator('.p2-select select')).toHaveCount(0);

  await openSection(page, 'Endurance Training');
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await expect(page.locator('.p2-hardcopy-empty')).toContainText('No hard-copy passages yet');
  await expect(page.locator('.p2-select select')).toHaveCount(0);
});

test('Hard Copy mode selects only hard-copy passages in Typing Practice, Timed Tests, and Exam Simulation', async ({ page }) => {
  await openSection(page, 'Custom Passages');
  await addCustomPassage(page, HARD_COPY_TITLE, HARD_COPY_TEXT, true);
  await addCustomPassage(page, NORMAL_TITLE, NORMAL_TEXT, false);

  await page.locator('.sidebar nav').getByRole('button', { name: 'Typing Practice' }).first().click();
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await expect(page.locator('.start-results-count')).toContainText('1 passage available');
  await expect(page.getByLabel('Practice passage').locator('option')).toHaveCount(1);
  await expect(page.getByLabel('Practice passage').locator('option')).toContainText(HARD_COPY_TITLE);
  await expect(page.getByLabel('Practice passage').locator('option')).toContainText('Hard Copy');
  await expect(page.getByLabel('Practice passage').locator('option')).not.toContainText(/custom-|stom-|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/iu);
  await expect(page.getByLabel('Practice passage').locator('option')).not.toContainText(NORMAL_TITLE);
  await expect(page.getByLabel('Practice passage').locator('option')).not.toContainText(BUILTIN_TITLE);
  await expect(page.locator('.start-preview')).toContainText(HARD_COPY_TEXT);
  await expect(page.locator('.start-preview .hardcopy-badge')).toContainText('HARD COPY MODE · HARD COPY PASSAGE');
  await page.getByRole('button', { name: /Begin practice/ }).click();
  await expect(page.locator('.typing-topline')).toContainText('HARD COPY');
  await expect(page.locator('.passage-display')).toContainText(HARD_COPY_TEXT);
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('All section');
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.locator('.result-card')).toContainText('HARD COPY');

  await page.locator('.sidebar nav').getByRole('button', { name: 'Timed Tests' }).first().click();
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await expect(page.locator('.start-results-count')).toContainText('1 passage available');
  await expect(page.getByLabel('Practice passage').locator('option')).toHaveCount(1);
  await expect(page.getByLabel('Practice passage').locator('option')).toContainText(HARD_COPY_TITLE);
  await expect(page.getByLabel('Practice passage').locator('option')).toContainText('Hard Copy');
  await expect(page.getByLabel('Practice passage').locator('option')).not.toContainText(/custom-|stom-|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/iu);
  await expect(page.getByLabel('Practice passage').locator('option')).not.toContainText(NORMAL_TITLE);
  await expect(page.getByLabel('Practice passage').locator('option')).not.toContainText(BUILTIN_TITLE);
  await page.getByRole('button', { name: 'Quick timed practice: 1 min' }).click();
  await expect(page.locator('.typing-topline')).toContainText('TIMED PRACTICE');
  await expect(page.locator('.typing-topline')).toContainText('HARD COPY');
  await expect(page.locator('.passage-display')).toContainText(HARD_COPY_TEXT);
  await page.getByRole('button', { name: 'Finish session' }).click();

  await page.locator('.sidebar nav').getByRole('button', { name: 'Exam Simulation' }).first().click();
  await page.getByLabel('Exam typing mode').selectOption('hard-copy');
  await expect(page.locator('.p2-hardcopy-note')).toContainText('Hard Copy mode');
  await expect(page.locator('.p2-select select')).toHaveCount(1);
  const examOptions = page.locator('.p2-select select option');
  await expect(examOptions).toHaveCount(1);
  await expect(examOptions).toContainText(HARD_COPY_TITLE);
  await expect(examOptions).toContainText('Hard Copy');
  await expect(examOptions).not.toContainText(NORMAL_TITLE);
  await expect(examOptions).not.toContainText(BUILTIN_TITLE);
  await expect(page.locator('.p2-passage')).toContainText(HARD_COPY_TEXT);
  await page.getByRole('button', { name: 'Start SSC CHSL simulation' }).click();
  await expect(page.locator('.p2-active-head')).toContainText('HARD COPY');
  await expect(page.locator('.p2-active-head')).toContainText(HARD_COPY_TITLE);
  await expect(page.locator('.p2-reference')).toBeVisible();
  await expect(page.locator('.p2-reference')).toContainText(HARD_COPY_TEXT);
});

test('Hard Copy filtering also applies to Accuracy Practice and Endurance Training pickers', async ({ page }) => {
  await openSection(page, 'Custom Passages');
  await addCustomPassage(page, HARD_COPY_TITLE, HARD_COPY_TEXT, true);

  await page.locator('.sidebar nav').getByRole('button', { name: 'Accuracy Practice' }).first().click();
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await expect(page.locator('.p2-select select option')).toHaveCount(1);
  await expect(page.locator('.p2-select select option')).toContainText(HARD_COPY_TITLE);
  await expect(page.locator('.p2-select select option')).toContainText('Hard Copy');
  await expect(page.locator('.p2-select select option')).not.toContainText(BUILTIN_TITLE);
  await expect(page.locator('.p2-passage')).toContainText(HARD_COPY_TEXT);
  await expect(page.getByRole('button', { name: 'Start accuracy attempt' })).toBeEnabled();

  await page.locator('.sidebar nav').getByRole('button', { name: 'Endurance Training' }).first().click();
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await expect(page.locator('.p2-select select option')).toHaveCount(1);
  await expect(page.locator('.p2-select select option')).toContainText(HARD_COPY_TITLE);
  await expect(page.locator('.p2-select select option')).not.toContainText(BUILTIN_TITLE);
  await expect(page.locator('.p2-passage')).toContainText(HARD_COPY_TEXT);
  await page.getByRole('button', { name: 'Start endurance session' }).click();
  await expect(page.locator('.p2-active-head')).toContainText('HARD COPY');
  await expect(page.locator('.p2-reference')).toBeVisible();
  await expect(page.locator('.p2-reference')).toContainText(HARD_COPY_TEXT);
});
