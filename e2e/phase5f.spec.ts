import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { openExamRules } from './helpers';

const longAuditTitle = 'Assessment of a Disputed Service Record';
const auditText = 'The Court, on 12 May, received two records.\nThe clerk filed the original.';

async function addCustomPassage(page:Page, title:string, text:string) {
  await page.locator('.sidebar nav').getByRole('button',{name:'Custom Passages'}).click();
  await page.getByLabel('Title',{exact:true}).fill(title);
  await page.getByLabel('Passage text').fill(text);
  await page.getByRole('button',{name:'Save passage'}).click();
}
async function startCustomExam(page:Page, title:string) {
  if (await page.getByLabel('Profile').count() === 0) await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await openExamRules(page);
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
  await expect(page.locator('.p2-compare-table').first()).toContainText('Missing character');

  await page.getByRole('button',{name:'Try again'}).click();
  await startCustomExam(page,'Phase 5F exact alignment passage');
  await typeMultiline(page,auditText.replace('received two','received  two'));
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText('99.50 / 100');
  await expect(page.locator('.p5-result')).toContainText('1 / 0');
  await expect(page.locator('.p2-compare-table').first()).toContainText('Extra character');
});

test('custom scoring charges a Backspace deletion exactly once', async ({page}) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Profile').selectOption('custom');
  await page.getByLabel('Basis').selectOption('entry-events');
  await page.getByLabel('Maximum marks').fill('100');
  await page.getByLabel('Per typing mistake').fill('1');
  await page.getByLabel('Per corrected mistake').fill('2');
  await page.getByLabel('Per Backspace action').fill('1');
  await page.getByLabel('Per deleted character').fill('4');
  await page.getByLabel('Backspace',{exact:true}).check();
  await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check();
  await selectPassageByTitle(page, 'Clear Communication');
  await page.getByRole('button',{name:'Start examination'}).click();
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  await input.pressSequentially('A cx');
  await input.press('Backspace');
  await input.pressSequentially('l');
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText('92.00 / 100');
  await expect(page.locator('.p5-result')).toContainText('Corrected / uncorrected mistakes1 / 0');
  await expect(page.locator('.p5-result')).toContainText('Backspace actions1');
  await expect(page.locator('.p5-result')).toContainText('Deleted characters1');
  const stored=await page.evaluate(()=>new Promise<{metrics:number;editing:number;score:number}>((resolve,reject)=>{const request=indexedDB.open('ap-typing-trainer');request.onsuccess=()=>{const read=request.result.transaction('exams','readonly').objectStore('exams').getAll();read.onsuccess=()=>{const record=read.result.at(-1);if(!record){reject(new Error('No examination was persisted'));return;}resolve({metrics:record.metrics.backspaceActions,editing:record.editing.backspaceActions,score:record.score.finalScore});};read.onerror=()=>reject(read.error);};request.onerror=()=>reject(request.error);}));
  expect(stored).toEqual({metrics:1,editing:1,score:92});
});

test('Backspace action metrics include no-op, repeated, and middle-text edits', async ({page}) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Duration').selectOption('1'); await page.getByLabel('Allow early submission').check(); await page.getByLabel('Backspace',{exact:true}).check(); await page.getByLabel('Text selection',{exact:true}).check();
  await selectPassageByTitle(page,'Clear Communication'); await page.getByRole('button',{name:'Start examination'}).click();
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  await input.press('Backspace');
  await input.pressSequentially('AxyzB');
  await input.press('Backspace'); await input.press('Backspace'); await expect(input).toHaveValue('Axy');
  await input.evaluate((element)=>{(element as HTMLInputElement).focus();(element as HTMLInputElement).setSelectionRange(2,2);}); await input.press('Backspace');
  await expect(input).toHaveValue('Ay');
  await page.getByRole('button',{name:'Submit'}).click();
  const stored=await page.evaluate(()=>new Promise<{answer:string;metrics:number;editing:number;deleted:number}>((resolve,reject)=>{const request=indexedDB.open('ap-typing-trainer');request.onsuccess=()=>{const read=request.result.transaction('exams','readonly').objectStore('exams').getAll();read.onsuccess=()=>{const record=read.result.at(-1);if(!record){reject(new Error('No examination was persisted'));return;}resolve({answer:record.answer,metrics:record.metrics.backspaceActions,editing:record.editing.backspaceActions,deleted:record.editing.deletedCharacters});};read.onerror=()=>reject(read.error);};request.onerror=()=>reject(request.error);}));
  expect(stored).toEqual({answer:'Ay',metrics:4,editing:4,deleted:3});
});

