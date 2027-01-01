import { test, expect } from '@playwright/test';
import { visit } from '../fixtures/browser';

test('public pricing intent is isolated from purchases and paid data', async ({ page }) => {
  const check = await visit(page, 'public');
  await page.getByText('Get Access', { exact: true }).first().click();
  await expect(page.locator('input[type=email]').first()).toBeInViewport();
  const events = () => page.evaluate(() => (window as unknown as { calls: string[] }).calls);
  await expect.poll(events).toContain('ViewContent');
  expect([...new Set(await events())]).toEqual(['PageView', 'InitiateCheckout', 'ViewContent']);
  expect(await check()).toBeTruthy();
});

test('expired session stays behind paywall', async ({ page }) => {
  const check = await visit(page, 'expired');
  await expect(page.locator('#paywall-license-key')).toBeVisible();
  await expect(page.getByText('Test Pilot', { exact: true })).toHaveCount(0);
  expect(await check()).toBeTruthy();
});

test('licensed session renders Today with all workspace destinations', async ({ page }, info) => {
  const check = await visit(page);
  await expect(page.locator('main')).toBeVisible();
  if (info.project.name === 'desktop') {
    for (const name of ['Overview (Today)', 'Calendar & Week', 'Habits & Growth', '2027 Architect',
      'Frameworks & Focus', 'Tasks & DRIP', 'Bookshelf', 'Budget & Jars', 'Health OS',
      'Journal & Moments', 'Mind Maps', 'Settings']) {
      await expect(page.locator('aside').getByText(name, { exact: true }).first()).toBeVisible();
    }
  } else {
    await page.getByRole('button', { name: 'More', exact: true }).tap();
    await expect(page.getByRole('dialog', { name: 'More workspaces' })).toBeVisible();
  }
  expect(await check()).toBeTruthy();
});
