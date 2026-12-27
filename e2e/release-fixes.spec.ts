import { expect, test } from '@playwright/test';
import { buildContinuousPassage, keyboardFriendlyPracticeText, passages } from '../src/passages';
import { openExamRules } from './helpers';

async function openSection(page: import('@playwright/test').Page, name: string) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: name }).click();
}

test('finishing a library-started timed run does not leave a stale preview modal over the library', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Passage Library');
  await page.locator('.passage-card').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const previewTitle = (await dialog.getByRole('heading').textContent()) ?? '';
  await dialog.getByLabel('Session').selectOption('1');
  await dialog.getByRole('button', { name: /Start session/ }).click();
  await expect(page.getByRole('textbox', { name: 'Type the passage here' })).toBeVisible();
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByRole('heading', { name: /Good work/ })).toBeVisible();
  await openSection(page, 'Passage Library');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.passage-card').first()).toBeVisible();
  await page.locator('.passage-card').nth(1).click();
  const secondTitle = await page.getByRole('dialog').getByRole('heading').textContent();
  expect((secondTitle ?? '').trim()).not.toBe(previewTitle.trim());
  await expect(page.getByRole('dialog')).not.toContainText('continuous set');
});

test('an insufficient timed attempt reports completion and warns that the raw score is not a performance result', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Timed Tests');
  await page.getByLabel('Session length').selectOption('1');
  await page.getByLabel('Scoring profile').selectOption('standard');
  await page.getByRole('button', { name: /Begin timed practice/ }).click();
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('X');
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.locator('.result-status-panel')).toContainText('Not counted');
  await expect(page.locator('.result-status-panel')).toContainText('Insufficient attempt for a performance result');
  await page.locator('details.forensics-disclosure summary').click();
  await expect(page.locator('.detailed-result-grid')).toContainText('COMPLETION');
  await expect(page.locator('.detailed-result-grid')).toContainText('%');
});

test('a timed practice attempt is scored against the starting passage instead of the full continuous library', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Timed Tests');
  await page.getByLabel('Practice passage').selectOption('p-01');
  await page.getByLabel('Session length').selectOption('1');
  await page.getByLabel('Scoring profile').selectOption('standard');
  await page.getByRole('button', { name: /Begin timed practice/ }).click();
  const firstPassage = passages.find((item) => item.id === 'p-01')!;
  const typed = keyboardFriendlyPracticeText(firstPassage.text).slice(0, 60);
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill(typed);
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.locator('.result-status-panel')).toContainText('Scored practice result');
  await expect(page.locator('.result-status-panel')).toContainText('/ 100');
  await expect(page.locator('.result-status-panel')).not.toContainText('Insufficient attempt');
  await page.locator('details.forensics-disclosure summary').click();
  const completion = page.locator('.detailed-result-grid > div').filter({ hasText: 'COMPLETION' }).locator('strong');
  await expect(completion).toHaveText('29.0%');
});

test('passage preview has formal metadata and a working scrollable region on desktop and mobile', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Passage Library');
  let longIndex = -1;
  for (let attempt = 0; attempt < 20 && longIndex < 0; attempt += 1) {
    longIndex = await page.locator('.passage-card').evaluateAll((cards) => cards.findIndex((card) => Number((card.querySelector('.passage-card-foot span')?.textContent ?? '').match(/(\d+)/)?.[1] ?? 0) > 1200));
    if (longIndex < 0) {
      const next = page.getByRole('button', { name: /Next/ });
      if (await next.isDisabled()) break;
      await next.click();
    }
  }
  expect(longIndex).toBeGreaterThanOrEqual(0);
  await page.locator('.passage-card').nth(longIndex).click();
  const dialog = page.getByRole('dialog');
  const preview = dialog.getByRole('region', { name: 'Passage preview' });
  await expect(preview).toBeVisible();
  await expect(dialog).toContainText(/words/i);
  await expect(dialog).toContainText(/estimated/i);
  const desktop = await preview.evaluate((el) => ({ overflow: getComputedStyle(el).overflowY, scrollable: el.scrollHeight > el.clientHeight }));
  expect(desktop.overflow).toBe('auto');
  expect(desktop.scrollable).toBe(true);
  await preview.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  expect(await preview.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.setViewportSize({ width: 390, height: 844 });
  const fits = await dialog.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: window.innerHeight, bodyWidth: document.body.scrollWidth, innerWidth: window.innerWidth }; });
  expect(fits.top).toBeGreaterThanOrEqual(0);
  expect(fits.bottom).toBeLessThanOrEqual(fits.height + 1);
  expect(fits.bodyWidth).toBeLessThanOrEqual(fits.innerWidth);
  await expect(dialog.getByRole('button', { name: /Start session/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await openSection(page, 'Typing Practice');
  const options = page.getByLabel('Practice passage').locator('option');
  const longest = await options.evaluateAll((nodes) => nodes.map((node, index) => ({ index, chars: Number((node.textContent ?? '').match(/(\d+) chars/)?.[1] ?? 0) })).sort((a, b) => b.chars - a.chars)[0]!);
  await page.getByLabel('Practice passage').selectOption({ index: longest.index });
  const startPreview = page.locator('.start-preview').getByRole('region', { name: 'Passage preview' });
  await expect(startPreview).toBeVisible();
  const startScroll = await startPreview.evaluate((el) => ({ overflow: getComputedStyle(el).overflowY, scrollable: el.scrollHeight > el.clientHeight }));
  expect(startScroll.overflow).toBe('auto');
  expect(startScroll.scrollable).toBe(true);
});

test('mistake report uses plain language instead of raw taxonomy and shows correct versus incorrect', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Typing Practice');
  await page.getByLabel('Scoring profile').selectOption('standard');
  await page.getByRole('button', { name: 'Begin practice' }).click();
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('B clear mesage');
  await page.getByRole('button', { name: 'Finish session' }).click();
  const report = page.locator('.p5-inline-result');
  await expect(report).toContainText('Mistake review');
  await expect(report).toContainText('Correct characters');
  await expect(report).toContainText('Incorrect characters');
  await expect(report).toContainText('Wrong character');
  await expect(report).toContainText('Missing character');
  await expect(report).toContainText('Nothing typed');
  await expect(report).not.toContainText('∅');
  const cells = await report.locator('td').allTextContents();
  expect(cells.some((text) => /^(substitution|transposition|missing|extra)$/i.test(text.trim()))).toBe(false);
  await expect(report.locator('.mistake-legend')).toContainText('correct');
  await expect(report.locator('.mistake-legend')).toContainText('incorrect');
});


