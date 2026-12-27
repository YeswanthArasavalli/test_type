import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { openExamRules } from './helpers';

const evidenceDir='test-results/qa-evidence/phase4';
test.beforeAll(async()=>{await mkdir(evidenceDir,{recursive:true});});

test('desktop breakpoints keep an Expert Group D examination and keyboard input usable', async ({ page }) => {
  for (const viewport of [{ width:1280,height:720 }, { width:1366,height:768 }, { width:1920,height:1080 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('heading', { name:'Training dashboard' })).toBeVisible();
    expect(await page.locator('body').evaluate((body) => body.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({path:`${evidenceDir}/dashboard-${viewport.width}x${viewport.height}.png`,fullPage:true});
  }
  await page.locator('.sidebar nav').getByRole('button', { name:'Exam Simulation' }).click();
  await openExamRules(page);
  await page.getByLabel('Duration').selectOption('15');
  await page.locator('.p2-select select').selectOption('p-80');
  await expect(page.locator('.p2-passage')).toContainText('district administration commissioned an inquiry');
  expect((await page.locator('.p2-passage').innerText()).length).toBeGreaterThan(7_000);
  await page.screenshot({path:`${evidenceDir}/expert-group-d-exam.png`,fullPage:true});
  await page.getByRole('button', { name:'Start examination' }).click();
  const input = page.getByRole('textbox', { name:'Examination typing input' });
  const sample = 'The reviewing officer compared each entry with its source record.';
  await input.pressSequentially(sample, { delay:2 });
  await expect(input).toHaveValue(sample);
  expect(await page.locator('body').evaluate((body) => body.scrollWidth <= window.innerWidth)).toBe(true);
});

test('editing and deleting a custom passage leaves its saved historical snapshot intact', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button', { name:'Custom Passages' }).click();
  const passage = 'A synthetic review passage records the source, date, and reason for each administrative finding. Each conclusion is checked against the original register before the final notice is prepared.';
  await page.getByLabel('Title', { exact:true }).fill('Phase Four retained passage');
  await page.getByLabel('Passage text').fill(passage);
  await page.getByRole('button', { name:'Save passage' }).click();
  const row = page.locator('.p3-passage-list article').filter({ hasText:'Phase Four retained passage' });
  await row.getByRole('button', { name:'Edit' }).click();
  await page.getByLabel('Title', { exact:true }).fill('Phase Four edited passage');
  await page.getByRole('button', { name:'Save passage' }).click();
  await expect(page.getByRole('heading', { name:'Phase Four edited passage' })).toBeVisible();
  await page.getByLabel('Search title, category, or text').fill('Phase Four edited passage');
  await page.getByRole('button', { name:'Preview' }).click();
  await page.getByRole('button', { name:'Start practice' }).click();
  await page.getByRole('textbox', { name:'Type the passage here' }).pressSequentially(passage, { delay:2 });
  await expect(page.getByRole('heading', { name:/Good work/ })).toBeVisible();
  page.on('dialog', (dialog) => dialog.accept());
  await page.locator('.sidebar nav').getByRole('button', { name:'Custom Passages' }).click();
  await page.getByLabel('Search title, category, or text').fill('Phase Four edited passage');
  await page.locator('.p3-passage-list article').filter({ hasText:'Phase Four edited passage' }).getByRole('button', { name:'Delete' }).click();
  await page.locator('.sidebar nav').getByRole('button', { name:'Practice History' }).click();
  await expect(page.locator('.history-row')).toContainText('Phase Four edited passage');
  const snapshots = await page.evaluate(() => new Promise<Array<{passageTitle:string;passageTextSnapshot?:string}>>((resolve,reject) => {
    const request=indexedDB.open('ap-typing-trainer');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{const db=request.result;const tx=db.transaction('sessions','readonly');const rows=tx.objectStore('sessions').getAll();rows.onsuccess=()=>{resolve(rows.result as Array<{passageTitle:string;passageTextSnapshot?:string}>);db.close();};rows.onerror=()=>reject(rows.error);};
  }));
  expect(snapshots).toContainEqual(expect.objectContaining({ passageTitle:'Phase Four edited passage', passageTextSnapshot:passage }));
});
