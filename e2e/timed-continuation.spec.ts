import { expect, test, type Page } from '@playwright/test';
import { buildContinuousPassage, passages } from '../src/passages';

async function openTimed(page: Page, passageId: string, minutes = '1', referenceFollowing = true, filters?: {category:string;difficulty:string}) {
  await page.addInitScript((following) => {
    const current = JSON.parse(localStorage.getItem('ap-typing-settings-v1') ?? '{}');
    localStorage.setItem('ap-typing-settings-v1', JSON.stringify({ ...current, version: 3, feedback: { ...(current.feedback ?? {}), referenceFollowing: following } }));
  }, referenceFollowing);
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Timed Tests' }).click();
  if (filters) {
    await page.getByLabel('Category filter').selectOption(filters.category);
    await page.getByLabel('Difficulty filter').selectOption(filters.difficulty);
  }
  await page.getByLabel('Practice passage').selectOption(passageId);
  await page.getByLabel('Session length').selectOption(minutes);
  await page.getByRole('button', { name: /Begin timed practice/ }).click();
}

async function crossNextBoundary(page: Page, passageId: string, includeBoundaryError = false, keyboard = false) {
  const start = passages.find((item) => item.id === passageId)!;
  const run = buildContinuousPassage(start, passages);
  const next = run.passageBoundaries[1]!;
  const target = run.text.slice(0, next.start + (includeBoundaryError ? 5 : 1));
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  let entered = target;
  if (includeBoundaryError) {
    entered = target.slice(0, start.text.length - 1) + 'x' + target.slice(start.text.length, next.start + 3) + 'y' + target.slice(next.start + 4);
    if (entered.length < 1_000) await input.pressSequentially(entered, { delay: 1 });
    else await input.fill(entered);
  } else if (keyboard && target.length < 1_000) await input.pressSequentially(target, { delay: 1 });
  else await input.fill(target);
  await expect(page.locator('.current-passage')).toHaveAttribute('data-current-passage-id', next.id);
  await expect(input).toHaveValue(entered);
  console.log(`[rendered boundary] ${start.id} -> ${next.id}; answer chars ${entered.length}; timer ${await page.locator('.live-stats strong').first().textContent()}; metrics ${await page.locator('.metric-strip').textContent()}`);
  return { run, next, answer: entered };
}

test('short original, added long-form, and generated difficulty passages continue live without resetting answer or timer', async ({ page }) => {
  const original = passages.find((item) => /^p-\d{2}$/u.test(item.id) && item.text.length < 240)!;
  const longForm = passages.filter((item) => /^p-(?:5\d|6\d|7\d|80)$/u.test(item.id)).sort((a,b) => passages.filter((p) => p.category === a.category && p.difficulty === a.difficulty).length - passages.filter((p) => p.category === b.category && p.difficulty === b.difficulty).length)[0]!;
  const generatedIntermediate = passages.filter((item) => Number(item.id.slice(2)) >= 81 && item.difficulty === 'Intermediate').at(-1)!;
  const generatedAdvanced = passages.filter((item) => Number(item.id.slice(2)) >= 81 && item.difficulty === 'Advanced').at(-1)!;
  const generatedExpert = passages.filter((item) => Number(item.id.slice(2)) >= 81 && item.difficulty === 'Expert').at(-1)!;
  for (const start of [original, longForm, generatedIntermediate, generatedAdvanced, generatedExpert]) {
    await openTimed(page, start.id);
    const before = await page.locator('.live-stats strong').first().textContent();
    const { next, answer } = await crossNextBoundary(page, start.id, start === original, start === original);
    expect(next.id).not.toBe(start.id);
    expect(answer.length).toBeGreaterThan(start.text.length);
    const input = page.getByRole('textbox', { name: 'Type the passage here' });
    if (start === original) {
      await input.pressSequentially('x', { delay: 1 });
      await input.press('Backspace');
      const followingCharacter = buildContinuousPassage(start, passages).text[answer.length]!;
      await input.pressSequentially(followingCharacter, { delay: 1 });
      await expect(page.locator('.metric-strip')).toContainText('CORRECTED MISTAKES');
      await expect(page.locator('.metric-strip')).toContainText('1');
    }
    await expect(input).toBeFocused();
    await page.waitForTimeout(1_100);
    expect(await page.locator('.live-stats strong').first().textContent()).not.toBe(before);
    await page.getByRole('button', { name: 'Finish session' }).click();
    await expect(page.getByRole('heading', { name: /Practice score/ })).toBeVisible();
    await expect(page.getByText(/Submitted manually/)).toBeVisible();
    if (start === original) await expect(page.locator('.p5-inline-result')).toContainText('Backspace actions: 1');
    await page.reload();
  }
});

test('filtered material falls through to another category while preserving negative marks and the one-minute timer', async ({ page }) => {
  const groups = new Map<string, typeof passages>();
  for (const item of passages) { const key = `${item.category}|${item.difficulty}`; groups.set(key, [...(groups.get(key) ?? []), item]); }
  const pool = [...groups.values()].sort((a,b) => a.reduce((n,p)=>n+p.text.length,0) - b.reduce((n,p)=>n+p.text.length,0))[0]!;
  const start = pool.at(-1)!;
  const run = buildContinuousPassage(start, passages);
  const firstOutside = run.passageBoundaries.find((item) => {
    const passage = passages.find((candidate) => candidate.id === item.id)!;
    return passage.category !== start.category || passage.difficulty !== start.difficulty;
  })!;
  await openTimed(page, start.id, '1', true, { category:start.category, difficulty:start.difficulty });
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  const typed = run.text.slice(0, firstOutside.start + 20);
  const withError = typed.slice(0, start.text.length - 1) + 'z' + typed.slice(start.text.length);
  await input.fill(withError);
  await expect(page.locator('.current-passage')).toHaveAttribute('data-current-passage-id', firstOutside.id);
  await expect(input).toHaveValue(withError);
  await expect(page.locator('.metric-strip')).toContainText('INCORRECT EVENTS');
  await expect(page.locator('.metric-strip')).toContainText('1');
  const remainingBefore = await page.locator('.live-stats strong').first().textContent();
  await page.waitForTimeout(1200);
  const remainingAfter = await page.locator('.live-stats strong').first().textContent();
  expect(remainingAfter).not.toBe(remainingBefore);
  await expect(page.locator('.metric-strip')).toContainText('ENTRY EVENTS');
});

