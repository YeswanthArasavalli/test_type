import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ viewport: { width: 1366, height: 768 } });

type UnknownRecord = Record<string, unknown>;

function fixtureSession(overrides: UnknownRecord = {}): UnknownRecord {
  const now = new Date().toISOString();
  return {
    id: 'fixture-session',
    passageId: 'p-01',
    passageTitle: 'Fixture passage',
    mode: 'Practice',
    completedAt: now,
    duration: 60,
    activeSeconds: 60,
    entryMetricsAvailable: true,
    grossWpm: 45,
    netWpm: 42,
    accuracy: 97.5,
    entered: 210,
    correct: 205,
    incorrect: 5,
    correctedMistakes: 3,
    remainingMistakes: 2,
    uncorrectedMistakes: 2,
    errorPercentage: 2.4,
    wordsTyped: 42,
    completion: 100,
    entryEvents: 210,
    correctEntryEvents: 205,
    incorrectEntryEvents: 5,
    historicalAccuracy: 97.6,
    scoringProfile: { id: 'standard', name: 'Standard' },
    score: {
      performanceEligible: true,
      scoreAvailable: true,
      grossScore: 100,
      characterErrorDeduction: 0,
      wordErrorDeduction: 0,
      typingMistakeDeduction: 0,
      invalidKeyDeduction: 0,
      correctionDeduction: 0,
      backspaceDeduction: 0,
      deletedCharacterDeduction: 0,
      omittedWordDeduction: 0,
      extraWordDeduction: 0,
      totalDeductions: 0,
      finalScore: 95,
      maximumMarks: 100,
      scorePercentage: 95,
      formula: 'Guardrail fixture',
    },
    provenance: {
      appVersion: 'v1.2',
      schemaVersion: 1,
      scoringRulesVersion: '2026.12.1',
      recordedAt: now,
    },
    ...overrides,
  };
}

async function openPage(page: Page, name: string) {
  await page.locator('.sidebar nav').getByRole('button', { name, exact: true }).click();
}

async function putStore(page: Page, store: 'sessions' | 'exams', records: UnknownRecord[]) {
  await page.evaluate(async ({ storeName, rows }) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ap-typing-trainer');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      for (const row of rows) transaction.objectStore(storeName).put(row);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Seed transaction aborted'));
    });
    db.close();
  }, { storeName: store, rows: records });
}

async function readStore<T>(page: Page, store: 'sessions' | 'exams'): Promise<T[]> {
  return page.evaluate(async (storeName) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ap-typing-trainer');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const rows = await new Promise<unknown[]>((resolve, reject) => {
      const request = db.transaction(storeName, 'readonly').objectStore(storeName).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return rows;
  }, store) as Promise<T[]>;
}

async function assertAboveFold(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  expect(box, `${selector} should have a layout box`).not.toBeNull();
  expect(box!.y, `${selector} should start inside the viewport`).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height, `${selector} should finish above 768px`).toBeLessThanOrEqual(768);
}

test('session start shows the passage heading and timer at scrollY 0 on a 1366x768 screen', async ({ page }) => {
  await page.goto('/');
  await openPage(page, 'Exam Simulation');
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.getByRole('button', { name: 'Start AP High Court simulation' }).click();
  const header = page.locator('.p2-active-head');
  await expect(header).toBeVisible();
  await expect(header.getByRole('heading')).toBeVisible();
  const timer = header.locator('> strong');
  await expect(timer).toBeVisible();
  await expect(timer).toHaveText(/^\d+:\d{2}$/);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await assertAboveFold(page, '.p2-active-head');
  await expect(page.getByRole('textbox', { name: 'Examination typing input' })).toBeVisible();
});

test('quick timed practice starts with the passage heading and timer visible at scrollY 0', async ({ page }) => {
  await page.goto('/');
  await openPage(page, 'Timed Tests');
  const quick = page.getByRole('button', { name: 'Quick timed practice: 1 min' });
  await quick.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await quick.click();
  const topline = page.locator('.typing-topline');
  await expect(topline.getByRole('heading')).toBeVisible();
  const stats = page.locator('.live-stats');
  await expect(stats).toBeVisible();
  await expect(stats).toContainText('TIME LEFT');
  await expect(stats.locator('div').first().locator('strong')).toHaveText(/^\d{2}:\d{2}$/);
  await expect(page.getByRole('textbox', { name: 'Type the passage here' })).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await assertAboveFold(page, '.typing-topline');
  await assertAboveFold(page, '.live-stats');
});

