import { expect, test, type Page } from '@playwright/test';

const widths = [320, 360, 375, 390, 430, 767, 768, 769, 800, 820, 1024, 1366];

async function openSection(page: Page, name: string) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: new RegExp(name) }).click();
}

async function readEnduranceRecord(page: Page) {
  return page.evaluate(async () => {
    const request = indexedDB.open('ap-typing-trainer');
    const db = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const records = await new Promise<any[]>((resolve, reject) => { const read = db.transaction('exams', 'readonly').objectStore('exams').getAll(); read.onsuccess = () => resolve(read.result); read.onerror = () => reject(read.error); });
    db.close();
    return records.find((record) => record.mode === 'endurance');
  });
}

test('targeted drill live metrics match its submitted final answer', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Targeted Drills');
  const reference = (await page.locator('.p2-passage').textContent()) ?? '';
  const prefix = reference.slice(0, 52);
  expect(prefix.endsWith('Each fig')).toBe(true);
  await page.getByRole('button', { name: 'Start drill' }).click();
  await page.getByRole('textbox', { name: 'Examination typing input' }).fill(prefix);
  await expect(page.locator('.p2-live')).toContainText('Final accuracy 100%');
  await expect(page.locator('.p2-live')).toContainText('Historical accuracy 100%');
  await expect(page.locator('.p2-live')).toContainText('Remaining 0');
  await page.screenshot({ path: 'test-results/qa-evidence/acceptance-drill-live.png', fullPage: true });
  await page.getByRole('button', { name: 'Submit attempt' }).click();
  await page.locator('details.forensics-disclosure summary').click();
  const resultMetrics = await page.locator('.p2-results').first().innerText();
  expect(resultMetrics).toMatch(/Final-answer accuracy\s*100%/);
  expect(resultMetrics).toMatch(/Historical entry accuracy\s*100%/);
  expect(resultMetrics).toMatch(/Entry events\s*52/);
  expect(resultMetrics).toMatch(/Correct entry events\s*52/);
  await page.screenshot({ path: 'test-results/qa-evidence/acceptance-drill-results.png', fullPage: true });
});

test('normal practice shows one incomplete-word label in its result', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Typing Practice');
  await page.getByRole('button', { name: 'Begin practice' }).click();
  const reference = (await page.locator('.passage-display').textContent()) ?? '';
  const prefix = reference.slice(0, reference.indexOf(' ') + 2);
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill(prefix);
  await page.getByRole('button', { name: 'Finish session' }).click();
  const result = await page.locator('.p5-inline-result').innerText();
  expect(result.match(/Incomplete final word:/g)).toHaveLength(1);
});

test('exam and passage-library controls fit the complete requested width matrix', async ({ page }) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 }); await page.goto('/'); await page.addStyleTag({ content: 'html { overflow-y: scroll; scrollbar-gutter: stable; }' }); await openSection(page, 'Exam Simulation');
    const exam = await page.evaluate(() => ({ client: document.documentElement.clientWidth, effectiveClient: document.documentElement.clientWidth - 15, scroll: document.documentElement.scrollWidth, mainRight: document.querySelector('main')!.getBoundingClientRect().right, mainClient: document.querySelector('main')!.clientWidth, mainScroll: document.querySelector('main')!.scrollWidth, controls: [...document.querySelectorAll('.p2-filter-grid select')].map((el) => el.getBoundingClientRect().toJSON()) }));
    expect(exam.scroll).toBeLessThanOrEqual(exam.effectiveClient); expect(exam.mainRight).toBeLessThanOrEqual(exam.effectiveClient); expect(exam.mainScroll).toBeLessThanOrEqual(exam.mainClient);
    for (const rect of exam.controls) { expect(rect.width).toBeGreaterThan(0); expect(rect.left).toBeGreaterThanOrEqual(0); expect(rect.right).toBeLessThanOrEqual(exam.effectiveClient); }
    if (width === 768) await page.screenshot({ path: 'test-results/qa-evidence/acceptance-exam-768.png', fullPage: true });
    await openSection(page, 'Passage Library');
    if (width <= 760) await page.getByRole('button', { name: /Filters/ }).click();
    const library = await page.evaluate(() => ({ client: document.documentElement.clientWidth, effectiveClient: document.documentElement.clientWidth - 15, scroll: document.documentElement.scrollWidth, mainRight: document.querySelector('main')!.getBoundingClientRect().right, mainClient: document.querySelector('main')!.clientWidth, mainScroll: document.querySelector('main')!.scrollWidth, count: document.querySelector('.results-count')!.getBoundingClientRect().width, controls: [...document.querySelectorAll('.filter-bar select')].map((el) => el.getBoundingClientRect().toJSON()) }));
    expect(library.scroll).toBeLessThanOrEqual(library.effectiveClient); expect(library.mainRight).toBeLessThanOrEqual(library.effectiveClient); expect(library.mainScroll).toBeLessThanOrEqual(library.mainClient); expect(library.count).toBeGreaterThan(0);
    for (const rect of library.controls) { expect(rect.width).toBeGreaterThan(0); expect(rect.left).toBeGreaterThanOrEqual(0); expect(rect.right).toBeLessThanOrEqual(library.effectiveClient); }
    if (width === 768) await page.screenshot({ path: 'test-results/qa-evidence/acceptance-library-768.png' });
  }
});