test('saved practice metrics and edit summary share the observed Backspace count', async ({page}) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Typing Practice'}).click();
  const passage=page.getByLabel('Practice passage').locator('option').filter({hasText:'Clear Communication'}).first();
  await page.getByLabel('Practice passage').selectOption(await passage.getAttribute('value') ?? '');
  await page.getByRole('button',{name:'Begin practice'}).click();
  const input=page.getByRole('textbox',{name:'Type the passage here'});
  await input.pressSequentially('X'); await input.press('Backspace'); await input.pressSequentially('A');
  await page.getByRole('button',{name:'Finish session'}).click();
  const stored=await page.evaluate(()=>new Promise<{metrics:number;editing:number}>((resolve,reject)=>{const request=indexedDB.open('ap-typing-trainer');request.onsuccess=()=>{const read=request.result.transaction('sessions','readonly').objectStore('sessions').getAll();read.onsuccess=()=>{const record=read.result.at(-1);if(!record){reject(new Error('No practice session was persisted'));return;}resolve({metrics:record.backspaceActions,editing:record.editing.backspaceActions});};read.onerror=()=>reject(read.error);};request.onerror=()=>reject(request.error);}));
  expect(stored).toEqual({metrics:1,editing:1});
});

test('custom scoring charges one deleted emoji grapheme once', async ({page}) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Profile').selectOption('custom');
  await page.getByLabel('Basis').selectOption('entry-events');
  await page.getByLabel('Maximum marks').fill('100');
  await page.getByLabel('Per typing mistake').fill('1');
  await page.getByLabel('Per corrected mistake').fill('2');
  await page.getByLabel('Per Backspace action').fill('1');
  await page.getByLabel('Per deleted character').fill('4');
  await page.getByLabel('Backspace',{exact:true}).check();
  await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check();
  await selectPassageByTitle(page, 'Clear Communication');
  await page.getByRole('button',{name:'Start examination'}).click();
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  await input.fill('A😀');
  await input.press('Backspace');
  await expect(input).toHaveValue('A');
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText('92.00 / 100');
  await expect(page.locator('.p5-result')).toContainText('Corrected / uncorrected mistakes1 / 0');
  await expect(page.locator('.p5-result')).toContainText('Backspace actions1');
  await expect(page.locator('.p5-result')).toContainText('Deleted characters1');
});

test('browser Backspace counts the requested Unicode grapheme fixtures', async ({page}) => {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Profile').selectOption('custom');
  await page.getByLabel('Basis').selectOption('entry-events');
  await page.getByLabel('Maximum marks').fill('100');
  await page.getByLabel('Per typing mistake').fill('0');
  await page.getByLabel('Per corrected mistake').fill('0');
  await page.getByLabel('Per Backspace action').fill('0');
  await page.getByLabel('Per deleted character').fill('1');
  await page.getByLabel('Backspace',{exact:true}).check();
  await page.getByLabel('Text selection',{exact:true}).check();
  await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check();
  await selectPassageByTitle(page, 'Clear Communication');
  await page.getByRole('button',{name:'Start examination'}).click();
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  const cases=[['A',1],['😀',1],['AB',2],['é',1],['e\u0301',1],['👨‍👩‍👧‍👦',1],['👍🏽',1],['🇺🇸',1],['A😀B👍🏽🇺🇸',5]] as const;
  let expectedDeleted=0;
  for(const [text,count] of cases){
    await input.fill(text);
    await input.evaluate((element)=>(element as HTMLInputElement).setSelectionRange(0,(element as HTMLInputElement).value.length));
    await input.press('Backspace');
    await expect(input).toHaveValue('');
    expectedDeleted+=count;
  }
  await input.fill('A👨‍👩‍👧‍👦B');
  await input.evaluate((element)=>(element as HTMLInputElement).setSelectionRange(1,12));
  await input.pressSequentially('X');
  await expect(input).toHaveValue('AXB');
  await input.evaluate((element)=>(element as HTMLInputElement).setSelectionRange(1,2));
  await input.press('Backspace');
  await expect(input).toHaveValue('AB');
  expectedDeleted+=2;
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText(`Deleted characters${expectedDeleted}`);
  await expect(page.locator('.p5-result')).toContainText(`Backspace actions${cases.length+1}`);
  await expect(page.locator('.p5-result')).toContainText('Selection replacements1');
  await expect(page.locator('.p5-result')).toContainText(`${(100-expectedDeleted).toFixed(2)} / 100`);
});