test('exam result NET WPM card matches the preset verdict calculation for AP High Court and RRB NTPC', async ({ page }) => {
  for (const shortTitle of ['AP High Court', 'RRB NTPC']) {
    await page.goto('/');
    await openPage(page, 'Exam Simulation');
    await page.getByRole('button', { name: `Start ${shortTitle} simulation` }).click();
    const input = page.getByRole('textbox', { name: 'Examination typing input' });
    await expect(input).toBeVisible();
    await input.pressSequentially('The registry');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
    const card = page.locator('.p2-result-card');
    const status = card.locator('.result-status-panel');
    await expect(status.locator('.preset-verdict strong')).toHaveText(/^(PASS|FAIL)$/);
    const coreNet = card.locator('.core-result-grid > div').filter({ hasText: 'NET WPM' }).locator('strong');
    await expect(coreNet).toHaveText(/^\d+\.\d$/);
    await card.locator('details.forensics-disclosure summary').click();
    const presetNet = card.locator('.preset-metrics > div').filter({ hasText: 'Net WPM' }).locator('strong');
    await expect(presetNet).toHaveText(/^\d+\.\d$/);
    expect(await coreNet.innerText(), `${shortTitle} core NET WPM should equal preset Net WPM`).toBe(await presetNet.innerText());
  }
});

test('exam result core ERRORS matches the preset total and hides generic practice scoring on FAIL', async ({ page }) => {
  const presets = [
    { shortTitle: 'AP High Court', errorLabel: 'Errors (incl. split words)' },
    { shortTitle: 'SSC CGL DEST', errorLabel: 'Total mistakes' },
    { shortTitle: 'SSC CHSL', errorLabel: 'Total mistakes' },
    { shortTitle: 'RRB NTPC', errorLabel: 'Total mistakes (full + half ÷ 2)' },
  ];
  for (const preset of presets) {
    await page.goto('/');
    await openPage(page, 'Exam Simulation');
    await page.getByRole('button', { name: `Start ${preset.shortTitle} simulation` }).click();
    const input = page.getByRole('textbox', { name: 'Examination typing input' });
    await expect(input).toBeVisible();
    await input.pressSequentially('Thedistrict');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();

    const card = page.locator('.p2-result-card');
    await expect(card.locator('.preset-verdict strong'), `${preset.shortTitle} short attempt should FAIL`).toHaveText('FAIL');
    const coreErrors = card.locator('.core-result-grid > div').filter({ hasText: 'ERRORS' }).locator('strong');
    await card.locator('details.forensics-disclosure summary').click();
    const presetErrors = card.locator('.preset-metrics > div').filter({ hasText: preset.errorLabel }).locator('strong').first();
    expect(await coreErrors.innerText(), `${preset.shortTitle} core ERRORS should equal preset ${preset.errorLabel}`).toBe(await presetErrors.innerText());

    const forensics = card.locator('.forensics-body');
    await expect(forensics.locator('.p2-results:not(.preset-metrics)')).toHaveCount(0);
    await expect(forensics).not.toContainText('Gross score');
    await expect(forensics).not.toContainText('Final score');
    await expect(forensics).not.toContainText(/100(?:\.00)?\s*\/\s*100/);
    await expect(forensics).not.toContainText(/Target speed\s*Met/i);
  }
});

test('exam result keeps core outcomes, PASS/FAIL, and mistake review above the fold with forensics collapsed', async ({ page }) => {
  await page.goto('/');
  await openPage(page, 'Exam Simulation');
  await page.getByRole('button', { name: 'Start AP High Court simulation' }).click();
  const input = page.getByRole('textbox', { name: 'Examination typing input' });
  await expect(input).toBeVisible();
  await input.pressSequentially('The registry');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  const status = page.locator('.p2-result-card .result-status-panel');
  await expect(status).toBeVisible();
  await expect(status.locator('.preset-verdict strong')).toHaveText(/^(PASS|FAIL)$/);
  const grid = page.locator('.p2-result-card .core-result-grid');
  await expect(grid).toBeVisible();
  for (const label of ['NET WPM', 'ACCURACY', 'ERRORS', 'BACKSPACES', 'TIME']) {
    await expect(grid).toContainText(label);
  }
  const reviewHead = page.locator('.p2-result-card .result-review-head');
  await expect(reviewHead).toBeVisible();
  await expect(reviewHead).toContainText(/mistake review/i);
  await assertAboveFold(page, '.p2-result-card .result-status-panel');
  await assertAboveFold(page, '.p2-result-card .core-result-grid');
  await assertAboveFold(page, '.p2-result-card .result-review-head');
  await assertAboveFold(page, '.p2-result-card .mistake-review-guide');

  const forensics = page.locator('.p2-result-card details.forensics-disclosure');
  await expect(forensics).not.toHaveAttribute('open', '');
  await expect(forensics.locator('.forensics-body')).not.toBeVisible();
  await expect(forensics.locator('summary')).toHaveText('Show Detailed Forensics');
  await forensics.locator('summary').click();
  await expect(forensics.locator('.forensics-body')).toBeVisible();
  await expect(forensics.locator('.forensics-body')).toContainText('Preset calculation');
});