test('real five-minute endurance expiry reconciles active intervals and second-tab ownership', async ({ page, context }) => {
  test.setTimeout(380_000);
  await page.goto('/'); await openSection(page, 'Endurance Training'); await page.getByRole('combobox', { name: 'Minutes' }).selectOption('5');
  const reference = [...((await page.locator('.p2-passage').textContent()) ?? '')];
  await page.getByRole('button', { name: 'Start endurance session' }).click();
  const input = page.getByRole('textbox', { name: 'Examination typing input' }); let offset = 0;
  const typeBatch = async () => { const chars = reference.slice(offset, offset + 5).join(''); offset += chars.length; await input.pressSequentially(chars); };
  await typeBatch(); await page.waitForTimeout(61_000); await page.getByRole('button', { name: 'Pause' }).click(); await page.waitForTimeout(8_000);
  const other = await context.newPage(); await other.goto('/'); await openSection(other, 'Endurance Training'); await expect(other.getByRole('status')).toContainText('session is active in another tab'); await other.close();
  await page.getByRole('button', { name: 'Resume' }).click(); await typeBatch();
  for (let interval = 2; interval <= 4; interval++) { await page.waitForTimeout(interval === 2 ? 58_000 : 60_000); await typeBatch(); }
  await page.waitForTimeout(62_000);
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: 'test-results/qa-evidence/acceptance-endurance-expiry.png', fullPage: true });
  const record = await readEnduranceRecord(page);
  expect(record.reason).toBe('timer-expired'); expect(record.metrics.activeSeconds).toBeGreaterThanOrEqual(299); expect(record.pausedSeconds).toBeGreaterThanOrEqual(7); expect(record.intervals).toHaveLength(5);
  expect(record.intervals.every((interval: { entryEvents: number }) => interval.entryEvents > 0)).toBe(true);
  expect(record.intervals.reduce((sum: number, interval: { entryEvents: number }) => sum + interval.entryEvents, 0)).toBe(record.metrics.entryEvents);
  expect(record.intervals.reduce((sum: number, interval: { correctEvents: number }) => sum + interval.correctEvents, 0)).toBe(record.metrics.correctEntryEvents);
  expect(record.intervals.reduce((sum: number, interval: { incorrectEvents: number }) => sum + interval.incorrectEvents, 0)).toBe(record.metrics.incorrectEntryEvents);
});

test('manual endurance completion retains its real partial final interval', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Endurance Training'); await page.getByRole('combobox', { name: 'Minutes' }).selectOption('5');
  const reference = [...((await page.locator('.p2-passage').textContent()) ?? '')]; await page.getByRole('button', { name: 'Start endurance session' }).click();
  await page.getByRole('textbox', { name: 'Examination typing input' }).pressSequentially(reference.slice(0, 12).join('')); await page.waitForTimeout(3_500);
  await page.getByRole('button', { name: 'Finish endurance session' }).click(); await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  const record = await readEnduranceRecord(page);
  expect(record.reason).toBe('manual-submission'); expect(record.metrics.entryEvents).toBe(12); expect(record.intervals.length).toBeGreaterThan(0);
  expect(record.intervals.at(-1).endSecond).toBeGreaterThan(record.intervals.at(-1).startSecond);
  expect(record.intervals.reduce((sum: number, interval: { entryEvents: number }) => sum + interval.entryEvents, 0)).toBe(12);
});
