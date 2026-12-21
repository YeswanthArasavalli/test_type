import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const baseURL = 'https://typing-trainer-blush.vercel.app/';
const outputDir = path.resolve('qa/evidence/phase5g-final-production');
await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const browserVersion = browser.version();
const resultPath = path.join(outputDir, 'results.json');
const selectedGate = process.argv[2] ?? 'all';
let prior = {};
try { prior = JSON.parse(await readFile(resultPath, 'utf8')); } catch {}
const evidence = {
  ...prior,
  productionURL: baseURL,
  browser: `Chromium ${browserVersion}`,
  startedAt: new Date().toISOString(),
  gates: prior.gates ?? {},
  notes: prior.notes ?? [],
};
delete evidence.fatalError;

function record(name, status, details) {
  evidence.gates[name] = { status, completedAt: new Date().toISOString(), ...details };
}

async function newProductionPage(context) {
  const page = await context.newPage();
  const response = await page.goto(baseURL, { waitUntil: 'networkidle', timeout: 60_000 });
  if (!response || !response.ok()) throw new Error(`Production navigation failed: HTTP ${response?.status() ?? 'no response'}`);
  if (new URL(page.url()).origin !== new URL(baseURL).origin) throw new Error(`Unexpected production origin: ${page.url()}`);
  await expect(page.locator('.sidebar nav')).toBeVisible({ timeout: 20_000 });
  return { page, response };
}

async function readSyntheticExamRecords(page) {
  return page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('ap-typing-trainer');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onupgradeneeded = () => { request.transaction?.abort(); reject(new Error('Unexpected database upgrade during read-only inspection')); };
    });
    try {
      if (!db.objectStoreNames.contains('exams')) return [];
      return await new Promise((resolve, reject) => {
        const request = db.transaction('exams', 'readonly').objectStore('exams').getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally { db.close(); }
  });
}

async function saveShot(page, name, fullPage = true) {
  const target = path.join(outputDir, `${name}.png`);
  await page.screenshot({ path: target, fullPage });
  return path.basename(target);
}