test('partial final words stay incomplete on manual submission and timer expiry', async ({page}) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Accuracy Practice'}).click();
  const passageSelect=page.locator('.p2-select select');
  const passageOption=passageSelect.locator('option').filter({hasText:'Clear Communication'}).first();
  await passageSelect.selectOption(await passageOption.getAttribute('value') ?? '');
  const reference=await page.locator('.p2-passage').innerText();
  const partial=reference.slice(0,reference.indexOf('attachments.'))+'a';
  const answer=partial.replace('reader’s',"reader's");
  await page.getByRole('button',{name:'Start accuracy attempt'}).click();
  await page.getByRole('textbox',{name:'Examination typing input'}).fill(answer);
  await page.getByRole('button',{name:'Submit attempt'}).click();
  const accuracyResultText = await page.locator('.p5-result').textContent() ?? '';
  expect(accuracyResultText.match(/Incomplete final word:/g)).toHaveLength(1);
  await expect(page.locator('.p5-result')).not.toContainText('attachments. a substitution');
  await expect(page.locator('.p2-compare-table').first()).toContainText('Punctuation differs');
  await expect(page.locator('.p2-compare-table').last()).not.toContainText('reader');

  await page.getByRole('button',{name:'Return'}).click();
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Duration').selectOption('1');
  await selectPassageByTitle(page,'Clear Communication');
  await page.getByRole('button',{name:'Start examination'}).click();
  await page.getByRole('textbox',{name:'Examination typing input'}).fill(answer);
  await page.clock.fastForward(60_500);
  await expect(page.getByRole('heading',{name:'Session results'})).toBeVisible();
  await expect(page.getByText('Incomplete final word: attachments. / typed a / not typed ttachments.').first()).toBeVisible();
  await expect(page.locator('.p5-result')).not.toContainText('attachments. a substitution');
});

test('mistyped unfinished final word shows its unattempted suffix without a word penalty', async ({page}) => {
  await page.clock.install();
  await page.goto('/');
  const reference='The reader’s check includes attachments.';
  const answer="The reader's check includes attache";
  await addCustomPassage(page,'Phase 5I incomplete word',reference);
  const start=async()=>{
    await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
    await page.getByLabel('Profile').selectOption('custom'); await page.getByLabel('Basis').selectOption('word-errors');
    await page.getByLabel('Maximum marks').fill('100'); await page.getByLabel('Per incorrect word').fill('5');
    await page.getByLabel('Duration').selectOption('1'); await page.getByLabel('Allow early submission').check();
    await selectPassageByTitle(page,'Phase 5I incomplete word'); await page.getByRole('button',{name:'Start examination'}).click();
    await page.getByRole('textbox',{name:'Examination typing input'}).pressSequentially(answer);
  };
  await start(); await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText('Incomplete final word: attachments. / typed attache / not typed nts.');
  await expect(page.locator('.p5-result')).not.toContainText('attachments. → attache (substitution)');
  await expect(page.locator('.p5-result')).toContainText('100.00 / 100');

  await page.getByRole('button',{name:'Return'}).click(); await start(); await page.clock.fastForward(60_500);
  await expect(page.getByRole('heading',{name:'Session results'})).toBeVisible();
  await expect(page.locator('.p5-result')).toContainText('Incomplete final word: attachments. / typed attache / not typed nts.');
  await expect(page.locator('.p5-result')).not.toContainText('attachments. → attache (substitution)');
  await expect(page.locator('.p5-result')).toContainText('100.00 / 100');
});

