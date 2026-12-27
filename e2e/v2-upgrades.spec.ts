import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1366, height: 768 } });

async function openSection(page: Page, name: string) {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name }).first().click();
}

async function addHardCopyPassage(page: Page, title: string, text: string) {
  await openSection(page, 'Custom Passages');
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Passage text').fill(text);
  await page.getByLabel('Hard copy availability').selectOption('Yes');
  await page.getByRole('button', { name: 'Save passage' }).click();
  await expect(page.locator('.p3-passage-list')).toContainText(title);
}

test('exam preset cards appear only on Exam Simulation and custom rules start collapsed', async ({ page }) => {
  await openSection(page, 'Typing Practice');
  await expect(page.getByRole('heading', { name: /Typing practice/i })).toBeVisible();
  await expect(page.locator('.p2-exam-presets, .start-preset-card')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Choose your exam pattern' })).toHaveCount(0);
  await expect(page.getByLabel('Session length')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Quick timed practice' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Begin practice/ })).toBeVisible();

  await page.locator('.sidebar nav').getByRole('button', { name: 'Timed Tests' }).first().click();
  await expect(page.getByRole('heading', { name: /Timed tests/i })).toBeVisible();
  await expect(page.locator('.p2-exam-presets, .start-preset-card')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Choose your exam pattern' })).toHaveCount(0);
  await expect(page.getByLabel('Session length')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Quick timed practice' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Begin timed practice/ })).toBeVisible();
  await expect(page.locator('.continuous-note').filter({ hasText: '1,000-passage library' })).toBeVisible();

  await page.locator('.sidebar nav').getByRole('button', { name: 'Exam Simulation' }).first().click();
  await expect(page.getByRole('heading', { name: 'Choose your exam pattern' })).toBeVisible();
  await expect(page.locator('.start-preset-card')).toHaveCount(4);
  for (const name of ['AP High Court', 'SSC CGL DEST', 'SSC CHSL', 'RRB NTPC']) {
    await expect(page.getByRole('button', { name: `Start ${name} simulation` })).toBeVisible();
  }
  const customRules = page.locator('details.exam-custom-rules');
  await expect(customRules).not.toHaveAttribute('open', '');
  await expect(page.getByLabel('Duration')).toBeHidden();
  await customRules.locator('summary').first().click();
  await expect(customRules).toHaveAttribute('open', '');
  await expect(page.getByLabel('Duration')).toBeVisible();
});

test('Exam Simulation preset cards keep buttons, selects, disclaimer, and metadata styled', async ({ page }) => {
  await openSection(page, 'Exam Simulation');
  await expect(page.locator('.p2-exam-presets .start-preset-start')).toHaveCount(4);
  const layout = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('.p2-exam-presets .start-preset-start')];
    const selects = [...document.querySelectorAll<HTMLSelectElement>('.p2-exam-presets select')];
    const cards = [...document.querySelectorAll<HTMLElement>('.p2-exam-presets .start-preset-card')];
    const disclaimer = document.querySelector<HTMLElement>('.p2-exam-presets .start-preset-disclaimer');
    const grid = document.querySelector<HTMLElement>('.p2-exam-presets .start-preset-grid');
    const head = document.querySelector<HTMLElement>('.p2-exam-presets .start-presets-head');
    return {
      buttonStyles: buttons.map((button) => {
        const style = getComputedStyle(button);
        const card = button.closest('.start-preset-card')!.getBoundingClientRect();
        const rect = button.getBoundingClientRect();
        return {
          background: style.backgroundColor,
          color: style.color,
          radius: parseFloat(style.borderTopLeftRadius),
          padding: parseFloat(style.padding),
          width: rect.width,
          bottomGap: Math.round(card.bottom - rect.bottom),
        };
      }),
      selectStyles: selects.map((select) => {
        const style = getComputedStyle(select);
        return {
          borderStyle: style.borderTopStyle,
          borderWidth: parseFloat(style.borderTopWidth),
          background: style.backgroundColor,
          radius: parseFloat(style.borderTopLeftRadius),
          paddingLeft: parseFloat(style.paddingLeft),
        };
      }),
      cardHeights: cards.map((card) => Math.round(card.getBoundingClientRect().height)),
      metadataCount: document.querySelectorAll('.p2-exam-presets .start-preset-meta').length,
      metaText: document.querySelector('.p2-exam-presets .start-preset-meta')?.textContent ?? '',
      disclaimerCount: [...document.querySelectorAll('p')].filter((p) => /Practice simulation — not an official exam portal/.test(p.textContent ?? '') && p.getClientRects().length > 0).length,
      disclaimerFont: disclaimer ? getComputedStyle(disclaimer).fontFamily : '',
      disclaimerSize: disclaimer ? parseFloat(getComputedStyle(disclaimer).fontSize) : 0,
      headGap: head && grid ? Math.round(grid.getBoundingClientRect().top - head.getBoundingClientRect().bottom) : 0,
    };
  });
  expect(layout.buttonStyles).toHaveLength(4);
  for (const style of layout.buttonStyles) {
    expect(style.background).not.toBe('rgba(0, 0, 0, 0)');
    expect(style.color).toBe('rgb(255, 255, 255)');
    expect(style.radius).toBeGreaterThan(0);
    expect(style.padding).toBeGreaterThanOrEqual(10);
    expect(style.width).toBeGreaterThan(300);
    expect(style.bottomGap).toBe(layout.buttonStyles[0]!.bottomGap);
  }
  expect(layout.selectStyles.length).toBeGreaterThanOrEqual(4);
  for (const style of layout.selectStyles) {
    expect(style.borderStyle).toBe('solid');
    expect(style.borderWidth).toBeGreaterThan(0);
    expect(style.background).not.toBe('rgba(0, 0, 0, 0)');
    expect(style.radius).toBeGreaterThan(0);
    expect(style.paddingLeft).toBeGreaterThan(0);
  }
  expect(layout.cardHeights.every((height) => height === layout.cardHeights[0])).toBe(true);
  expect(layout.metadataCount).toBe(4);
  expect(layout.metaText).toContain('10 minutes');
  expect(layout.disclaimerCount).toBe(1);
  expect(layout.disclaimerFont).not.toContain('Mono');
  expect(layout.disclaimerSize).toBeGreaterThanOrEqual(12);
  expect(layout.headGap).toBeGreaterThanOrEqual(12);
});

test('Typing Practice is untimed, keeps the passage visible in Hard Copy mode, and tags history', async ({ page }) => {
  await addHardCopyPassage(page, 'Hard Copy Practice Sheet', 'A clear printed practice sheet helps candidates type steadily from a physical copy while the on-screen passage stays visible for reference.');
  await openSection(page, 'Typing Practice');
  await expect(page.getByLabel('Session length')).toHaveCount(0);
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await expect(page.locator('.start-hardcopy-note')).toContainText('passage stays visible');
  await expect(page.locator('.start-preview .hardcopy-badge')).toContainText('HARD COPY MODE');
  await page.getByRole('button', { name: /Begin practice/ }).click();

  await expect(page.locator('.typing-topline')).toContainText('NORMAL PRACTICE · HARD COPY');
  await expect(page.locator('.typing-topline')).toContainText('Hard Copy mode');
  await expect(page.locator('.passage-display')).toBeVisible();
  await expect(page.locator('.live-stats')).toContainText('TIME ELAPSED');
  await expect(page.locator('.live-stats')).not.toContainText('TIME LEFT');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restart' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('A clear');
  await page.getByRole('button', { name: 'Finish session' }).click();

  await expect(page.locator('.result-card')).toContainText('HARD COPY');
  await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).first().click();
  const row = page.locator('.history-row').first();
  await expect(row).toContainText('Hard Copy');
  await page.getByLabel('History source filter').selectOption('Hard Copy');
  await expect(page.locator('.history-row')).toHaveCount(1);
  await page.getByLabel('History source filter').selectOption('On-Screen');
  await expect(page.locator('.history-row')).toHaveCount(0);
  await page.getByLabel('History source filter').selectOption('All sources');
  await page.locator('.history-detail-open').first().click();
  await expect(page.getByRole('dialog')).toContainText('Saved practice score details');
  await expect(page.getByRole('dialog')).toContainText('Hard Copy');
});