try {
  // A16: measured wall-clock pause and actual reload recovery.
  if (selectedGate === 'all' || selectedGate === '16') {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const { page, response } = await newProductionPage(context);
    const headers = response.headers();
    await page.getByLabel('Session type').selectOption('All types').catch(() => {});
    await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
    const initialRows = await page.locator('.history-row').count();
    await page.locator('.sidebar nav').getByRole('button', { name: 'Endurance Training' }).click();
    await page.getByLabel('Minutes').selectOption('5');
    await saveShot(page, 'A16-endurance-setup');
    await page.getByRole('button', { name: 'Start endurance session' }).click();
    const input = page.getByRole('textbox', { name: 'Examination typing input' });
    const typedBefore = 'The Court, on 12 May, received ';
    await input.pressSequentially(typedBefore, { delay: 0 });
    const firstActiveStart = Date.now();
    await page.waitForTimeout(1_500);
    const firstActiveMs = Date.now() - firstActiveStart;
    await saveShot(page, 'A16-endurance-active');
    await page.getByRole('button', { name: 'Pause' }).click();
    const measuredPauseStart = Date.now();
    await saveShot(page, 'A16-endurance-paused');
    await page.waitForTimeout(12_000);
    await page.getByRole('button', { name: 'Resume' }).click();
    const measuredPauseMs = Date.now() - measuredPauseStart;
    const secondActiveStart = Date.now();
    const typedAfter = 'two records.';
    await input.pressSequentially(typedAfter, { delay: 0 });
    await page.waitForTimeout(1_500);
    const secondActiveMs = Date.now() - secondActiveStart;
    const expectedAnswer = typedBefore + typedAfter;
    const liveAnswer = await input.inputValue();
    await saveShot(page, 'A16-endurance-before-reload');
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.sidebar nav').getByRole('button', { name: 'Endurance Training' }).click();
    await expect(page.getByRole('status')).toContainText(/interrupted session was recovered/i, { timeout: 20_000 });
    const recoveryNotice = await page.getByRole('status').innerText();
    await saveShot(page, 'A16-endurance-recovered-status');
    await page.waitForTimeout(500);
    await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
    await page.getByLabel('Session type').selectOption('Endurance practice');
    await expect(page.locator('.history-row')).toHaveCount(1, { timeout: 20_000 });
    const rowCountAfterRecovery = await page.locator('.history-row').count();
    const rowText = await page.locator('.history-row').first().innerText();
    await page.getByRole('button', { name: /View saved details/ }).click();
    const detailText = await page.getByRole('dialog').innerText();
    const detailShot = await saveShot(page, 'A16-endurance-recovered-details');
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
    await page.getByLabel('Session type').selectOption('Endurance practice');
    const rowCountAfterRepeatReload = await page.locator('.history-row').count();
    const records = await readSyntheticExamRecords(page);
    const endurance = records.filter((x) => x.mode === 'endurance');
    const recordSummary = endurance.map((x) => ({ id: x.id, status: x.status, reason: x.reason, answer: x.answer, activeSeconds: x.metrics?.activeSeconds, pausedSeconds: x.pausedSeconds, finishedAt: x.finishedAt }));
    const detailActive = detailText.match(/Active duration\s+(\d+) seconds/i)?.[1] ?? null;
    const detailPaused = detailText.match(/Paused duration\s+(\d+(?:\.\d+)?) seconds/i)?.[1] ?? null;
    const detailTotal = detailText.match(/Elapsed active plus paused\s+(\d+(?:\.\d+)?) seconds/i)?.[1] ?? null;
    const durationsDisplay = detailActive !== null && detailPaused !== null && detailTotal !== null;
    const activeMatchesStorage = durationsDisplay && Number(detailActive) === endurance[0]?.metrics?.activeSeconds;
    const pausedMatchesMeasurement = durationsDisplay && Math.abs(Number(detailPaused) - measuredPauseMs / 1000) <= 1.5;
    const totalMatchesComponents = durationsDisplay && Math.abs(Number(detailTotal) - (Number(detailActive) + Number(detailPaused))) < 0.001;
    const passed = initialRows === 0 && liveAnswer === expectedAnswer && rowCountAfterRecovery === 1 && rowCountAfterRepeatReload === 1 && endurance.length === 1 && endurance[0].status === 'interrupted' && endurance[0].answer === expectedAnswer && /interrupted/i.test(detailText) && activeMatchesStorage && pausedMatchesMeasurement && totalMatchesComponents;
    record('A16', passed ? 'Pass' : 'Fail', {
      expected: 'One interrupted endurance record preserving typed text and showing active, measured paused, and active+paused durations after reload; second reload must not duplicate it.',
      actual: { initialHistoryRows: initialRows, inputMatchedBeforeReload: liveAnswer === expectedAnswer, expectedAnswer, liveAnswer, firstActiveMilliseconds: firstActiveMs, secondActiveMilliseconds: secondActiveMs, measuredPauseMilliseconds: measuredPauseMs, recoveryNotice, rowText, rowCountAfterRecovery, rowCountAfterRepeatReload, detailActiveSeconds: detailActive === null ? null : Number(detailActive), detailPausedSeconds: detailPaused === null ? null : Number(detailPaused), detailTotalSeconds: detailTotal === null ? null : Number(detailTotal), activeMatchesStorage, pausedMatchesMeasurement, totalMatchesComponents, records: recordSummary },
      screenshots: ['A16-endurance-setup.png', 'A16-endurance-active.png', 'A16-endurance-paused.png', 'A16-endurance-before-reload.png', detailShot],
      responseStatus: response.status(), server: headers.server ?? null,
    });
    await context.close();
    await writeFile(resultPath, JSON.stringify(evidence, null, 2));
  }

  // A17: exact rendered production prefix, sent as sequential keyboard events.
  if (selectedGate === 'all' || selectedGate === '17') {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const { page, response } = await newProductionPage(context);
    await page.locator('.sidebar nav').getByRole('button', { name: 'Exam Simulation' }).click();
    await page.getByLabel('Profile').selectOption('custom');
    await page.getByLabel('Maximum marks').fill('100');
    await page.getByLabel('Basis').selectOption('entry-events');
    for (const label of ['Per character error', 'Per incorrect word', 'Per corrected mistake', 'Per Backspace action', 'Per typing mistake', 'Per invalid key action', 'Per deleted character']) await page.getByLabel(label).fill('0');
    await page.getByLabel('Per omitted word').fill('1');
    await page.getByLabel('Per extra word').fill('1');
    await page.getByLabel('Duration').selectOption('10');
    await page.getByLabel('Allow early submission').check();
    const passageOption = page.locator('.p2-select select option').filter({ hasText: 'Assessment of a Disputed Service Record' }).first();
    const passageValue = await passageOption.getAttribute('value');
    if (!passageValue) throw new Error('Built-in passage option was not present in production UI');
    await page.locator('.p2-select select').selectOption(passageValue);
    const reference = await page.locator('.p2-passage').innerText();
    const prefix = [...reference].slice(0, 876).join('');
    const actualReferenceCharacters = [...reference].length;
    await saveShot(page, 'A17-long-prefix-setup');
    await page.getByRole('button', { name: 'Start examination' }).click();
    const input = page.getByRole('textbox', { name: 'Examination typing input' });
    const typedStart = Date.now();
    await input.pressSequentially(prefix, { delay: 0 });
    const typingMilliseconds = Date.now() - typedStart;
    const typedPrefix = await input.inputValue();
    const exactPrefixMatch = typedPrefix === prefix;
    await saveShot(page, 'A17-long-prefix-before-submit');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.locator('.p5-result')).toBeVisible();
    const resultText = await page.locator('.p5-result').innerText();
    const resultsGridText = await page.locator('.p2-results').first().innerText();
    const characterRows = await page.locator('.p2-compare-table').nth(0).locator('tbody tr').count();
    const wordRows = await page.locator('.p2-compare-table').nth(1).locator('tbody tr').count();
    const resultShot = await saveShot(page, 'A17-long-prefix-result');
    const records = await readSyntheticExamRecords(page);
    const stored = records.filter((x) => x.mode === 'exam' && x.answer === prefix).at(-1);
    const score100 = /100(?:\.00)?\s*\/\s*100/.test(resultText);
    const accuracy100 = /Final-answer accuracy\s*100%/i.test(resultsGridText);
    const completionMatch = resultsGridText.match(/Completion\s*([\d.]+)%/i);
    const completion = completionMatch ? Number(completionMatch[1]) : null;
    const completionNearExpected = completion !== null && completion >= 25 && completion <= 29;
    const passed = actualReferenceCharacters === 3209 && exactPrefixMatch && score100 && accuracy100 && completionNearExpected && resultText.includes('0 omitted words') && resultText.includes('0 extra words') && resultText.includes('0 / 0') && characterRows === 0 && wordRows === 0 && stored?.score?.finalScore === 100;
    record('A17', passed ? 'Pass' : 'Fail', {
      expected: 'Exact first 876 characters of the 3,209-character built-in reference; score 100/100, 100% accuracy, about 27% completion, zero character/word differences and no suffix deductions.',
      actual: { referenceCharacters: actualReferenceCharacters, typedCharacters: [...typedPrefix].length, exactPrefixMatch, typingMilliseconds, displayedScore: resultText.match(/Final score[\s\S]{0,60}/)?.[0] ?? null, score100, accuracy100, completionPercent: completion, completionNearExpected, displayedResults: resultsGridText, characterDifferenceRows: characterRows, wordDifferenceRows: wordRows, resultText, storedRecordId: stored?.id ?? null, storedScore: stored?.score ?? null, responseStatus: response.status() },
      configuration: { maximumMarks: 100, basis: 'entry-events', characterPenalty: 0, wordPenalty: 0, correctedMistakePenalty: 0, backspacePenalty: 0, typingMistakePenalty: 0, invalidKeyPenalty: 0, deletedCharacterPenalty: 0, omittedWordPenalty: 1, extraWordPenalty: 1, durationMinutes: 10, earlySubmission: true },
      screenshots: ['A17-long-prefix-setup.png', 'A17-long-prefix-before-submit.png', resultShot],
    });
    await context.close();
    await writeFile(resultPath, JSON.stringify(evidence, null, 2));
  }

  // A18: two pages share one fresh isolated production storage context.
  if (selectedGate === 'all' || selectedGate === '18') {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const { page: pageA, response } = await newProductionPage(context);
    await pageA.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
    const initialHistoryCount = await pageA.locator('.history-row').count();
    await pageA.locator('.sidebar nav').getByRole('button', { name: 'Exam Simulation' }).click();
    await pageA.getByLabel('Duration').selectOption('1');
    await pageA.getByLabel('Allow early submission').check();
    await pageA.getByRole('button', { name: 'Start examination' }).click();
    const inputA = pageA.getByRole('textbox', { name: 'Examination typing input' });
    const answer = 'The Court';
    await inputA.pressSequentially(answer, { delay: 0 });
    await saveShot(pageA, 'A18-tab-a-active');
    const pageB = await context.newPage();
    const responseB = await pageB.goto(baseURL, { waitUntil: 'networkidle', timeout: 60_000 });
    if (!responseB?.ok()) throw new Error(`Tab B production navigation failed: HTTP ${responseB?.status() ?? 'no response'}`);
    await pageB.locator('.sidebar nav').getByRole('button', { name: 'Exam Simulation' }).click();
    const ownershipNotice = await pageB.getByText(/active in another tab/i).innerText().catch(() => null);
    const concurrentStart = pageB.getByRole('button', { name: 'Start examination' });
    const concurrentStartDisabled = await concurrentStart.isDisabled();
    await saveShot(pageB, 'A18-tab-b-owned-session-block');
    let startClickBlocked = concurrentStartDisabled;
    if (concurrentStartDisabled) {
      try { await concurrentStart.click({ timeout: 1_000 }); startClickBlocked = false; } catch { startClickBlocked = true; }
    }
    await pageA.bringToFront();
    const answerRetained = (await inputA.inputValue()) === answer;
    await pageA.getByRole('button', { name: 'Submit' }).click();
    await expect(pageA.getByRole('heading', { name: 'Session results' })).toBeVisible();
    await saveShot(pageA, 'A18-tab-a-completed');
    await pageA.getByRole('button', { name: 'Back', exact: true }).click();
    await pageA.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
    const historyAAfter = await pageA.locator('.history-row').count();
    const recordsBeforeReload = await readSyntheticExamRecords(pageA);
    const ourRecordsBeforeReload = recordsBeforeReload.filter((x) => x.mode === 'exam' && x.answer === answer);
    await pageA.reload({ waitUntil: 'networkidle' });
    await pageA.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
    const historyAAfterReload = await pageA.locator('.history-row').count();
    await pageB.reload({ waitUntil: 'networkidle' });
    await pageB.locator('.sidebar nav').getByRole('button', { name: 'Practice History' }).click();
    const historyBAfterReload = await pageB.locator('.history-row').count();
    const recordsAfterReload = await readSyntheticExamRecords(pageA);
    const ourRecordsAfterReload = recordsAfterReload.filter((x) => x.mode === 'exam' && x.answer === answer);
    const statuses = ourRecordsAfterReload.map((x) => ({ id: x.id, status: x.status, reason: x.reason, answer: x.answer }));
    const passed = initialHistoryCount === 0 && ownershipNotice !== null && concurrentStartDisabled && startClickBlocked && answerRetained && ourRecordsBeforeReload.length === 1 && ourRecordsAfterReload.length === 1 && ourRecordsAfterReload[0].status === 'completed' && historyAAfter === 1 && historyAAfterReload === 1 && historyBAfterReload === 1;
    await saveShot(pageB, 'A18-tab-b-final-history');
    record('A18', passed ? 'Pass' : 'Fail', {
      expected: 'Tab B observes Tab A ownership and cannot start concurrently; Tab A completes; exactly one completed authoritative record remains after both tabs reload.',
      actual: { initialHistoryCount, ownershipNotice, concurrentStartDisabled, startClickBlocked, answerRetained, historyAAfter, historyAAfterReload, historyBAfterReload, authoritativeRecordCountBeforeReload: ourRecordsBeforeReload.length, authoritativeRecordCountAfterReload: ourRecordsAfterReload.length, recordStatuses: statuses, responseStatusA: response.status(), responseStatusB: responseB.status() },
      screenshots: ['A18-tab-a-active.png', 'A18-tab-b-owned-session-block.png', 'A18-tab-a-completed.png', 'A18-tab-b-final-history.png'],
    });
    await context.close();
    await writeFile(resultPath, JSON.stringify(evidence, null, 2));
  }

  if (selectedGate === 'supplemental') {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const { page, response } = await newProductionPage(context);
    const navigationGlyphs = await page.locator('.nav-item .nav-mark').allTextContents();
    await page.locator('.sidebar nav').getByRole('button', { name: 'Passage Library' }).click();
    const passageCountText = await page.locator('.results-count').innerText();
    const passageCardCount = await page.locator('.passage-card').count();
    await saveShot(page, 'S01-passage-library', false);
    await page.locator('.sidebar nav').getByRole('button', { name: 'Settings' }).click();
    const targetWpm = await page.getByLabel('Target speed').inputValue();
    const targetAccuracy = await page.getByLabel('Target accuracy').inputValue();
    await page.locator('.sidebar nav').getByRole('button', { name: 'Exam Simulation' }).click();
    await page.getByLabel('Duration').selectOption('1');
    await page.getByLabel('Allow early submission').check();
    await page.getByRole('button', { name: 'Start examination' }).click();
    const initialLiveText = await page.locator('.p2-live').innerText().catch(() => 'not displayed');
    const wpmShot = await saveShot(page, 'S02-initial-live-wpm');
    const passed = passageCardCount === 350 && /350 passages/.test(passageCountText) && navigationGlyphs.every((mark) => mark && !/[ÃÂ]/.test(mark)) && targetWpm === '48' && targetAccuracy === '98' && /Calculating/i.test(initialLiveText);
    record('Supplementary', passed ? 'Pass' : 'Partial', {
      expected: '350 passages, readable navigation glyphs, fresh-context targets 48/98, and initial WPM shown as Calculating.',
      actual: { passageCountText, passageCardCount, navigationGlyphs, targetWpm, targetAccuracy, initialLiveText, responseStatus: response.status() },
      screenshots: ['S01-passage-library.png', wpmShot],
      limitations: 'Backup export/restore, invalid-backup rejection, and offline/reconnection were not exercised in this pass.',
    });
    await context.close();
    await writeFile(resultPath, JSON.stringify(evidence, null, 2));
  }

  evidence.finishedAt = new Date().toISOString();
  await writeFile(resultPath, JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify(evidence, null, 2));
} catch (error) {
  const failure = String(error?.stack ?? error);
  evidence.fatalError = failure;
  if (selectedGate !== 'all') evidence.gates[`A${selectedGate}`] = { status: 'Fail', completedAt: new Date().toISOString(), executionError: failure, screenshots: (await readdir(outputDir).catch(() => [])).filter((name) => name.startsWith(`A${selectedGate}-`) && name.endsWith('.png')) };
  evidence.finishedAt = new Date().toISOString();
  await writeFile(path.join(outputDir, 'results.json'), JSON.stringify(evidence, null, 2));
  console.error(JSON.stringify(evidence, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