test('passage library searches, paginates, and keeps card DOM small', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Passage Library');
  await expect(page.locator('.passage-card')).toHaveCount(24);
  await expect(page.locator('.library-pagination')).toContainText('Showing 1–24 of 1,000');
  const firstTitle = await page.locator('.passage-card h3').first().innerText();
  const excerpt = await page.locator('.passage-card p').first().innerText();
  expect(excerpt.length).toBeLessThan(260);
  const gridHtmlLength = await page.locator('.passage-grid').evaluate((el) => el.innerHTML.length);
  expect(gridHtmlLength).toBeLessThan(150000);
  await page.getByLabel('Search passages').fill(firstTitle);
  await expect(page.locator('.passage-card')).toHaveCount(1);
  await expect(page.locator('.passage-card h3')).toHaveText(firstTitle);
  await page.getByLabel('Search passages').fill('zzzz-no-such-passage-zzzz');
  await expect(page.locator('.passage-card')).toHaveCount(0);
  await expect(page.locator('.empty-state')).toContainText('No passages match');
  await page.getByLabel('Search passages').fill('');
  await page.getByRole('button', { name: /Next/ }).click();
  await expect(page.locator('.library-pagination')).toContainText('Showing 25–48 of 1,000');
  await page.getByRole('button', { name: /Previous/ }).click();
  await expect(page.locator('.library-pagination')).toContainText('Showing 1–24 of 1,000');
});

test('custom passages reports the full matching total instead of silently stopping at 30', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Custom Passages');
  await expect(page.locator('.p3-passage-list').locator('xpath=preceding-sibling::p[@role="status"][1]')).toContainText('Showing 30 of 1,000');
  await expect(page.locator('.p3-passage-list article')).toHaveCount(30);
  await page.getByRole('button', { name: /Show 30 more/ }).click();
  await expect(page.locator('.p3-passage-list article')).toHaveCount(60);
  await expect(page.locator('.p3-passage-list').locator('xpath=preceding-sibling::p[@role="status"][1]')).toContainText('Showing 60 of 1,000');
});