test('Timed Tests keeps quick timed starts, custom duration, and timed timer', async ({ page }) => {
  await addHardCopyPassage(page, 'Hard Copy Timed Sheet', 'A clear printed timed practice sheet helps candidates type steadily against a clock while the on-screen passage stays visible for reference.');
  await openSection(page, 'Timed Tests');
  await expect(page.getByRole('group', { name: 'Quick timed practice' })).toBeVisible();
  await expect(page.getByLabel('Session length')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quick timed practice: 1 min' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quick timed practice: 5 min' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quick timed practice: 10 min' })).toBeVisible();
  await expect(page.getByLabel('Scoring profile')).toBeVisible();
  await page.getByLabel('Session length').selectOption('5');
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await page.getByRole('button', { name: 'Quick timed practice: 1 min' }).click();
  await expect(page.locator('.typing-topline')).toContainText('TIMED PRACTICE');
  await expect(page.locator('.typing-topline')).toContainText('HARD COPY');
  await expect(page.locator('.live-stats')).toContainText('TIME LEFT');
  await expect(page.locator('.passage-display')).toBeVisible();
  await page.getByRole('button', { name: 'Finish session' }).click();
  await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).first().click();
  await expect(page.locator('.history-row').first()).toContainText('Timed practice');
  await expect(page.locator('.history-row').first()).toContainText('Hard Copy');
});

