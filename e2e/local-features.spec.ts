import { expect, test } from '@playwright/test';
import { openExamRules } from './helpers';

test('dashboard glossary and backup reminder guide local-only data', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What the numbers mean' })).toBeVisible();
  await expect(page.locator('.p3-glossary')).toContainText('Gross WPM');
  await expect(page.locator('.p3-glossary')).toContainText('Where your data lives');
  await expect(page.locator('.p3-backup-reminder')).toHaveCount(0);

  await page.getByRole('button', { name: /Passage Library/ }).click();
  await page.getByRole('button', { name: /Clear Communication/ }).click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('button', { name: /Start session/ }).click();
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await input.waitFor();
  await page.clock.fastForward(60_000);
  await input.fill("A clear message respects the reader's time. State the purpose first, arrange each point in a useful order, and remove words that add no meaning. Before sending, check names, dates, figures, and attachments.");
  await expect(page.getByRole('heading', { name: 'Good work. Keep going.' })).toBeVisible();

  await page.locator('.sidebar nav').getByRole('button', { name: 'Dashboard' }).click();
  const reminder = page.locator('.p3-backup-reminder');
  await expect(reminder).toContainText('Keep a copy of your progress');
  await expect(reminder).toContainText('stored only in this browser');
  await reminder.getByRole('button', { name: 'Open backup settings' }).click();
  await expect(page.getByText(/A backup contains your practice and exam history/)).toContainText('saved exam profiles');
  await expect(page.getByText(/Last backup on this device: Never on this device/)).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  let contents = '';
  for await (const chunk of stream) contents += chunk.toString();
  const backup = JSON.parse(contents);
  expect(backup.schemaVersion).toBe(3);
  expect(backup.minimumAppVersion).toBe('v1.1');
  expect(backup.sessions).toHaveLength(1);
  expect(backup.examProfiles).toEqual([]);
  await expect(page.getByText(/Backup downloaded\. Keep the file somewhere safe/)).toBeVisible();
  await expect(page.getByText(/Last backup on this device: Never on this device/)).toHaveCount(0);

  await page.locator('.sidebar nav').getByRole('button', { name: 'Dashboard' }).click();
  await expect(page.locator('.p3-backup-reminder')).toHaveCount(0);
});

test('exam simulation saves, loads, persists, and deletes local profiles', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Exam Simulation' }).click();
  await expect(page.getByRole('heading', { name: 'Exam simulation' })).toBeVisible();
  await openExamRules(page);
  const profiles = page.locator('.p2-profiles');
  await expect(profiles).toContainText('No saved profiles yet');
  await page.getByLabel('Duration').selectOption('10');
  await page.getByLabel('Target WPM').selectOption('45');
  await page.getByLabel('Name for saved rules').fill('My district rules');
  await page.getByRole('button', { name: 'Save current rules as a local profile' }).click();
  await expect(page.locator('.p2-notice')).toContainText('Saved local profile “My district rules”');
  await expect(profiles).toContainText('1 saved profile on this device');
  await expect(page.getByLabel('Load saved rules')).toHaveValue(/.+/u);

  await page.getByLabel('Duration').selectOption('20');
  await expect(page.getByLabel('Load saved rules')).toHaveValue('');
  await page.getByLabel('Load saved rules').selectOption({ label: 'My district rules' });
  await expect(page.getByLabel('Duration')).toHaveValue('10');
  await expect(page.getByLabel('Target WPM')).toHaveValue('45');
  await expect(page.getByText('Loaded local profile “My district rules”.')).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Exam Simulation' }).click();
  await openExamRules(page);
  await expect(page.getByLabel('Duration')).toHaveValue('10');
  await expect(page.getByLabel('Load saved rules')).toHaveValue(/.+/u);

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete saved profile' }).click();
  await expect(page.locator('.p2-notice')).toContainText('Saved profile deleted. Current rules stay unchanged.');
  await expect(profiles).toContainText('No saved profiles yet');
  await expect(page.getByLabel('Duration')).toHaveValue('10');
  await expect(page.getByLabel('Load saved rules').locator('option')).toHaveCount(1);
});
