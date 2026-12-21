import { expect, test, type Page } from '@playwright/test';

const longAuditTitle = 'Assessment of a Disputed Service Record';
const auditText = 'The Court, on 12 May, received two records.\nThe clerk filed the original.';

async function addCustomPassage(page:Page, title:string, text:string) {
  await page.locator('.sidebar nav').getByRole('button',{name:'Custom Passages'}).click();
  await page.getByLabel('Title',{exact:true}).fill(title);
  await page.getByLabel('Passage text').fill(text);
  await page.getByRole('button',{name:'Save passage'}).click();
}
async function startCustomExam(page:Page, title:string) {
  if (await page.getByLabel('Profile').count() === 0) await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click();
  await page.getByLabel('Profile').selectOption('standard');
  await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check();
  const option=page.locator('.p2-select select option').filter({hasText:title}).first();
  const value=await option.getAttribute('value');
  if (!value) throw new Error(`Passage not found: ${title}`);
  await page.locator('.p2-select select').selectOption(value);
  await page.getByRole('button',{name:'Start examination'}).click();
}
async function typeMultiline(page:Page,value:string) {
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  const lines=value.split('\n');
  for (let i=0;i<lines.length;i++) { if (i) await input.press('Enter'); await input.pressSequentially(lines[i]!); }
}
async function selectPassageByTitle(page:Page,title:string) {
  const option=page.locator('.p2-select select option').filter({hasText:title}).first();
  const value=await option.getAttribute('value');
  if (!value) throw new Error(`Passage not found: ${title}`);
  await page.locator('.p2-select select').selectOption(value);
}

test('keyboard-driven production reproduction aligns one missing letter and one extra space', async ({page}) => {
  await page.goto('/');
  await addCustomPassage(page,'Phase 5F exact alignment passage',auditText);
  await startCustomExam(page,'Phase 5F exact alignment passage');
  await typeMultiline(page,auditText.replace('Court','Cort'));
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText('99.50 / 100');
  await expect(page.locator('.p5-result')).toContainText('1 / 0');
  await expect(page.locator('.p2-compare-table').first()).toContainText('missing');

  await page.getByRole('button',{name:'Try again'}).click();
  await startCustomExam(page,'Phase 5F exact alignment passage');
  await typeMultiline(page,auditText.replace('received two','received  two'));
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText('99.50 / 100');
  await expect(page.locator('.p5-result')).toContainText('1 / 0');
  await expect(page.locator('.p2-compare-table').first()).toContainText('extra');
});

test('two pages sharing storage keep one active owner and one terminal record after reload', async ({page}) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click();
  await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check();
  await page.getByRole('button',{name:'Start examination'}).click();
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  await input.pressSequentially('The Court');

  const second=await page.context().newPage();
  await second.goto('/');
  await second.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click();
  await expect(second.getByText(/active in another tab/)).toBeVisible();
  await expect(second.getByRole('button',{name:'Start examination'})).toBeDisabled();
  await second.close();
  await expect(input).toBeEnabled();
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.getByRole('heading',{name:'Session results'})).toBeVisible();
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('typing-active-exam-v1')??'null'));
  expect(before).toBeNull();

  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.reload();
  await page.locator('.sidebar nav').getByRole('button',{name:'Practice History'}).click();
  await expect(page.locator('.history-row')).toHaveCount(1);
});

test('actual reload recovers an exam and repeated reload cannot duplicate its record', async ({page}) => {
  await page.goto('/');
  await addCustomPassage(page,'Phase 5F reload record',auditText);
  await startCustomExam(page,'Phase 5F reload record');
  await page.getByRole('textbox',{name:'Examination typing input'}).pressSequentially('The Court');
  await page.reload();
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click();
  await expect(page.getByRole('status')).toContainText('interrupted session was recovered');
  await page.reload();
  await page.locator('.sidebar nav').getByRole('button',{name:'Practice History'}).click();
  await expect(page.locator('.history-row')).toHaveCount(1);
  await expect(page.locator('.history-row')).toContainText('Interrupted');
  await page.locator('.history-detail-open').click();
  await expect(page.getByRole('dialog')).toContainText('The Court');
  await expect(page.getByRole('dialog')).toContainText('interrupted-after-reload-or-browser-close');
});

