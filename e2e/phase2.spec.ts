import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openExamRules } from './helpers';

test('generic exam config, hidden passage, restrictions, result snapshot, and reload persistence', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: 'Exam Simulation' }).click();
  await openExamRules(page);
  await expect(page.getByRole('heading', { name: 'Exam simulation' })).toBeVisible();
  await expect(page.getByText('Practice simulation — not an official exam portal. Rules and cutoffs can vary by year and region.')).toBeVisible();
  await page.getByLabel('Duration').selectOption('15');
  await page.getByLabel('Target WPM').selectOption('60');
  await page.getByLabel(/Show only passages long enough/).check();
  await expect(page.locator('.p2-select select option[value="p-77"]')).toContainText('Management of a Consolidated');
  await page.locator('.p2-select select').selectOption('p-77');
  await expect(page.locator('.p2-warning')).toHaveCount(0);
  await page.getByLabel(/Show only passages long enough/).uncheck();
  await page.getByLabel('Duration').selectOption('30');
  await page.locator('.p2-select select').selectOption('p-51');
  await page.getByLabel('Passage mode').selectOption('hidden');
  await expect(page.locator('.p2-warning')).toBeVisible();
  await page.screenshot({ path: 'test-results/qa-evidence/phase2/01-exam-setup.png', fullPage: true });
  await page.getByLabel('Require a 30-second mock exercise first').check();
  await page.getByRole('button', { name: 'Start mock exercise' }).click();
  await page.getByRole('textbox', { name: 'Examination typing input' }).pressSequentially('Reason');
  await page.getByRole('button', { name: 'Finish mock' }).click();
  await expect(page.getByText(/The mock exercise is complete/)).toBeVisible();
  await page.getByRole('button', { name: 'Start examination' }).click();
  await expect(page.locator('.p2-reference')).toHaveCount(0);
  const answer = page.getByRole('textbox', { name: 'Examination typing input' });
  await answer.pressSequentially('ab');
  await page.screenshot({ path: 'test-results/qa-evidence/phase2/02-hidden-examination.png', fullPage: true });
  await answer.press('Backspace');
  await answer.press('Delete');
  await answer.press('ArrowLeft');
  await answer.pressSequentially('c');
  await answer.click({ position: { x: 10, y: 10 } });
  await answer.pressSequentially('d');
  await answer.press('Control+A');
  await answer.pressSequentially('e');
  await answer.evaluate((el) => el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: new DataTransfer() })));
  await expect(answer).toHaveValue('abcde');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  await expect(page.locator('.p2-card:not(.p5-result)')).toContainText('Configuration summary');
  await expect(page.locator('.p2-card:not(.p5-result)')).toContainText('30 minutes');
  await expect(page.locator('.p2-card:not(.p5-result)')).toContainText('Historical entry accuracy');
  await page.screenshot({ path: 'test-results/qa-evidence/phase2/03-exam-result.png', fullPage: true });
  await page.reload();
  await page.getByRole('button', { name: 'Exam Simulation' }).click();
  await openExamRules(page);
  await expect(page.getByRole('heading', { name: 'Exam simulation' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recent saved sessions' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recent saved sessions' }).locator('..')).toContainText('The Registry and the Missing Annexure');
  expect(await page.evaluate(() => indexedDB.databases().then((dbs) => dbs.find((db) => db.name === 'ap-typing-trainer')?.version))).toBe(4);
  await page.getByRole('button', { name: 'Start examination' }).click();
  await page.getByRole('textbox', { name: 'Examination typing input' }).pressSequentially('Interrupted answer');
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
  await page.getByRole('button', { name: 'Exam Simulation' }).click();
  await openExamRules(page);
  await expect(page.getByRole('heading', { name: 'Recent saved sessions' }).locator('..')).toContainText('interrupted');
  await page.getByRole('button', { name: 'Practice History' }).click();
  await page.getByLabel('Session type').selectOption('Examination');
  await expect(page.locator('.history-row')).toHaveCount(1);
  await page.getByLabel('Session type').selectOption('Interrupted examination');
  await expect(page.locator('.history-row')).toHaveCount(1);
});

