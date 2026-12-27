import type { Page } from '@playwright/test';

/** Open the collapsed Custom Exam Rules section on the Exam Simulation page. */
export async function openExamRules(page: Page) {
  const details = page.locator('details.exam-custom-rules');
  if ((await details.count()) === 0) return;
  const isOpen = await details.evaluate((element) => (element as HTMLDetailsElement).open);
  if (!isOpen) await details.locator('summary').first().click();
  await details.evaluate((element) => {
    if (!(element as HTMLDetailsElement).open) (element as HTMLDetailsElement).open = true;
  });
}