test('empty manual and timer-expired exams stay separate from completed performance totals', async ({page}) => {
  await page.clock.install(); await page.goto('/');
  const start=async()=>{
    await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
    await page.getByLabel('Duration').selectOption('1'); await page.getByLabel('Allow early submission').check();
    await page.getByRole('button',{name:'Start examination'}).click();
  };
  await start(); await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.getByRole('heading',{name:'Empty attempt'})).toBeVisible();
  await expect(page.locator('.p2-head')).toContainText('excluded from completed performance totals');
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await start(); await page.clock.runFor(60_500);
  await expect(page.getByRole('heading',{name:'Empty attempt'})).toBeVisible();
  const records=await page.evaluate(()=>new Promise<Array<{status:string;answer:string;mode:string}>>((resolve,reject)=>{const request=indexedDB.open('ap-typing-trainer');request.onsuccess=()=>{const read=request.result.transaction('exams','readonly').objectStore('exams').getAll();read.onsuccess=()=>resolve(read.result.map((x)=>({status:x.status,answer:x.answer,mode:x.mode})));read.onerror=()=>reject(read.error);};request.onerror=()=>reject(request.error);}));
  expect(records).toHaveLength(2); expect(records).toEqual([{status:'empty',answer:'',mode:'exam'},{status:'empty',answer:'',mode:'exam'}]);
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.locator('.sidebar nav').getByRole('button',{name:'Dashboard'}).click();
  await expect(page.locator('.p3-stats')).toContainText('TOTAL COMPLETED SESSIONS0');
  await expect(page.locator('.p3-stats')).toContainText('2 empty attempts excluded');
  await page.locator('.sidebar nav').getByRole('button',{name:'Practice History'}).click();
  await expect(page.locator('.history-row')).toHaveCount(2); await expect(page.locator('.history-row').first()).toContainText('Empty attempt'); await expect(page.locator('.history-row').first()).toContainText('N/A');
});

test('navigation is discoverable and stays inside each required viewport', async ({page}) => {
  await page.goto('/'); await mkdir('test-results/qa-evidence/phase5i-mobile-navigation',{recursive:true});
  for(const [width,height] of [[320,700],[360,800],[375,812],[390,844],[430,932],[768,1024],[1024,768],[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height});
    const menu=page.getByRole('button',{name:/^(Menu|Close menu)$/});
    if(width<=760){await expect(menu).toBeVisible();await expect(page.locator('#main-navigation')).toBeHidden();if(width===320){await menu.focus();await page.keyboard.press('Enter');await expect(page.locator('#main-navigation')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('#main-navigation')).toBeHidden();await expect(menu).toHaveAttribute('aria-expanded','false');}await menu.click();await expect(page.locator('#main-navigation')).toBeVisible();await expect(menu).toHaveAttribute('aria-expanded','true');}
    else {await expect(menu).toBeHidden();await expect(page.locator('#main-navigation')).toBeVisible();}
    const layout=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,navWidth:document.querySelector('#main-navigation')!.clientWidth,navScrollWidth:document.querySelector('#main-navigation')!.scrollWidth,buttons:[...document.querySelectorAll('#main-navigation button')].map((button)=>({left:button.getBoundingClientRect().left,right:button.getBoundingClientRect().right,label:(button as HTMLElement).innerText.trim()}))}));
    expect(layout.document,`document overflow at ${width}px`).toBeLessThanOrEqual(width);
    expect(layout.navScrollWidth,`navigation overflow at ${width}px`).toBeLessThanOrEqual(layout.navWidth);
    expect(layout.buttons).toHaveLength(14); expect(layout.buttons.every((button)=>button.left>=0&&button.right<=width),`clipped navigation at ${width}px`).toBe(true);
    await page.screenshot({path:`test-results/qa-evidence/phase5i-mobile-navigation/navigation-${width}.png`,fullPage:true});
    if(width===390){await page.locator('#main-navigation').getByRole('button',{name:'Settings'}).click();await expect(page.locator('#main-navigation')).toBeHidden();await expect(page.locator('#main-navigation .nav-item').filter({hasText:'Settings'})).toHaveAttribute('aria-current','page');await expect(page.getByRole('button',{name:'Menu'})).toHaveAttribute('aria-expanded','false');}
    else if(width<=760)await menu.click();
  }
});

