// Topic Playground: each 3D model opens from its tab, steps through every chapter without errors or sideways
// scrolling, and hands over working controls in its last chapter. Topics without a model show no tab.
import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';

const MODELS = readdirSync('src/playground/topics').map((f) => f.replace(/\.ts$/, ''));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('qa-learn-ui-v1', JSON.stringify({ tourSeen: true })));
});

for (const id of MODELS) {
  test(`${id}: every chapter plays, and the last one's controls run`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/#/topic/${id}`);
    await page.getByRole('tab', { name: /Playground/ }).click();
    const pg = page.locator('section.tpg');
    await expect(pg.locator('.tpg-mark').first()).toBeVisible();
    const marks = pg.locator('.tpg-mark');
    const n = await marks.count();
    expect(n).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < n; i++) {
      await marks.nth(i).click();
      await expect(pg.locator('.tpg-kind')).toHaveText(`Chapter ${i + 1} of ${n}`);
      await page.waitForTimeout(600);
    }
    // the last chapter hands over the controls: its primary button starts a run that ends in a readout
    await page.waitForTimeout(2500);
    await pg.locator('.tpg-try .tpg-btn--primary').click();
    await expect(pg.locator('.tpg-dwg .tpg-ro-v')).toHaveText(/\S/, { timeout: 15_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('a topic without a model has no Playground tab, and ?tab=playground falls back to Learn', async ({ page }) => {
  const without = 'qa-behavioral'; // a question bank: not meant to get a model
  expect(MODELS).not.toContain(without);
  await page.goto(`/#/topic/${without}?tab=playground`);
  await expect(page.getByRole('tab', { name: /Learn/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /Playground/ })).toHaveCount(0);
});
