import { expect, test, type Locator, type Page } from '@playwright/test';
import { openExamRules } from './helpers';

const title='Canonical scoring fixture passage';
const reference='attachments. The court shall record each notice, date, and exhibit.';

async function addReference(page:Page) {
  await page.goto('/');
  await page.locator('.sidebar nav').getByRole('button',{name:'Custom Passages'}).click();
  await page.getByLabel('Title',{exact:true}).fill(title);
  await page.getByLabel('Passage text').fill(reference);
  await page.getByRole('button',{name:'Save passage'}).click();
}

async function openExam(page:Page, profile:string, options:{allowBackspace:boolean;printed?:boolean;maxWords?:number;custom?:boolean}) {
  await page.locator('.sidebar nav').getByRole('button',{name:'Exam Simulation'}).click();
  await openExamRules(page);
  await page.getByLabel('Profile').selectOption(profile);
  await page.getByLabel('Duration').selectOption('1');
  await page.getByLabel('Allow early submission').check();
  const backspace=page.getByLabel('Backspace',{exact:true});
  if(options.allowBackspace) await backspace.check(); else if(await backspace.isChecked()) await backspace.uncheck();
  const tab=page.getByLabel('Tab',{exact:true});
  if(await tab.isChecked()) await tab.uncheck();
  if(options.printed) await page.getByLabel('Passage mode').selectOption('printed');
  if(options.maxWords) await page.getByLabel('Maximum words').fill(String(options.maxWords));
  if(options.custom) {
    await page.getByLabel('Basis').selectOption('entry-events');
    await page.getByLabel('Maximum marks').fill('100');
    await page.getByLabel('Per character error').fill('0');
    await page.getByLabel('Per incorrect word').fill('0');
    await page.getByLabel('Per typing mistake').fill('1');
    await page.getByLabel('Per corrected mistake').fill('2');
    await page.getByLabel('Per Backspace action').fill('1');
    await page.getByLabel('Per invalid key action').fill('0');
    await page.getByLabel('Per deleted character').fill('4');
    await page.getByLabel('Per omitted word').fill('0');
    await page.getByLabel('Per extra word').fill('0');
  }
  const option=page.locator('.p2-select select option').filter({hasText:title}).first();
  const value=await option.getAttribute('value');
  if(!value) throw new Error('Custom scoring fixture passage was not available.');
  await page.locator('.p2-select select').selectOption(value);
  await page.getByRole('button',{name:'Start examination'}).click();
}

async function finishExam(page:Page, answer:(input:Locator)=>Promise<void>, score:string) {
  const input=page.getByRole('textbox',{name:'Examination typing input'});
  await answer(input);
  await page.getByRole('button',{name:'Submit'}).click();
  await expect(page.locator('.p5-result')).toContainText(`${score} / 100`);
}

test('reproduces the four owner examination scoring fixtures',async({page})=>{
  await addReference(page);
  await openExam(page,'standard',{allowBackspace:true});
  await finishExam(page,async(input)=>{await input.press('Backspace');await input.pressSequentially('ax');await input.press('Backspace');await input.pressSequentially('ttachments. The court');await input.press('Tab');},'96.50');

  await page.getByRole('button',{name:'Back'}).click();
  await openExam(page,'competitive',{allowBackspace:false});
  await finishExam(page,async(input)=>{await input.pressSequentially('AttAchments. The court');await input.press('Backspace');await input.press('Tab');},'94.00');

  await page.getByRole('button',{name:'Back'}).click();
  await openExam(page,'extreme',{allowBackspace:true,printed:true,maxWords:2});
  await finishExam(page,async(input)=>{await input.pressSequentially('attx');await input.press('Backspace');await input.pressSequentially('achments. The ');await input.pressSequentially('court');await input.press('Tab');},'90.00');

  await page.getByRole('button',{name:'Back'}).click();
  await openExam(page,'custom',{allowBackspace:true,custom:true});
  await finishExam(page,async(input)=>{await input.pressSequentially('ax');await input.press('Backspace');await input.pressSequentially('ttachments. The court');},'92.00');
});
