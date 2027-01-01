import { expect, test } from '@playwright/test';
import { visit } from '../fixtures/browser';
import { owner } from '../fixtures/state';

test('new owners hydrate separately and unowned v1/v2 bytes stay quarantined', async ({page}) => {
  await page.addInitScript(() => {
    const other = JSON.stringify({today:{},profile:{name:'Never attach'},budget:{monthlyIncome:750}});
    for (const key of ['nap_lifeos_v1','nap_life_os_v2']) localStorage.setItem(key,other);
  });
  const inserts: {user_id:string; state: {profile:{name:string}}}[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().includes('/user_life_os_state')) {
      inserts.push(request.postDataJSON());
    }
  });
  const check = await visit(page);
  await expect(page.locator('main')).toBeVisible();
  await expect.poll(() => inserts.length).toBe(1);
  expect(inserts[0]).toMatchObject({user_id:owner, state:{profile:{name:'Test Pilot'},
    budget:{jars:[], transactions:[], monthlyIncome:0},bookshelf:[]}});
  await page.reload();
  await expect(page.locator('main')).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('visitor','second'));
  await page.reload();
  await expect(page.locator('main')).toBeVisible();
  await expect.poll(() => inserts.length).toBe(2);
  expect(inserts[1].user_id).not.toBe(owner);
  expect(inserts[1].state.profile.name).toBe('Second Fixture');
  expect(JSON.stringify(inserts[1])).not.toContain('Test Pilot');
  expect(await page.evaluate(() => localStorage.getItem('nap_life_os_v2'))).toContain('Never attach');
  expect(await check()).toBeTruthy();
});
