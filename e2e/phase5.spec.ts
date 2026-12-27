import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { openExamRules } from './helpers';

const evidenceDir = 'test-results/qa-evidence/phase5';
test.beforeAll(async () => { await mkdir(evidenceDir, { recursive: true }); });

test('48 WPM default offers a one-time explicit choice for ambiguous legacy 45 WPM', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ap-typing-settings-v1', JSON.stringify({ version:2, targetWpm:45, targetAccuracy:98 })));
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name:'Settings' }).click();
  await expect(page.getByText('Your previous target is 45 WPM.')).toBeVisible();
  await page.getByRole('button', { name:'Use 48 WPM' }).click();
  await expect(page.getByLabel('Target speed')).toHaveValue('48');
  await page.screenshot({ path: `${evidenceDir}/01-48-wpm-settings.png`, fullPage: true });
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('ap-typing-settings-v1') ?? '{}'));
  expect(persisted).toMatchObject({ version:3, targetWpm:48, targetMigrationPending:false });
});

test('blind feedback keeps the passage neutral and simulated interruption disables input while the timer runs', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name:'Exam Simulation' }).click();
  await openExamRules(page);
  await page.getByLabel('Preset').selectOption('blind');
  await page.getByLabel('Duration').selectOption('1');
  await page.getByRole('checkbox', { name:/Enable simulated interruption/ }).check();
  await page.getByLabel('Simulated interruption length').selectOption('15');
  await page.screenshot({ path: `${evidenceDir}/02-blind-feedback-configuration.png`, fullPage: true });
  await page.getByRole('button', { name:'Start examination' }).click();
  const reference = page.locator('.p2-reference');
  await expect(reference).toBeVisible();
  await expect(reference.locator('.typed-correct, .typed-wrong, .p5-current-character, .p5-current-word')).toHaveCount(0);
  await expect(page.locator('.p2-live')).toHaveCount(0);
  await page.screenshot({ path: `${evidenceDir}/03-blind-active-practice.png`, fullPage: true });
  const input = page.getByRole('textbox', { name:'Examination typing input' });
  await expect(input).toBeEnabled();
  await page.clock.runFor(24_000);
  await expect(page.getByRole('status')).toContainText('examination clock continues');
  await expect(input).toBeDisabled();
});

test('all global feedback controls persist disabled while scoring and final analysis remain active', async ({ page }) => {
  const controls = ['Correct-character highlighting','Incorrect-character highlighting','Current-character highlighting','Current-word highlighting','Completed-text highlighting','Reference follows typing position','Live WPM','Live accuracy','Live error count','Timer'];
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name:'Settings' }).click();
  for (const label of controls) await page.getByRole('checkbox', { name:label, exact:true }).uncheck();
  await page.screenshot({ path: `${evidenceDir}/06-all-feedback-disabled.png`, fullPage: true });
  await page.reload();
  await page.locator('.sidebar nav').getByRole('button', { name:'Settings' }).click();
  for (const label of controls) await expect(page.getByRole('checkbox', { name:label, exact:true })).not.toBeChecked();
  await page.locator('.sidebar nav').getByRole('button', { name:'Exam Simulation' }).click();
  await openExamRules(page);
  await page.getByLabel('Duration').selectOption('1');
  await page.locator('.p2-select select').selectOption('p-01');
  await page.getByRole('button', { name:'Start examination' }).click();
  const reference=page.locator('.p2-reference');
  await expect(reference).toBeVisible();
  await page.getByRole('textbox', { name:'Examination typing input' }).fill('X');
  await expect(reference.locator('.typed-correct, .typed-wrong, .p5-current-character, .p5-current-word')).toHaveCount(0);
  await expect(page.locator('.p2-live')).toHaveCount(0);
  const snapshot=await page.evaluate(()=>JSON.parse(localStorage.getItem('typing-active-exam-v1')??'{}'));
  expect(snapshot.configuration.feedback).toMatchObject({correctHighlight:false,incorrectHighlight:false,currentCharacterHighlight:false,currentWordHighlight:false,completedTextHighlight:false,referenceFollowing:false,liveWpm:false,liveAccuracy:false,liveErrorCount:false,timer:false});
  await page.getByRole('button', { name:'Submit' }).click();
  await expect(page.getByRole('heading', { name:'Session results' })).toBeVisible();
  await expect(page.locator('.p5-result')).toContainText('Final score');
  await page.locator('details.forensics-disclosure summary').click();
  await expect(page.getByRole('heading', { name:'Detailed mistake analysis' })).toBeVisible();
  await expect(page.locator('.p2-compare-table').first()).toContainText('X');
  await expect(page.locator('.p2-compare-table').nth(1)).toContainText('Wrong word');
});