test('accuracy interruptions retain their mode in history and analytics', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: 'Accuracy Practice' }).click();
  await page.getByRole('button', { name: 'Start accuracy attempt' }).click();
  await page.getByRole('textbox', { name: 'Examination typing input' }).pressSequentially('Synthetic interrupted accuracy attempt');
  await page.reload();
  await page.getByRole('button', { name: 'Accuracy Practice' }).click();
  await expect(page.getByRole('status')).toContainText('An interrupted session was recovered');
  await page.getByRole('button', { name: 'Practice History' }).click();
  await page.getByLabel('Session type').selectOption('Accuracy practice');
  await expect(page.locator('.history-row')).toHaveCount(1);
  await expect(page.locator('.history-row')).toContainText('Accuracy practice · Interrupted');
  await page.getByLabel('Session type').selectOption('Interrupted examination');
  await expect(page.locator('.history-row')).toHaveCount(0);
  await page.locator('.sidebar nav').getByRole('button', { name: 'Analytics' }).click();
  await page.getByLabel('Session type').selectOption('accuracy');
  await page.getByLabel('Status').selectOption('interrupted');
  await expect(page.getByText('Interrupted: 1')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'All-time scores and editing' })).toBeVisible();
});

test('final-answer accuracy stays consistent in filtered summary and daily analytics', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ap-typing-trainer');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction('sessions', 'readwrite');
    transaction.objectStore('sessions').put({
      id: 'synthetic-final-accuracy-regression', passageId: 'custom-accuracy', passageTitle: 'Synthetic attachments prefix',
      mode: 'Practice', completedAt: new Date().toISOString(), duration: 10, entryMetricsAvailable: true,
      grossWpm: 21.4, netWpm: 18.7, accuracy: 87.5, entered: 7, correct: 7, incorrect: 1,
      correctedMistakes: 0, remainingMistakes: 1, uncorrectedMistakes: 0, errorPercentage: 12.5,
      wordsTyped: 1, completion: 50, activeSeconds: 10, entryEvents: 7, correctEntryEvents: 7,
      incorrectEntryEvents: 0, historicalAccuracy: 100,
      scoringProfile: { id: 'standard', name: 'Standard' },
      score: { performanceEligible: true, scoreAvailable: true, grossScore: 90, characterErrorDeduction: 0, wordErrorDeduction: 0, typingMistakeDeduction: 0, invalidKeyDeduction: 0, correctionDeduction: 0, backspaceDeduction: 0, deletedCharacterDeduction: 0, omittedWordDeduction: 0, extraWordDeduction: 0, totalDeductions: 0, finalScore: 90, maximumMarks: 100, scorePercentage: 90, formula: 'Synthetic fixture' },
      provenance: { appVersion: 'v1.2', schemaVersion: 1, scoringRulesVersion: '2026.12.1', recordedAt: new Date().toISOString() },
    });
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    database.close();
  });
  await page.reload();
  await page.locator('.sidebar nav').getByRole('button', { name: 'Analytics' }).click();
  await page.getByLabel('Period').selectOption('all');
  await page.getByLabel('Session type').selectOption('normal');
  await page.getByLabel('Status').selectOption('completed');
  await expect(page.locator('.p3-stat').filter({ hasText: 'FINAL-ANSWER ACCURACY' })).toContainText('87.5%');
  await expect(page.locator('.p3-table').last().locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('.p3-table').last().locator('tbody tr')).toContainText('87.5%');
  const summaryDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export summary CSV' }).click();
  const summaryFile = await summaryDownload;
  expect((await readFile(await summaryFile.path())).toString('utf8')).toContain('87.5');
  await expect(page.getByRole('heading', { name: 'All-time scores and editing' })).toBeVisible();
});

