// What every browser test stands on: a page with the lobby open and the paintings
// in, which fails its test if the game threw anything along the way.
import { test as base, expect } from '@playwright/test';

export { expect };
export const snapshot = page => page.evaluate(() => window.__ASH_QA__.snapshot());
// The lobby opens first and the battlefield art follows; runs and scenes need both.
export const artReady = page => page.waitForFunction(() => document.body.dataset.art === 'ready');
export const reload = async page => { await page.reload(); await artReady(page); };
export const scenario = (page, name) => page.evaluate(name => window.__ASH_QA__.scenario(name), name);
// How far the page itself could scroll. No screen of the game should.
export const overflow = page => page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }));

export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/?qa');
    await expect(page.getByRole('button', { name: '숲에 들어가기' })).toBeVisible();
    await artReady(page);
    await use(page);
    expect(errors, 'browser runtime errors').toEqual([]);
  }
});