test('accelerated ten-minute printed exam retains scoring, correction, and interruption evidence', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name:'Exam Simulation' }).click();
  await openExamRules(page);
  await page.getByLabel('Preset').selectOption('printed');
  await page.getByLabel('Duration').selectOption('10');
  await page.getByLabel('Allow early submission').check();
  await page.getByLabel('Profile').selectOption('standard');
  await page.getByRole('checkbox', { name:/Enable simulated interruption/ }).check();
  await page.getByLabel('Simulated interruption length').selectOption('15');
  await page.getByRole('combobox', { name: 'Timing', exact: true }).selectOption('fixed');
  await page.getByRole('combobox', { name: 'Number', exact: true }).selectOption('1');
  await expect(page.locator('.p2-passage')).toBeVisible();
  await expect(page.getByRole('button', { name:'Print reference / Save as PDF' })).toBeVisible();
  await page.screenshot({ path: `${evidenceDir}/04-printed-paper-setup.png`, fullPage: true });
  await page.getByRole('button', { name:'Start examination' }).click();
  await expect(page.locator('.p2-reference')).toHaveCount(0);
  const input = page.getByRole('textbox', { name:'Examination typing input' });
  await input.pressSequentially('Thex');
  await input.press('Backspace');
  await input.pressSequentially('e');
  await page.clock.fastForward(300_500);
  await expect(input).toBeDisabled();
  await page.clock.fastForward(15_500);
  await expect(input).toBeEnabled();
  await input.pressSequentially(' record');
  await page.getByRole('button', { name:'Submit' }).click();
  await expect(page.getByRole('heading', { name:'Session results' })).toBeVisible();
  await expect(page.locator('.p5-result')).toContainText('Final score');
  await expect(page.locator('.p5-result')).toContainText('Backspace actions');
  await expect(page.locator('.p5-result')).toContainText('Simulated interruptions');
  await expect(page.locator('.p5-result')).toContainText('15s');
  await page.locator('details.forensics-disclosure summary').click();
  await expect(page.getByRole('heading', { name:'Detailed mistake analysis' })).toBeVisible();
  await page.screenshot({ path: `${evidenceDir}/05-scoring-mistake-results.png`, fullPage: true });
});

test('approved scoring profiles are selectable and short attempts are marked insufficient', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name:'Exam Simulation' }).click();
  await openExamRules(page);
  const profile = page.getByLabel('Profile');
  for (const [id, label] of [['no-penalty','No penalty'],['standard','Standard'],['competitive','Competitive'],['extreme','Extreme'],['custom','Custom scoring profile']]) {
    await expect(profile.locator(`option[value="${id}"]`)).toContainText(label);
  }
  await profile.selectOption('standard');
  await expect(page.locator('.p5-score-preview')).toContainText('Backspace actions');
  await expect(page.locator('.p5-score-preview')).toContainText('typing mistakes');
  await expect(page.locator('.p5-score-preview')).toContainText('invalid key actions');
  await page.getByRole('button', { name:'Start examination' }).click();
  await page.getByRole('textbox', { name:'Examination typing input' }).fill('X');
  await page.getByRole('button', { name:'Submit' }).click();
  await expect(page.locator('.p5-result')).toContainText('Insufficient attempt for an examination performance result');
  await expect(page.locator('.p5-result')).toContainText('Ordinary typing mistakes');
  await expect(page.locator('.p5-result')).toContainText('Invalid input and key events');
  await expect(page.locator('.p5-result')).toContainText('99.50 / 100');
});