test('rendered long-answer result keeps the exact 876-character prefix free of omission errors', async ({page}) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click();
  await page.getByLabel('Profile').selectOption('extreme');
  await page.getByLabel('Duration').selectOption('10');
  await page.getByLabel('Allow early submission').check();
  await selectPassageByTitle(page,longAuditTitle);
  const reference=await page.locator('.p2-passage').innerText();
  expect([...reference].length).toBe(3209);
  const prefix=[...reference].slice(0,876).join('');
  await page.getByRole('button',{name:'Start examination'}).click();
  await page.getByRole('textbox',{name:'Examination typing input'}).fill(prefix);
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p2-results').first()).toContainText('Final-answer accuracy100%');
  await expect(page.locator('.p5-result')).toContainText('0 omitted words');
  await expect(page.locator('.p5-result')).toContainText('0 extra words');
  await expect(page.locator('.p5-result')).toContainText('Incorrect words / characters (final answer)');
  await expect(page.locator('.p5-result')).toContainText('0 / 0');
});

test('historical examination detail reads the saved scoring and target snapshots', async ({page}) => {
  await page.goto('/');
  await startCustomExam(page,'Clear Communication');
  await page.getByRole('textbox',{name:'Examination typing input'}).pressSequentially('A xxxxxxxx');
  await page.getByRole('button',{name:'Submit'}).click();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.locator('.sidebar nav').getByRole('button',{name:'Settings'}).click();
  await page.getByLabel('Target speed').fill('68');
  await page.reload();
  await page.locator('.sidebar nav').getByRole('button',{name:'Practice History'}).click();
  await page.getByRole('button',{name:/View saved details/}).click();
  const detail=page.getByRole('dialog');
  await expect(detail).toContainText('Standard');
  await expect(detail).toContainText('100');
  await expect(detail).toContainText('Target achievement');
  await expect(detail).toContainText('Deduction breakdown');
  await expect(detail).toContainText('Captured answer');
  await expect(detail).toContainText('Incorrect words');
  await expect(detail.getByRole('heading',{name:'Examination configuration'})).toBeVisible();
});

test('endurance reload recovery preserves captured text, elapsed time and interruption status', async ({page}) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Endurance Training'}).click();
  await page.getByRole('button',{name:'Start endurance session'}).click();
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  await input.pressSequentially('The Court');
  await page.getByRole('button',{name:'Pause'}).click();
  await page.getByRole('button',{name:'Resume'}).click();
  await page.clock.runFor(2_100);
  await page.reload();
  await page.clock.runFor(8_100);
  await page.locator('.sidebar nav').getByRole('button',{name:'Endurance Training'}).click();
  await expect(page.getByRole('status')).toContainText('interrupted session was recovered');
  await page.locator('.sidebar nav').getByRole('button',{name:'Practice History'}).click();
  await page.getByLabel('Session type').selectOption('Endurance practice');
  await expect(page.locator('.history-row')).toHaveCount(1);
  await expect(page.locator('.history-row')).toContainText('Interrupted');
  await page.reload();
  await page.locator('.sidebar nav').getByRole('button',{name:'Practice History'}).click();
  await page.getByLabel('Session type').selectOption('Endurance practice');
  await expect(page.locator('.history-row')).toHaveCount(1);
  await page.locator('.history-detail-open').click();
  await expect(page.getByRole('dialog')).toContainText('The Court');
  await expect(page.getByRole('dialog')).toContainText(/Active seconds\s*\d+/);
});

test('live WPM remains neutral for the first five active seconds', async ({page}) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click();
  await page.getByLabel('Duration').selectOption('1');
  await page.getByRole('button',{name:'Start examination'}).click();
  await page.getByRole('textbox',{name:'Examination typing input'}).pressSequentially('The');
  await expect(page.locator('.p2-live')).toContainText('Calculating');
  await page.clock.runFor(5_100);
  await expect(page.locator('.p2-live')).not.toContainText('Calculating');
});