test('renders result plain-language markers, separators, and navigation as Unicode', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('.nav-arrow')).toHaveText('›');
  await page.locator('.sidebar nav').getByRole('button',{name:'Typing Practice'}).click();
  const passageOption=page.getByLabel('Practice passage').locator('option').filter({hasText:'Clear Communication'}).first();
  await page.getByLabel('Practice passage').selectOption(await passageOption.getAttribute('value') ?? '');
  await page.getByLabel('Scoring profile').selectOption('standard');
  await page.getByRole('button',{name:'Begin practice'}).click();
  await page.getByRole('textbox',{name:'Type the passage here'}).fill('A clear mesage');
  await page.getByRole('button',{name:'Finish session'}).click();
  await expect(page.locator('.result-check')).toHaveText('✓');
  await expect(page.locator('.p5-inline-result')).toContainText('·');
  await expect(page.locator('.p5-inline-result')).toContainText('−');
  await expect(page.locator('.p5-inline-result')).toContainText('×');
  await expect(page.locator('.p5-inline-result')).toContainText('Mistake review');
  await expect(page.locator('.p5-inline-result')).toContainText('Wrong word');
  await expect(page.locator('.p5-inline-result')).toContainText('Missing character');
  await expect(page.locator('.p5-inline-result')).not.toContainText('∅');
  const shownTypes = await page.locator('.p5-inline-result .mistake-type').allTextContents();
  expect(shownTypes.length).toBeGreaterThan(0);
  expect(shownTypes.every((text) => !/^(substitution|transposition|missing|extra)$/i.test(text.trim()))).toBe(true);
  await expect(page.locator('.p5-inline-result')).not.toContainText(/Ã|Â|â/);
});

test('two pages sharing storage keep one active owner and one terminal record after reload', async ({page}) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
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
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await expect(page.getByRole('status').filter({ hasText: 'interrupted session was recovered' })).toContainText('interrupted session was recovered');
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
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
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
  await expect(detail).toContainText('Word differences');
  await expect(detail.getByRole('heading',{name:'Configuration summary'})).toBeVisible();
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
  await expect(page.getByRole('dialog')).toContainText(/Active duration\s*\d+ seconds/);
});

test('live WPM remains neutral for the first five active seconds', async ({page}) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Live WPM', { exact: true }).check();
  await page.getByRole('button',{name:'Start examination'}).click();
  await page.getByRole('textbox',{name:'Examination typing input'}).pressSequentially('The');
  await expect(page.locator('.p2-live')).toContainText('Calculating');
  await page.clock.runFor(5_100);
  await expect(page.locator('.p2-live')).not.toContainText('Calculating');
});