test('legacy, short, and corrupt records do not pollute dashboard personal bests', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();

  const legacy = fixtureSession({
    id: 'legacy-high-speed',
    passageTitle: 'Legacy high speed',
    grossWpm: 180,
    netWpm: 180,
    entered: 900,
    correct: 900,
    wordsTyped: 180,
    entryEvents: 900,
    correctEntryEvents: 900,
  });
  delete legacy.provenance;

  const shortSpike = fixtureSession({
    id: 'short-spike',
    passageTitle: 'Short modern spike',
    duration: 2,
    activeSeconds: 2,
    grossWpm: 900,
    netWpm: 900,
    entered: 30,
    correct: 30,
    wordsTyped: 6,
    entryEvents: 30,
    correctEntryEvents: 30,
  });

  const valid = fixtureSession({
    id: 'valid-modern',
    passageTitle: 'Valid modern session',
    grossWpm: 45,
    netWpm: 42,
    entered: 210,
    correct: 205,
    incorrect: 5,
  });

  const corrupt = { id: 'corrupt-record', passageTitle: 'Broken payload', mode: 'Practice' };

  await putStore(page, 'sessions', [legacy, shortSpike, valid, corrupt]);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
  const best = page.locator('.p3-stat').filter({ hasText: 'BEST RECORDED SPEED' });
  await expect(best.locator('strong')).toHaveText('42.0 WPM');
  await expect(page.locator('.p3-content')).not.toContainText('180.0 WPM');
  await expect(page.locator('.p3-content')).not.toContainText('900.0 WPM');

  await openPage(page, 'Practice History');
  await expect(page.locator('.history-row')).toHaveCount(3);
  const legacyRow = page.locator('.history-row').filter({ hasText: 'Legacy high speed' });
  await expect(legacyRow).toContainText('Legacy record');
  await legacyRow.getByRole('button', { name: /Legacy high speed/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Saved practice score details' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.legacy-notice')).toContainText('Legacy record');
  await expect(dialog.locator('.legacy-notice')).toContainText('excluded from personal bests');
  await expect(dialog.locator('.legacy-notice')).toContainText('Legacy record (cannot recompute)');
});