test('custom passage hard-copy flag shows in the library and passage pickers, and filters cleanly', async ({ page }) => {
  await openSection(page, 'Custom Passages');
  await page.getByLabel('Title', { exact: true }).fill('Printed Office Order');
  await page.getByLabel('Passage text').fill('All section heads shall verify the attached office order and return the signed compliance report to the registry before Friday afternoon.');
  await page.getByLabel('Hard copy availability').selectOption('Yes');
  await page.getByRole('button', { name: 'Save passage' }).click();
  await expect(page.locator('.p3-passage-list')).toContainText('Printed Office Order');
  await expect(page.locator('.p3-passage-list').locator('.hardcopy-badge').first()).toContainText('Hard Copy');
  await page.getByLabel('Passage hard copy filter').selectOption('Hard Copy');
  await expect(page.locator('.p3-passage-list')).toContainText('Printed Office Order');
  await expect(page.locator('.p3-passage-list article')).toHaveCount(1);

  await page.locator('.sidebar nav').getByRole('button', { name: 'Passage Library' }).first().click();
  await expect(page.locator('.results-count')).toContainText('1,001 passages');
  await page.getByLabel('Hard copy filter').selectOption('Hard Copy');
  await expect(page.locator('.results-count')).toContainText('1 passage');
  await expect(page.locator('.passage-card')).toHaveCount(1);
  await expect(page.locator('.passage-card')).toContainText('Printed Office Order');
  await expect(page.locator('.passage-card .hardcopy-badge')).toContainText('Hard Copy');

  await page.locator('.sidebar nav').getByRole('button', { name: 'Typing Practice' }).first().click();
  await page.getByLabel('Hard copy filter').selectOption('Hard Copy');
  await expect(page.locator('.start-results-count')).toContainText('1 passage available');
  await expect(page.getByLabel('Practice passage').locator('option')).toContainText('Printed Office Order');
  await page.getByLabel('Typing mode').selectOption('hard-copy');
  await page.getByRole('button', { name: /Begin practice/ }).click();
  await expect(page.locator('.passage-display')).toContainText('All section heads shall verify');
  await expect(page.locator('.typing-topline')).toContainText('Hard Copy');
  await page.getByRole('textbox', { name: 'Type the passage here' }).fill('All section');
  await page.getByRole('button', { name: 'Finish session' }).click();
  await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).first().click();
  await expect(page.locator('.history-row').first()).toContainText('Printed Office Order');
  await expect(page.locator('.history-row').first()).toContainText('Hard Copy');

  await page.locator('.sidebar nav').getByRole('button', { name: 'Analytics' }).first().click();
  const filteredRecords = page.locator('.p3-card').filter({ has: page.getByRole('heading', { name: 'Sessions in this view' }) });
  await page.getByLabel('Analytics source filter').selectOption('hard-copy');
  await expect(filteredRecords.locator('.p3-table')).toContainText('Printed Office Order');
  await page.getByLabel('Analytics source filter').selectOption('on-screen');
  await expect(filteredRecords.locator('.p3-table')).toHaveCount(0);
  await expect(filteredRecords.getByText('No sessions match these filters. Adjust the period or session constraints.')).toBeVisible();
});

test('Passage Library loads and filters all 1,000 passages across four length tiers quickly', async ({ page }) => {
  await openSection(page, 'Passage Library');
  await expect(page.locator('.results-count')).toContainText('1,000 passages');
  await expect(page.locator('.library-pagination')).toContainText('Showing 1–24 of 1,000');
  const lengthFilter = page.getByLabel('Passage length');
  expect(await lengthFilter.locator('option').allTextContents()).toEqual(['All lengths', 'Very Short', 'Short', 'Medium', 'Long']);
  const expectations: Array<[string, string, number]> = [['Very Short', '44 passages', 44], ['Short', '600 passages', 600], ['Medium', '306 passages', 306], ['Long', '50 passages', 50]];
  for (const [tier, count, total] of expectations) {
    const started = Date.now();
    await lengthFilter.selectOption(tier);
    await expect(page.locator('.results-count')).toContainText(count);
    await expect(page.locator('.passage-card').first().locator('.passage-tier')).toContainText(tier);
    expect(total).toBeGreaterThan(0);
    expect(Date.now() - started).toBeLessThan(3000);
  }
  await lengthFilter.selectOption('Long');
  await expect(page.locator('.library-pagination')).toContainText('Showing 1–24 of 50');
  await page.getByRole('button', { name: 'Next →' }).click();
  await expect(page.locator('.library-pagination')).toContainText('Showing 25–48 of 50');
  await page.getByLabel('Search passages').fill('zzzz-no-such-passage');
  await expect(page.locator('.results-count')).toContainText('0 passages');
});

test('Exam Simulation Hard Copy mode keeps the passage visible and is tagged in history', async ({ page }) => {
  await addHardCopyPassage(page, 'Hard Copy Exam Sheet', 'A clear printed examination passage helps candidates practice typing from a physical sheet while the on-screen reference stays visible.');
  await openSection(page, 'Exam Simulation');
  await page.getByLabel('Exam typing mode').selectOption('hard-copy');
  await expect(page.locator('.p2-hardcopy-note')).toContainText('passage stays visible');
  const card = page.locator('.start-preset-card').filter({ hasText: 'SSC CHSL' });
  await card.getByRole('button', { name: 'Start SSC CHSL simulation' }).click();
  await expect(page.locator('.p2-active-head')).toContainText('HARD COPY');
  await expect(page.locator('.p2-reference')).toBeVisible();
  await expect(page.locator('.p2-reference')).not.toBeEmpty();
  await expect(page.getByRole('button', { name: /Pause/i })).toHaveCount(0);
});