test('sequential corrected whitespace keeps one ordinary historical penalty across scoring profiles', async ({page}) => {
  test.setTimeout(180_000);
  await page.goto('/');
  const passage = 'The Court, on 12 May, received two records.\nThe clerk filed the original.';
  await addCustomPassage(page,'Phase 5G corrected whitespace',passage);
  const cases = [
    { profile:'standard', expected:'98.50 / 100', ordinary:'1 / 0.5', backspace:'1 / 1' },
    { profile:'competitive', expected:'97.00 / 100', ordinary:'1 / 1', backspace:'1 / 2' },
    { profile:'extreme', expected:'93.00 / 100', ordinary:'1 / 2', backspace:'1 / 5' },
  ];
  for (const item of cases) {
    await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
    await page.getByLabel('Profile').selectOption(item.profile);
    await page.getByLabel('Duration').selectOption('1');
    await page.getByLabel('Allow early submission').check();
    await page.getByLabel('Backspace',{exact:true}).check();
    await page.getByLabel('Finish when passage is complete').uncheck();
    await selectPassageByTitle(page,'Phase 5G corrected whitespace');
    await page.getByRole('button',{name:'Start examination'}).click();
    const input=page.getByRole('textbox',{name:'Examination typing input'});
    await input.pressSequentially('The Court, on 12 May, received ');
    await input.press('Space');
    await input.press('Backspace');
    await typeMultiline(page,'two records.\nThe clerk filed the original.');
    await page.getByRole('button',{name:'Submit'}).click();
    const result=page.locator('.p5-result');
    await expect(result).toContainText(item.expected);
    await expect(result).toContainText(item.ordinary);
    await expect(result).toContainText(item.backspace);
    await expect(result).toContainText('0 / 0');
    await expect(page.locator('.p2-results').first()).toContainText('Final-answer accuracy100%');
    await page.getByRole('button',{name:'Try again'}).click();
  }

  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Profile').selectOption('custom');
  await page.getByLabel('Maximum marks').fill('80');
  await page.getByLabel('Per typing mistake').fill('0.75');
  await page.getByLabel('Per Backspace action').fill('2.5');
  await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check();
  await page.getByLabel('Backspace',{exact:true}).check();
  await page.getByLabel('Finish when passage is complete').uncheck();
  await selectPassageByTitle(page,'Phase 5G corrected whitespace');
  await page.getByRole('button',{name:'Start examination'}).click();
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  await input.pressSequentially('The Court, on 12 May, received ');
  await input.press('Space');
  await input.press('Backspace');
  await typeMultiline(page,'two records.\nThe clerk filed the original.');
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText('76.75 / 80');
  await expect(page.locator('.p5-result')).toContainText('1 / 0.75');
  await expect(page.locator('.p5-result')).toContainText('1 / 2.5');
});

test('leading, trailing and multiple corrected spaces are ordinary events while correct deletion is Backspace only', async ({page}) => {
  test.setTimeout(180_000);
  await page.goto('/');
  const passage='The Court, on 12 May, received two records.\nThe clerk filed the original.';
  await addCustomPassage(page,'Phase 5G whitespace cases',passage);
  const run=async (answer:()=>Promise<void>, expected:string, ordinary:string, backspaces:string) => {
    await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
    await page.getByLabel('Profile').selectOption('standard'); await page.getByLabel('Duration').selectOption('1');
    await page.getByLabel('Allow early submission').check(); await page.getByLabel('Backspace',{exact:true}).check();
    await page.getByLabel('Finish when passage is complete').uncheck(); await selectPassageByTitle(page,'Phase 5G whitespace cases');
    await page.getByRole('button',{name:'Start examination'}).click(); await answer();
    await page.getByRole('button',{name:'Submit'}).click();
    await expect(page.locator('.p5-result')).toContainText(expected);
    await expect(page.locator('.p5-result')).toContainText(ordinary);
    await expect(page.locator('.p5-result')).toContainText(backspaces);
    await page.getByRole('button',{name:'Try again'}).click();
  };
  await run(async()=>{const input=page.getByRole('textbox',{name:'Examination typing input'});await input.press('Space');await input.press('Backspace');await typeMultiline(page,passage);},'98.50 / 100','1 / 0.5','1 / 1');
  await run(async()=>{const input=page.getByRole('textbox',{name:'Examination typing input'});await input.pressSequentially(passage);await input.press('Space');},'99.50 / 100','1 / 0.5','0 / 0');
  await run(async()=>{const input=page.getByRole('textbox',{name:'Examination typing input'});await input.pressSequentially(passage);await input.press('Space');await input.press('Space');await input.press('Backspace');await input.press('Backspace');},'97.00 / 100','2 / 1','2 / 2');
  await run(async()=>{const input=page.getByRole('textbox',{name:'Examination typing input'});await input.pressSequentially('The Court, on 12 May, received');await input.press('Space');await input.press('Backspace');await input.press('Space');await input.pressSequentially('two records.\nThe clerk filed the original.');},'99.00 / 100','0 / 0','1 / 1');
});