test('backup export, local clear, and restore preserve backup-status metadata without re-triggering the reminder', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
  const seeded = Array.from({ length: 12 }, (_, index) => fixtureSession({
    id: `backup-session-${index}`,
    passageTitle: `Backup session ${index + 1}`,
    netWpm: 30 + index,
    grossWpm: 32 + index,
    completedAt: new Date(Date.now() - index * 60_000).toISOString(),
  }));
  await putStore(page, 'sessions', seeded);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
  await expect(page.locator('.p3-backup-reminder')).toContainText('Keep a copy of your progress');

  await openPage(page, 'Settings');
  await expect(page.getByText(/Last backup on this device: Never on this device/)).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^testtype-backup-\d{4}-\d{2}-\d{2}\.json$/u);
  const backupBuffer = await readFile(await download.path());
  const backup = JSON.parse(backupBuffer.toString('utf8')) as {
    format: string;
    sessions: unknown[];
    backupStatus?: { lastBackupAt: string | null; sessionsAtBackup: number };
  };
  expect(backup.format).toBe('type-ap-backup');
  expect(backup.sessions).toHaveLength(12);
  expect(backup.backupStatus?.sessionsAtBackup).toBe(12);
  expect(backup.backupStatus?.lastBackupAt).toBeTruthy();
  expect(Number.isFinite(Date.parse(backup.backupStatus!.lastBackupAt!))).toBe(true);

  await page.getByRole('button', { name: 'Delete all local data' }).click();
  await expect(page.getByRole('dialog')).toContainText('Delete all local data?');
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByText('All local practice data was deleted.')).toBeVisible();
  expect(await readStore(page, 'sessions')).toHaveLength(0);
  expect(await page.evaluate(() => localStorage.getItem('ap-typing-backup-status-v1'))).toBeNull();
  await expect(page.getByText(/Last backup on this device: Never on this device/)).toBeVisible();

  page.on('dialog', (dialog) => dialog.accept());
  await page.getByLabel('Choose backup file').setInputFiles({ name: 'guardrail-backup.json', mimeType: 'application/json', buffer: backupBuffer });
  await expect(page.locator('.p3-restore-preview')).toContainText('Practice sessions: 12');
  await page.getByRole('button', { name: 'Confirm merge restore' }).click();
  await expect(page.getByText(/Restore merged 12 records/)).toBeVisible();
  const restoredStatus = await page.evaluate(() => JSON.parse(localStorage.getItem('ap-typing-backup-status-v1') ?? 'null') as { lastBackupAt?: string; sessionsAtBackup?: number } | null);
  expect(restoredStatus).toMatchObject({
    lastBackupAt: backup.backupStatus!.lastBackupAt,
    sessionsAtBackup: 12,
  });
  await expect(page.getByText(/Last backup on this device: Never on this device/)).toHaveCount(0);

  await openPage(page, 'Dashboard');
  await expect(page.locator('.p3-backup-reminder')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
  await expect(page.locator('.p3-backup-reminder')).toHaveCount(0);
  expect(await readStore(page, 'sessions')).toHaveLength(12);
});

test('AP High Court keyboard warm-up is disposable and never creates history records or analytics', async ({ page }) => {
  await page.goto('/');
  await openPage(page, 'Exam Simulation');

  await page.getByLabel('AP High Court keyboard check').selectOption('1');
  await page.getByRole('button', { name: 'Start AP High Court simulation' }).click();
  await expect(page.locator('.p2-warmup')).toBeVisible();
  await expect(page.locator('.p2-warmup')).toContainText('NOT SAVED');
  const warmupInput = page.getByRole('textbox', { name: 'Warm-up typing input' });
  await warmupInput.pressSequentially('WARMUP SHOULD NEVER BE SAVED');
  expect(await readStore(page, 'sessions')).toHaveLength(0);
  expect(await readStore(page, 'exams')).toHaveLength(0);
  expect(await page.evaluate(() => localStorage.getItem('typing-active-exam-v1'))).toBeNull();
  await page.getByRole('button', { name: 'Cancel warm-up' }).click();
  await expect(page.locator('.p2-warmup')).toHaveCount(0);
  await expect(page.getByLabel('Named exam simulation')).toHaveValue('ap-high-court');
  expect(await readStore(page, 'sessions')).toHaveLength(0);
  expect(await readStore(page, 'exams')).toHaveLength(0);

  await openPage(page, 'Practice History');
  await expect(page.locator('.history-row')).toHaveCount(0);
  await openPage(page, 'Dashboard');
  await expect(page.locator('.p3-stats')).toContainText('TOTAL COMPLETED SESSIONS0');
  await expect(page.locator('.p3-backup-reminder')).toHaveCount(0);

  await openPage(page, 'Exam Simulation');
  await page.getByLabel('AP High Court keyboard check').selectOption('1');
  await page.getByRole('button', { name: 'Start AP High Court simulation' }).click();
  await expect(page.locator('.p2-warmup')).toBeVisible();
  await page.getByRole('textbox', { name: 'Warm-up typing input' }).pressSequentially('WARMUP ONLY TEXT');
  await page.getByRole('button', { name: 'Start exam now' }).click();
  await expect(page.locator('.p2-warmup')).toHaveCount(0);
  const examInput = page.getByRole('textbox', { name: 'Examination typing input' });
  await expect(examInput).toBeVisible();
  await examInput.pressSequentially('The registry');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { name: 'Session results' })).toBeVisible();
  expect(await readStore(page, 'sessions')).toHaveLength(0);
  const exams = await readStore<{ answer: string; mode: string }>(page, 'exams');
  expect(exams).toHaveLength(1);
  expect(exams[0].mode).toBe('exam');
  expect(exams[0].answer).toBe('The registry');
  expect(exams[0].answer).not.toContain('WARMUP');
});