test('examination word cap reports the rejection without accepting extra input', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Exam Simulation' }).click();
  await openExamRules(page);
  await page.getByLabel('Maximum words').fill('2');
  await page.getByRole('button', { name: 'Start examination' }).click();
  const input=page.getByRole('textbox', { name: 'Examination typing input' });
  await input.pressSequentially('one two three');
  await expect(input).toHaveValue('one two ');
  await expect(page.getByRole('status')).toContainText('Maximum word limit reached (2 words).');
});

test('corrected weaknesses personalize drills, accuracy compares attempts, endurance pauses, and print/mobile remain usable', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: 'Targeted Drills' }).click();
  await expect(page.getByText(/General drill; there is not enough recurring error evidence/)).toBeVisible();
  await page.getByRole('button', { name: 'Accuracy Practice' }).click();
  await page.locator('.p2-select select').selectOption('p-51');
  const reference = (await page.locator('.p2-passage').textContent())!;
  const wrongAttempt = reference.replace(/e/g, 'x');
  await page.getByRole('button', { name: 'Start accuracy attempt' }).click();
  const input = page.getByRole('textbox', { name: 'Examination typing input' });
  await input.fill(wrongAttempt);
  await page.getByRole('button', { name: 'Submit attempt' }).click();
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Comparison with previous attempt' })).toHaveCount(0);
  await page.locator('details.forensics-disclosure summary').click();
  const firstNet = await page.locator('.p2-results').first().locator('div').filter({hasText:'Net WPM'}).locator('strong').innerText();
  await expect(page.locator('.p2-card:not(.p5-result)')).toContainText('corrected 0');
  await page.screenshot({ path: 'test-results/qa-evidence/phase2/04-accuracy-weaknesses.png', fullPage: true });
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByRole('button', { name: 'Start accuracy attempt' }).click();
  const secondAnswer = page.getByRole('textbox', { name: 'Examination typing input' });
  await secondAnswer.fill(wrongAttempt);
  await secondAnswer.fill(reference);
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  await page.locator('details.forensics-disclosure summary').click();
  await expect(page.getByText('Comparison with previous attempt')).toBeVisible();
  await expect(page.locator('.p2-card:not(.p5-result)')).toContainText('percentage points');
  const netComparison = page.locator('.p2-compare-table').first().getByRole('row').filter({hasText:'Net WPM'});
  await expect(netComparison.locator('td').nth(0)).toHaveText(firstNet);
  await expect(netComparison.locator('td').nth(1)).not.toHaveText(firstNet);
  await expect(page.locator('.p2-card:not(.p5-result)')).toContainText(/corrected [1-9]\d*/);
  await page.screenshot({ path: 'test-results/qa-evidence/phase2/05-accuracy-comparison.png', fullPage: true });
  await page.getByRole('button', { name: 'Return' }).click();
  await page.getByRole('button', { name: 'Targeted Drills' }).click();
  await expect(page.getByText(/Generated from recurring errors/)).toBeVisible();
  await expect(page.getByText(/Supporting recorded weaknesses: e/)).toBeVisible();
  await expect(page.locator('.p2-passage')).toContainText('evidence');
  const drillText = (await page.locator('.p2-passage').textContent())!;
  await page.screenshot({ path: 'test-results/qa-evidence/phase2/06-personalized-drill.png', fullPage: true });
  await page.getByRole('button', { name: 'Start drill' }).click();
  const personalizedInput = page.getByRole('textbox', { name: 'Examination typing input' });
  await personalizedInput.fill(drillText.slice(0, 52));
  await expect(page.locator('.p2-live')).toContainText('Final accuracy 100%');
  await expect(page.locator('.p2-live')).toContainText('Remaining 0');
  await personalizedInput.fill(drillText);
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  await page.getByRole('button', { name:'Return' }).click(); await page.getByRole('button', { name:'Targeted Drills' }).click();
  await page.getByRole('button', { name:'Start drill' }).click(); await page.getByRole('textbox', { name:'Examination typing input' }).fill(drillText);
  await page.locator('details.forensics-disclosure summary').click();
  await expect(page.getByText('Comparison with previous attempt')).toBeVisible();
  await page.getByRole('button', { name:'Return' }).click();
  await page.getByRole('button', { name: 'Endurance Training' }).click();
  await page.getByRole('combobox', { name: 'Minutes' }).selectOption('5');
  await expect(page.getByRole('button', { name: 'Start endurance session' })).toBeVisible();
  await page.screenshot({ path: 'test-results/qa-evidence/phase2/07-endurance-setup.png', fullPage: true });
  await page.getByRole('button', { name: 'Start endurance session' }).click();
  await page.getByRole('textbox', { name: 'Examination typing input' }).fill('abc');
  await page.clock.fastForward(60_500);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('textbox', { name: 'Examination typing input' })).toBeDisabled();
  const pausedTimer = (await page.locator('.p2-active-head strong').textContent())!;
  expect(pausedTimer).toMatch(/^0[34]:\d{2}$/);
  await page.clock.fastForward(120_000);
  await expect(page.locator('.p2-active-head strong')).toHaveText(pausedTimer);
  await page.getByRole('button', { name: 'Resume' }).click();
  const enduranceInput = page.getByRole('textbox', { name: 'Examination typing input' });
  await enduranceInput.pressSequentially('def');
  await page.clock.fastForward(60_500);
  await enduranceInput.pressSequentially('ghi');
  await page.clock.fastForward(60_500);
  await enduranceInput.pressSequentially('jkl');
  await page.clock.fastForward(60_500);
  await enduranceInput.pressSequentially('mno');
  await page.clock.fastForward(60_500);
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  await expect(page.locator('.p2-card:not(.p5-result)')).toContainText('Performance intervals');
  const enduranceRecord = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ap-typing-trainer');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const records = await new Promise<Array<{ mode: string; status: string; metrics: { entryEvents: number; correctEntryEvents: number; incorrectEntryEvents: number }; intervals: Array<{ entryEvents: number; correctEvents: number; incorrectEvents: number }> }>>((resolve, reject) => {
      const request = database.transaction('exams', 'readonly').objectStore('exams').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return records.find((record) => record.mode === 'endurance' && record.status === 'completed');
  });
  expect(enduranceRecord).toBeDefined();
  expect(enduranceRecord!.intervals.reduce((total, interval) => total + interval.entryEvents, 0)).toBe(enduranceRecord!.metrics.entryEvents);
  expect(enduranceRecord!.intervals.reduce((total, interval) => total + interval.correctEvents, 0)).toBe(enduranceRecord!.metrics.correctEntryEvents);
  expect(enduranceRecord!.intervals.reduce((total, interval) => total + interval.incorrectEvents, 0)).toBe(enduranceRecord!.metrics.incorrectEntryEvents);
  expect(enduranceRecord!.metrics.entryEvents).toBe(15);
  expect(enduranceRecord!.intervals.slice(1).every((interval) => interval.entryEvents > 0)).toBe(true);
  await page.screenshot({ path: 'test-results/qa-evidence/phase2/08-endurance-results.png', fullPage: true });
  await page.getByRole('button', { name: 'Exam Simulation' }).click();
  await openExamRules(page);
  await page.getByLabel('Passage mode').selectOption('printed');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.p2-passage')).toBeVisible();
  await expect(page.locator('.p2-print-reference')).toHaveAttribute('data-title', 'The Registry and the Missing Annexure');
  await page.screenshot({ path: 'test-results/qa-evidence/phase2/09-print-reference.png', fullPage: true });
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Practice History' }).click();
  await expect(page.locator('.history-row')).toHaveCount(5);
  await page.getByLabel('Session type').selectOption('Accuracy practice');
  await expect(page.locator('.history-row')).toHaveCount(2);
  await page.getByLabel('Session type').selectOption('Targeted drill');
  await expect(page.locator('.history-row')).toHaveCount(2);
  await page.getByLabel('Session type').selectOption('Endurance practice');
  await expect(page.locator('.history-row')).toHaveCount(1);
});