test('reference following off keeps later text navigable beyond 1,200 characters without editing the answer', async ({ page }) => {
  const start = passages.find((item) => item.text.length > 1400)!;
  await page.setViewportSize({ width: 390, height: 844 });
  await openTimed(page, start.id, '1', false);
  const run = buildContinuousPassage(start, passages);
  const answer = run.text.slice(0, 1305);
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await input.fill(answer);
  await expect(page.locator('.typing-panel-head')).toContainText(`of ${run.text.length}`);
  await expect(page.getByRole('button', { name: 'Next reference text' })).toBeEnabled();
  const before = await input.inputValue();
  await page.getByRole('button', { name: 'Next reference text' }).click();
  await expect(page.locator('.typing-panel-head')).toContainText('Showing 801–2000');
  await expect(input).toHaveValue(before);
  expect(await page.locator('body').evaluate((element) => element.scrollWidth <= window.innerWidth)).toBe(true);
});

test('reference following on advances its window beyond 1,200 characters while keeping the input cumulative', async ({ page }) => {
  const start = passages.find((item) => item.text.length > 1400)!;
  await openTimed(page, start.id, '1', true);
  const run = buildContinuousPassage(start, passages);
  const answer = run.text.slice(0, 1305);
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await input.fill(answer);
  await expect(page.locator('.typing-panel-head')).toContainText('Showing 801–2000');
  await expect(input).toHaveValue(answer);
});

test('Endurance Training continues its selected passage into unique material without resetting its one answer', async ({ page }) => {
  const start = passages.find((item) => /^p-\d{2}$/u.test(item.id) && item.text.length < 240)!;
  const run = buildContinuousPassage(start, passages);
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Endurance Training' }).click();
  await page.locator('.p2-select select').selectOption(start.id);
  await page.getByRole('button', { name: 'Start endurance session' }).click();
  const input = page.getByRole('textbox', { name: 'Examination typing input' });
  const typed = run.text.slice(0, run.passageBoundaries[1]!.start + 8);
  await input.fill(typed);
  await expect(input).toHaveValue(typed);
  const nextText = passages.find((item) => item.id === run.passageBoundaries[1]!.id)!.text.slice(0, 40);
  await expect(page.locator('.p2-reference')).toContainText(nextText);
  await page.getByRole('button', { name: 'Finish endurance session' }).click();
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  await expect(page.locator('.p2-results').first()).toContainText(String(typed.length));
});

test('every supported timed duration starts with a full, unique continuation reference', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Timed Tests' }).click();
  const start = passages.find((item) => item.id === 'p-01')!;
  const run = buildContinuousPassage(start, passages);
  const durations = await page.getByLabel('Session length').locator('option').evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  expect(durations).toEqual(['0', '1', '5', '10', '15', '20', '30']);
  for (const duration of durations.slice(1)) {
    await page.getByLabel('Practice passage').selectOption(start.id);
    await page.getByLabel('Session length').selectOption(duration);
    await page.getByRole('button', { name: /Begin timed practice/ }).click();
    await expect(page.locator('.typing-panel-head')).toContainText(`of ${run.text.length}`);
    await expect(page.locator('.current-passage')).toHaveAttribute('data-current-passage-id', start.id);
    await page.getByRole('button', { name: 'Finish session' }).click();
    await expect(page.getByRole('heading', { name: /Practice score/ })).toBeVisible();
    await page.getByRole('button', { name: /Timed Tests/ }).click();
  }
});

test('an empty untimed submission appears as Empty attempt in History', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Typing Practice' }).click();
  await page.getByRole('button', { name: /Begin practice/ }).click();
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByRole('heading', { name: 'Unscored practice' })).toBeVisible();
  const historyMenu = page.getByRole('button', { name: 'Menu' });
  if (await historyMenu.isVisible()) await historyMenu.click();
  await page.getByRole('button', { name: 'Practice History' }).click();
  await expect(page.locator('.history-row')).toContainText('Empty attempt');
  await expect(page.locator('.history-row')).toContainText('N/A');
});

test('ten-minute timed run keeps cumulative progress and saves exactly once on expiry', async ({ page }) => {
  test.setTimeout(720_000);
  const start = passages.find((item) => item.text.length < 240)!;
  await openTimed(page, start.id, '10');
  const run = buildContinuousPassage(start, passages);
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  const typed = run.text.slice(0, run.passageBoundaries[2]!.start + 40);
  await input.pressSequentially(typed.slice(0, 300), { delay: 1 });
  await input.fill(typed);
  await expect(page.locator('.current-passage')).toHaveAttribute('data-current-passage-id', run.passageBoundaries[2]!.id);
  const entryEvents = await page.locator('.metric-strip').textContent();
  expect(entryEvents).toContain(String(typed.length));
  await page.waitForTimeout(601_500);
  await expect(page.getByText('Timer expired')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Practice score · Standard' })).toBeVisible();
  await page.reload();
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Practice History' }).click();
  await expect(page.locator('.history-row')).toHaveCount(1);
  await expect(page.locator('.history-row')).toContainText('timer-expired');
});