test('a corrected extra letter and corrected symbol retain ordinary and invalid event classes', async ({page}) => {
  test.setTimeout(90_000);
  await page.goto('/'); const passage='Court records require clear review.'; await addCustomPassage(page,'Phase 5G corrected character classes',passage);
  const run=async (typed:string, corrected:string, expectedScore:string, ordinary:string, invalid:string) => {
    await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
    await page.getByLabel('Profile').selectOption('standard'); await page.getByLabel('Duration').selectOption('1');
    await page.getByLabel('Allow early submission').check(); await page.getByLabel('Backspace',{exact:true}).check();
    await page.getByLabel('Finish when passage is complete').uncheck(); await selectPassageByTitle(page,'Phase 5G corrected character classes');
    await page.getByRole('button',{name:'Start examination'}).click(); const input=page.getByRole('textbox',{name:'Examination typing input'});
    await input.pressSequentially(typed); await input.press('Backspace'); await input.pressSequentially(corrected); await page.getByRole('button',{name:'Submit'}).click();
    const result=page.locator('.p5-result'); await expect(result).toContainText(expectedScore); await expect(result).toContainText(ordinary); await expect(result).toContainText(invalid);
    await page.getByRole('button',{name:'Try again'}).click();
  };
  await run(`${passage}x`,'', '98.50 / 100','1 / 0.5','0 / 0');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Profile').selectOption('standard'); await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check(); await page.getByLabel('Backspace',{exact:true}).check();
  await page.getByLabel('Finish when passage is complete').uncheck(); await selectPassageByTitle(page,'Phase 5G corrected character classes');
  await page.getByRole('button',{name:'Start examination'}).click(); const input=page.getByRole('textbox',{name:'Examination typing input'});
  await input.pressSequentially('Co#'); await input.press('Backspace'); await input.pressSequentially('urt records require clear review.');
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText('98.00 / 100');
  await expect(page.locator('.p5-result')).toContainText('0 / 0');
  await expect(page.locator('.p5-result')).toContainText('1 / 1');
});

test('required repeated reference whitespace stays error free', async ({page}) => {
  test.setTimeout(90_000);
  await page.goto('/'); const passage='The  Court, on 12 May, received two  records.\nThe clerk filed the original.';
  await addCustomPassage(page,'Phase 5G required whitespace',passage);
  await startCustomExam(page,'Phase 5G required whitespace');
  await typeMultiline(page,passage);
  await expect(page.locator('.p5-result')).toContainText('100.00 / 100');
  await expect(page.locator('.p5-result')).toContainText('0 / 0');
});

test('repeated-word insertion charges one word-level extra error and keeps subsequent reference text aligned', async ({page}) => {
  await page.goto('/');
  const passage='The Court, on 12 May, received two records.\nThe clerk filed the original.';
  await addCustomPassage(page,'Phase 5G repeated words',passage);
  await startCustomExam(page,'Phase 5G repeated words');
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  await input.pressSequentially('The Court, on 12 May, received two two records.');
  await input.press('Enter'); await input.pressSequentially('The clerk filed the original.');
  await page.getByRole('button',{name:'Submit'}).click();
  const result=page.locator('.p5-result');
  await expect(result).toContainText('99.50 / 100');
  await expect(result).toContainText('1 / 0.5');
  await expect(result).toContainText('0 / 1');
  await expect(result).toContainText('extra');
});

test('printed reference is absent from active and interruption DOM and returns in the result', async ({page}) => {
  await page.clock.install(); await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Preset').selectOption('printed');
  await expect(page.getByText(/visible here for inspection and printing/)).toBeVisible();
  const passage=page.locator('.p2-passage'); const referenceText=await passage.innerText();
  await expect(passage).toBeVisible();
  await page.getByLabel('Duration').selectOption('1');
  await page.getByRole('checkbox',{name:/Enable simulated interruption/}).check();
  await page.getByLabel('Simulated interruption length').selectOption('15');
  await page.getByRole('button',{name:'Start examination'}).click();
  await expect(page.getByRole('textbox',{name:'Examination typing input'})).toBeVisible();
  await expect(page.locator('.p2-reference')).toHaveCount(0);
  await expect(page.locator('.p2-passage')).toHaveCount(0);
  expect(await page.locator('body').innerText()).not.toContain(referenceText);
  expect(await page.locator('body').ariaSnapshot()).not.toContain(referenceText);
  await page.clock.runFor(31_000);
  await expect(page.getByRole('status')).toContainText(/simulated examination interruption/i);
  await expect(page.locator('.p2-reference')).toHaveCount(0);
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p2-compare')).toContainText(referenceText.slice(0,80));
  await expect(page.locator('.p2-compare strong').first()).toHaveText('Reference');
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.locator('.sidebar nav').getByRole('button',{name:'Practice History'}).click();
  await page.getByRole('button',{name:/View saved details/}).click();
  await expect(page.getByRole('dialog')).toContainText('Printed reference');
});