test('390-pixel viewport supports exam setup, accuracy, drills, endurance, results, and filtered history', async ({ page }) => {
  await page.clock.install(); await page.setViewportSize({ width:390, height:844 }); await page.goto('/');
  const mobileNav=async(name:string)=>{await page.getByRole('button',{name:'Menu'}).click();await page.getByRole('button',{name}).click();};
  await mobileNav('Exam Simulation'); await openExamRules(page);
  await page.getByLabel('Duration').selectOption('15'); await page.getByLabel('Target WPM').selectOption('60');
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('Court Proceedings'); await page.getByLabel('Difficulty').selectOption('Expert');
  await page.getByLabel('Length (standardized words)').selectOption('1000-1500');
  await page.getByLabel('Show only passages long enough').check();
  await expect(page.locator('.p2-select select option[value="p-75"]')).toContainText('Preservation of an Electronic Office Record');
  await page.screenshot({ path:'test-results/qa-evidence/phase2/10-mobile-exam-setup.png', fullPage:true });
  await mobileNav('Accuracy Practice'); await page.getByRole('button', { name:'Start accuracy attempt' }).click();
  await page.getByRole('textbox', { name:'Examination typing input' }).fill('A short incomplete mobile attempt');
  await page.getByRole('button', { name:'Submit attempt' }).click(); await expect(page.getByRole('heading', { name:'Session results' })).toBeVisible();
  await page.screenshot({ path:'test-results/qa-evidence/phase2/11-mobile-result.png', fullPage:true });
  await mobileNav('Targeted Drills'); await page.getByRole('button', { name:'Start drill' }).click();
  await page.getByRole('button', { name:'Submit attempt' }).click(); await expect(page.getByRole('heading', { name:'Empty attempt' })).toBeVisible();
  await mobileNav('Endurance Training'); await page.getByRole('combobox', { name: 'Minutes' }).selectOption('5');
  await page.getByRole('button', { name:'Start endurance session' }).click();
  await page.getByRole('textbox', { name:'Examination typing input' }).fill('a');
  await page.getByRole('button', { name:'Pause' }).click();
  await page.clock.fastForward(90_000); await page.getByRole('button', { name:'Resume' }).click(); await page.clock.fastForward(300_500);
  await expect(page.locator('.p2-card:not(.p5-result)')).toContainText('Performance intervals');
  await mobileNav('Practice History'); await expect(page.locator('.history-row')).toHaveCount(3);
  await page.getByLabel('Session type').selectOption('Endurance practice'); await expect(page.locator('.history-row')).toHaveCount(1);
  expect(await page.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(true);
});

test('enabled editing, word limit, and expiry boundary are enforced', async ({ page }) => {
  await page.clock.install(); await page.goto('/'); await page.getByRole('button', { name:'Exam Simulation' }).click(); await openExamRules(page);
  await page.getByLabel('Duration').selectOption('1'); await page.getByLabel('Maximum words').fill('1');
  for (const label of ['Backspace','Delete','Arrow navigation','Home / End','Text selection','Mouse caret','Clipboard','Ctrl / Meta shortcuts']) await page.getByLabel(label, { exact:true }).check();
  await page.getByRole('button', { name:'Start examination' }).click();
  const input = page.getByRole('textbox', { name:'Examination typing input' });
  await input.pressSequentially('abc'); await input.press('Home'); await input.press('Delete');
  await expect(input).toHaveValue('bc');
  await input.press('End'); await input.press('Backspace'); await expect(input).toHaveValue('b');
  await input.press('Control+A'); await input.pressSequentially('gamma'); await expect(input).toHaveValue('gamma');
  await input.press('Space'); await expect(input).toHaveValue('gamma '); await input.pressSequentially('beta'); await expect(input).toHaveValue('gamma ');
  await input.press('Control+Z'); await expect(input).toHaveValue('gamma');
  await input.press('Control+Y'); await expect(input).toHaveValue('gamma ');
  await page.clock.fastForward(60_500); await expect(page.getByRole('heading', { name:'Session results' })).toBeVisible();
  await expect(input).toHaveCount(0);
  await expect(page.getByText(/timer-expired/)).toBeVisible();
});