test('normal practice history details show the captured answer, reference and mistakes in a keyboard-safe dialog', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Typing Practice');
  await page.getByLabel('Scoring profile').selectOption('standard');
  await page.getByRole('button', { name: 'Begin practice' }).click();
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('B clear mesage');
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByRole('heading', { name: /Good work/ })).toBeVisible();
  await openSection(page, 'Practice History');
  const opener = page.getByRole('button', { name: /View score details/ }).first();
  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await expect(dialog).toContainText('Captured answer');
  await expect(dialog).toContainText('B clear mesage');
  await expect(dialog).toContainText('Passage reference');
  await expect(dialog).toContainText('Mistake review');
  await expect(dialog).toContainText('Wrong word');
  await expect(dialog).toContainText('Missing character');
  await expect(dialog).not.toContainText('∅');
  for (let index = 0; index < 25; index += 1) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('exam empty attempts avoid raw separators, Back returns to exam setup, and history shows a readable configuration summary', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Exam Simulation');
  await openExamRules(page);
  await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check();
  await page.getByRole('button', { name: 'Start examination' }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { name: 'Empty attempt' })).toBeVisible();
  const summary = page.locator('.p2-head p').first();
  await expect(summary).toContainText('% complete');
  await expect(summary).not.toContainText('?');
  await expect(summary).toContainText('·');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { name: 'Exam simulation' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start examination' })).toBeVisible();
  await openSection(page, 'Practice History');
  await page.getByRole('button', { name: /View saved details/ }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Empty attempt');
  await expect(dialog).toContainText('Configuration summary');
  await expect(dialog).toContainText(/1 minute/);
  await expect(dialog).toContainText(/On screen/);
  await expect(dialog).not.toContainText('durationMinutes');
  await expect(dialog).not.toContainText('{');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('exam setup defaults to a fitting passage and offers searchable selection, collapsible sections, and sticky Start', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Exam Simulation');
  const customRules = page.locator('details.exam-custom-rules');
  await expect(customRules).not.toHaveAttribute('open', '');
  await expect(page.getByLabel('Duration')).toBeHidden();
  await customRules.locator('summary').first().click();
  await expect(customRules).toHaveAttribute('open', '');
  await expect(page.locator('.p2-warning')).toHaveCount(0);
  const selectedOption = await page.locator('.p2-select select').evaluate((select) => (select as HTMLSelectElement).selectedOptions[0]?.textContent ?? '');
  expect(selectedOption).not.toContain('undersized');
  const search = page.getByLabel('Search exam passages');
  await expect(search).toBeVisible();
  const totalOptions = await page.locator('.p2-select select option').count();
  expect(totalOptions).toBeGreaterThan(100);
  await search.fill('Clear Communication');
  await expect(page.locator('.p2-select select option')).toHaveCount(1);
  await expect(page.locator('.p2-search-status')).toContainText('1 matching passage');
  expect(await page.locator('.p2-select select').evaluate((select) => (select as HTMLSelectElement).selectedOptions[0]?.textContent ?? '')).toContain('Clear Communication');
  await search.fill('');
  expect(await page.locator('.p2-select select option').count()).toBe(totalOptions);
  const presetSection = page.locator('details.p2-collapsible').filter({ has: page.locator(':scope > summary h2', { hasText: 'Practice preset' }) });
  await expect(presetSection).toHaveAttribute('open', '');
  await presetSection.locator(':scope > summary').click();
  await expect(presetSection).not.toHaveAttribute('open', '');
  await expect(page.getByLabel('Preset')).toBeHidden();
  await presetSection.locator(':scope > summary').click();
  await expect(page.getByLabel('Preset')).toBeVisible();
  const startBar = page.locator('.p2-sticky-start');
  await expect(startBar).toBeVisible();
  expect(await startBar.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
  await expect(startBar.getByRole('button', { name: 'Start examination' })).toBeVisible();
});

test('timed practice shows a clear Enter-twice rule, larger reference window, keeps the passage label until the next passage starts, and refocuses on resume', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Timed Tests');
  const start = passages.find((item) => item.id === 'p-01')!;
  const run = buildContinuousPassage(start, passages);
  const first = run.passageBoundaries[0]!;
  const next = run.passageBoundaries[1]!;
  await page.getByLabel('Practice passage').selectOption(start.id);
  await page.getByLabel('Session length').selectOption('1');
  await page.getByRole('button', { name: /Begin timed practice/ }).click();
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await expect(page.locator('.newline-rule')).toContainText(/Press Enter twice/i);
  const markerSize = await page.locator('.newline-mark').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(markerSize).toBeGreaterThanOrEqual(11);
  const displayHeight = await page.locator('.passage-display').evaluate((el) => parseFloat(getComputedStyle(el).maxHeight));
  expect(displayHeight).toBeGreaterThan(340);
  await expect(page.locator('.typing-panel-head')).toContainText('Passage 1 of');
  await expect(page.locator('.typing-panel-head')).toContainText('first 2,000 characters');
  await input.fill(run.text.slice(0, first.end));
  await expect(page.locator('.current-passage')).toHaveAttribute('data-current-passage-id', first.id);
  await input.fill(run.text.slice(0, next.start));
  await expect(page.locator('.current-passage')).toHaveAttribute('data-current-passage-id', next.id);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(input).toBeDisabled();
  await page.getByRole('button', { name: /Resume/ }).click();
  await expect(input).toBeEnabled();
  await expect(input).toBeFocused();
});

test('endurance training shows the Enter-twice paragraph rule and refocuses the typing box on Resume', async ({ page }) => {
  await page.goto('/'); await openSection(page, 'Endurance Training');
  await page.locator('.p2-select select').selectOption('p-01');
  await page.getByRole('button', { name: 'Start endurance session' }).click();
  const input = page.getByRole('textbox', { name: 'Examination typing input' });
  await expect(page.locator('.p2-newline-rule')).toContainText(/Press Enter twice/i);
  await expect(page.locator('.p2-reference .newline-mark').first()).toBeVisible();
  await input.fill('Reasoned');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(input).toBeDisabled();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(input).toBeEnabled();
  await expect(input).toBeFocused();
});