test('printed reference stays hidden with every feedback switch off after setup changes', async ({page}) => {
  await page.goto('/'); await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Preset').selectOption('printed');
  for (const name of ['Correct characters','Incorrect characters','Current character','Current word','Completed text','Follow position','Live WPM','Live accuracy','Live error count','Timer']) {
    const checkbox=page.locator('.p5-config').getByRole('checkbox',{name,exact:true}); if(await checkbox.isChecked()) await checkbox.uncheck();
  }
  await page.getByLabel('Duration').selectOption('1'); await page.getByRole('checkbox',{name:/Allow early submission/}).check();
  const referenceText=await page.locator('.p2-passage').innerText(); await expect(page.locator('.p2-passage')).toBeVisible();
  await page.getByRole('button',{name:'Start examination'}).click();
  await expect(page.getByRole('textbox',{name:'Examination typing input'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'The Registry and the Missing Annexure'})).toBeVisible();
  await expect(page.locator('.p2-reference')).toHaveCount(0);
  await expect(page.locator('.p2-passage')).toHaveCount(0);
  expect(await page.locator('body').innerText()).not.toContain(referenceText);
  expect(await page.locator('body').ariaSnapshot()).not.toContain(referenceText);
  const marker=await page.evaluate(()=>JSON.parse(localStorage.getItem('typing-active-exam-v1')||'null'));
  expect(marker.configuration.presentation).toBe('printed'); expect(marker.configuration.hiddenPassage).toBe(true);
});

test('saved target settings and endurance pause duration remain visible after setting changes and reload recovery', async ({page}) => {
  await page.clock.install(); await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click(); await openExamRules(page);
  await page.getByLabel('Profile').selectOption('standard'); await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check(); await selectPassageByTitle(page,'Clear Communication');
  await page.getByRole('button',{name:'Start examination'}).click();
  await page.getByRole('textbox',{name:'Examination typing input'}).pressSequentially('A short');
  await page.getByRole('button',{name:'Submit'}).click(); await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.locator('.sidebar nav').getByRole('button',{name:'Settings'}).click();
  await page.getByLabel('Target speed').fill('68'); await page.getByLabel('Target accuracy').fill('95'); await page.reload();
  await page.locator('.sidebar nav').getByRole('button',{name:'Practice History'}).click();
  await page.getByRole('button',{name:/View saved details/}).click();
  await expect(page.getByRole('dialog')).toContainText(/Saved target net WPM\s*48/);
  await expect(page.getByRole('dialog')).toContainText(/Saved target accuracy\s*98%/);
  await page.getByRole('button',{name:'Close'}).click();

  await page.locator('.sidebar nav').getByRole('button',{name:'Endurance Training'}).click();
  await page.getByRole('combobox', { name: 'Minutes' }).selectOption('5'); await page.getByRole('button',{name:'Start endurance session'}).click();
  await page.getByRole('button',{name:'Pause'}).click(); await page.clock.runFor(12_000);
  await page.getByRole('button',{name:'Resume'}).click(); await page.clock.runFor(2_100); await page.reload();
  await page.clock.runFor(8_100); await page.locator('.sidebar nav').getByRole('button',{name:'Endurance Training'}).click();
  await page.locator('.sidebar nav').getByRole('button',{name:'Practice History'}).click();
  await page.getByLabel('Session type').selectOption('Endurance practice'); await page.getByRole('button',{name:/View saved details/}).click();
  const detail=page.getByRole('dialog'); await expect(detail).toContainText('Active duration'); await expect(detail).toContainText('Paused duration');
  await expect(detail).toContainText('12'); await expect(detail).toContainText('Elapsed active plus paused');
});
